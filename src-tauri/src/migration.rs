//! The migration tree contains directories, files, and NTFS junction nodes.
use super::{is_reparse, is_under, norm_path, probe_volumes, system_guard, volume_prefix};
use std::collections::BTreeMap;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};

#[derive(Debug, PartialEq, Eq)]
enum Node {
    Directory,
    File(u64),
    Junction(String),
}

#[derive(Default, Debug, PartialEq, Eq)]
pub(super) struct Tree {
    nodes: BTreeMap<PathBuf, Node>,
    pub bytes: u64,
    pub files: u64,
}

pub(super) fn native_path(path: &Path) -> String {
    let path = path.to_string_lossy();
    let path = path
        .strip_prefix(r"\\?\")
        .or_else(|| path.strip_prefix(r"\??\"))
        .unwrap_or(&path);
    norm_path(&path.replace('/', "\\"))
}

fn plain_directory(path: &str) -> Result<(), String> {
    let meta = fs::symlink_metadata(path).map_err(|e| format!("无法访问目录 {}：{}", path, e))?;
    if !meta.is_dir() || is_reparse(&meta) {
        return Err(format!("请选择普通目录，不能使用链接：{}", path));
    }
    // Check every existing component so an alias cannot bypass the system guard,
    // same-volume checks, or source/destination containment.
    for parent in Path::new(path).ancestors().skip(1) {
        let meta = fs::symlink_metadata(parent).map_err(|e| path_error(parent, e))?;
        if is_reparse(&meta) {
            return Err(format!(
                "路径经过链接，请选择实际目录：{}",
                parent.display()
            ));
        }
    }
    Ok(())
}

fn local_path(path: &str) -> bool {
    let p = path.as_bytes();
    p.len() >= 3
        && p[0].is_ascii_alphabetic()
        && p[1..3] == *b":\\"
        && (p.len() == 3
            || path[3..].split('\\').all(|part| {
                !part.is_empty()
                    && !part.ends_with(['.', ' '])
                    && !part.contains([':', '/', '<', '>', '"', '|', '?', '*'])
                    && !part.chars().any(char::is_control)
            }))
}

pub(super) struct Paths {
    pub source: String,
    pub destination: String,
    pub same_volume: bool,
    pub free: u64,
}

impl Paths {
    pub(super) fn new(source: &str, root: &str, undo: bool) -> Result<Self, String> {
        let source = norm_path(&source.replace('/', "\\"));
        let root = norm_path(&root.replace('/', "\\"));
        if !local_path(&source) || !local_path(&root) {
            return Err("请选择本地盘符下的有效文件夹".into());
        }
        if let Some(reason) = system_guard(&source) {
            return Err(reason.into());
        }
        if source.eq_ignore_ascii_case(&root) || is_under(&root, &source) {
            return Err("目标不能位于源目录内部".into());
        }
        let basename = source.rsplit('\\').next().unwrap();
        let destination = format!("{}\\{}", root.trim_end_matches('\\'), basename);
        if is_under(&source, &destination) {
            return Err("目标不能包含源目录".into());
        }
        if let Some(reason) = system_guard(&destination) {
            return Err(reason.into());
        }
        plain_directory(&root)?;
        if !undo {
            plain_directory(&source)?;
        }
        // Also check canonical spelling for aliases such as Windows 8.3 names.
        for path in [&source, &root] {
            if undo && path == &source {
                continue;
            }
            let resolved =
                native_path(&fs::canonicalize(path).map_err(|e| path_error(Path::new(path), e))?);
            if !resolved.eq_ignore_ascii_case(path) {
                return Err(format!("请使用实际目录路径：{}", resolved));
            }
        }
        if undo {
            plain_directory(&destination)?;
            plain_directory(&native_path(Path::new(&source).parent().unwrap()))?;
            let target = junction_target(Path::new(&source))?;
            if !target.eq_ignore_ascii_case(&destination) {
                return Err(format!(
                    "撤销目标与原 junction 指向的位置不匹配：{}",
                    target
                ));
            }
        } else {
            ensure_vacant(Path::new(&destination))?;
        }
        let src_volume = volume_prefix(&source);
        let dst_volume = volume_prefix(&root);
        let volumes = probe_volumes();
        let ntfs = |mount: &str| {
            volumes
                .iter()
                .find(|v| v.mount.eq_ignore_ascii_case(mount) && v.fs.eq_ignore_ascii_case("NTFS"))
        };
        let target_volume = ntfs(&dst_volume).ok_or("请选择本地 NTFS 目标卷")?;
        let source_volume = ntfs(&src_volume).ok_or("源目录必须位于本地 NTFS 卷")?;
        let free = if undo { source_volume } else { target_volume }.free_bytes;
        Ok(Self {
            source,
            destination,
            same_volume: src_volume.eq_ignore_ascii_case(&dst_volume),
            free,
        })
    }

    pub(super) fn check_space(&self, tree: &Tree) -> Result<(), String> {
        if (!self.same_volume || tree.has_junctions()) && tree.bytes > self.free {
            return Err(format!(
                "目标空间不足：需要 {}，目标仅剩 {}",
                super::fmt_bytes(tree.bytes),
                super::fmt_bytes(self.free)
            ));
        }
        Ok(())
    }
}

fn path_error(path: &Path, error: io::Error) -> String {
    format!("无法访问 {}：{}", path.display(), error)
}

fn ensure_vacant(path: &Path) -> Result<(), String> {
    match fs::symlink_metadata(path) {
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(path_error(path, e)),
        Ok(_) => Err(format!("目标位置已存在：{}", path.display())),
    }
}

#[cfg(windows)]
fn open_reparse(path: &Path, write: bool) -> io::Result<fs::File> {
    use std::os::windows::fs::OpenOptionsExt;
    use windows_sys::Win32::Storage::FileSystem::{
        FILE_FLAG_BACKUP_SEMANTICS, FILE_FLAG_OPEN_REPARSE_POINT,
    };
    fs::OpenOptions::new()
        .read(true)
        .write(write)
        .custom_flags(FILE_FLAG_OPEN_REPARSE_POINT | FILE_FLAG_BACKUP_SEMANTICS)
        .open(path)
}

const MOUNT_POINT_TAG: u32 = 0xA0000003;

#[cfg(windows)]
fn junction_target(path: &Path) -> Result<String, String> {
    use std::os::windows::io::AsRawHandle;
    use windows_sys::Win32::Storage::FileSystem::{
        FILE_ATTRIBUTE_TAG_INFO, FileAttributeTagInfo, GetFileInformationByHandleEx,
    };
    let file = open_reparse(path, false).map_err(|e| path_error(path, e))?;
    let mut info = FILE_ATTRIBUTE_TAG_INFO::default();
    // SAFETY: the handle and fixed-size output buffer remain live for this call.
    if unsafe {
        GetFileInformationByHandleEx(
            file.as_raw_handle(),
            FileAttributeTagInfo,
            (&mut info as *mut FILE_ATTRIBUTE_TAG_INFO).cast(),
            size_of::<FILE_ATTRIBUTE_TAG_INFO>() as u32,
        )
    } == 0
    {
        return Err(path_error(path, io::Error::last_os_error()));
    }
    if info.ReparseTag != MOUNT_POINT_TAG {
        return Err(format!(
            "不支持的链接类型（0x{:08X}）：{}",
            info.ReparseTag,
            path.display()
        ));
    }
    let target = native_path(&fs::read_link(path).map_err(|e| path_error(path, e))?);
    if !local_path(&target) {
        return Err(format!(
            "junction 目标不是本地盘符目录：{} → {}",
            path.display(),
            target
        ));
    }
    Ok(target)
}

#[cfg(not(windows))]
fn junction_target(_path: &Path) -> Result<String, String> {
    Err("仅 Windows 支持 junction".into())
}

#[cfg(windows)]
pub(super) fn create_junction(link: &Path, target: &str) -> Result<(), String> {
    use std::os::windows::io::AsRawHandle;
    use windows_sys::Win32::System::{IO::DeviceIoControl, Ioctl::FSCTL_SET_REPARSE_POINT};
    let substitute: Vec<_> = format!(r"\??\{}", target).encode_utf16().collect();
    let print: Vec<_> = target.encode_utf16().collect();
    let substitute_len = substitute.len() * 2;
    let print_len = print.len() * 2;
    let data_len = substitute_len + print_len + 12;
    if data_len + 8 > 16 * 1024 {
        return Err("junction 目标路径过长".into());
    }
    let mut buffer = Vec::with_capacity(data_len + 8);
    buffer.extend(MOUNT_POINT_TAG.to_le_bytes());
    for value in [
        data_len,
        0,
        0,
        substitute_len,
        substitute_len + 2,
        print_len,
    ] {
        buffer.extend((value as u16).to_le_bytes());
    }
    for unit in substitute.into_iter().chain([0]).chain(print).chain([0]) {
        buffer.extend(unit.to_le_bytes());
    }
    fs::create_dir(link).map_err(|e| path_error(link, e))?;
    let result = (|| {
        let file = open_reparse(link, true)?;
        let mut written = 0;
        // SAFETY: the reparse buffer and handle remain live for this synchronous call.
        if unsafe {
            DeviceIoControl(
                file.as_raw_handle(),
                FSCTL_SET_REPARSE_POINT,
                buffer.as_ptr().cast(),
                buffer.len() as u32,
                std::ptr::null_mut(),
                0,
                &mut written,
                std::ptr::null_mut(),
            )
        } == 0
        {
            return Err(io::Error::last_os_error());
        }
        Ok(())
    })();
    if let Err(e) = result {
        let _ = fs::remove_dir(link);
        return Err(path_error(link, e));
    }
    Ok(())
}

#[cfg(not(windows))]
pub(super) fn create_junction(_link: &Path, _target: &str) -> Result<(), String> {
    Err("仅 Windows 支持 junction".into())
}

fn check_stop(stop: &AtomicBool) -> Result<(), String> {
    if stop.load(Ordering::Relaxed) {
        Err("操作已停止".into())
    } else {
        Ok(())
    }
}

impl Tree {
    pub(super) fn read(root: &Path, stop: &AtomicBool) -> Result<Self, String> {
        plain_directory(&native_path(root))?;
        let mut tree = Self::default();
        tree.walk(root, Path::new(""), stop)?;
        Ok(tree)
    }

    fn walk(&mut self, root: &Path, relative: &Path, stop: &AtomicBool) -> Result<(), String> {
        let dir = root.join(relative);
        let entries = fs::read_dir(&dir).map_err(|e| path_error(&dir, e))?;
        for entry in entries {
            check_stop(stop)?;
            let entry = entry.map_err(|e| path_error(&dir, e))?;
            let path = entry.path();
            let relative = relative.join(entry.file_name());
            let meta = fs::symlink_metadata(&path).map_err(|e| path_error(&path, e))?;
            let node = if is_reparse(&meta) {
                Node::Junction(junction_target(&path)?)
            } else if meta.is_dir() {
                self.walk(root, &relative, stop)?;
                Node::Directory
            } else {
                self.bytes += meta.len();
                self.files += 1;
                Node::File(meta.len())
            };
            self.nodes.insert(relative, node);
        }
        Ok(())
    }

    pub(super) fn has_junctions(&self) -> bool {
        self.nodes
            .values()
            .any(|node| matches!(node, Node::Junction(_)))
    }

    pub(super) fn check_junctions(&self, root: &str, destination: &str) -> Result<(), String> {
        let mut links = Vec::new();
        let mut projected = Vec::new();
        for (relative, node) in &self.nodes {
            if let Node::Junction(target) = node {
                let link = native_path(&Path::new(root).join(relative));
                let resolved = fs::canonicalize(&link).map_err(|e| {
                    format!(
                        "junction 目标失效、循环或无法访问：{} → {}（{}）",
                        link, target, e
                    )
                })?;
                let real = native_path(&resolved);
                if within(&real, root) && !within(target, root) {
                    return Err(format!(
                        "junction 经外部别名指回迁移目录，请先改用实际路径：{}",
                        link
                    ));
                }
                projected.push((
                    rebase(&link, root, destination),
                    rebase(&real, root, destination),
                ));
                links.push((link, real));
            }
        }
        // Canonicalization catches direct link chains. Directory containment also
        // catches cycles that only appear when walking through the linked tree.
        for graph in [&links, &projected] {
            let mut states = vec![0; graph.len()];
            for i in 0..graph.len() {
                visit_link(i, graph, &mut states)?;
            }
        }
        Ok(())
    }

    fn copy(
        &self,
        from: &str,
        to: &str,
        staging: &Path,
        stop: &AtomicBool,
        progress: &mut impl FnMut(&str, u64, u64),
    ) -> Result<(), String> {
        let mut expected = Self::default();
        for (relative, node) in &self.nodes {
            check_stop(stop)?;
            let source = Path::new(from).join(relative);
            let dest = staging.join(relative);
            let meta = fs::symlink_metadata(&source).map_err(|e| path_error(&source, e))?;
            let copied = match node {
                Node::Directory if !is_reparse(&meta) && meta.is_dir() => {
                    fs::create_dir(&dest).map_err(|e| path_error(&dest, e))?;
                    Node::Directory
                }
                Node::File(size) if !is_reparse(&meta) && !meta.is_dir() && meta.len() == *size => {
                    fs::copy(&source, &dest).map_err(|e| path_error(&source, e))?;
                    expected.bytes += size;
                    expected.files += 1;
                    progress(&source.to_string_lossy(), expected.bytes, expected.files);
                    Node::File(*size)
                }
                Node::Junction(target)
                    if is_reparse(&meta) && junction_target(&source)? == *target =>
                {
                    let target = rebase(target, from, to);
                    create_junction(&dest, &target)?;
                    Node::Junction(target)
                }
                _ => return Err(format!("迁移期间路径已变化：{}", source.display())),
            };
            expected.nodes.insert(relative.clone(), copied);
        }
        if Self::read(staging, stop)? != expected || Self::read(Path::new(from), stop)? != *self {
            return Err("迁移校验失败：文件树或 junction 目标已变化".into());
        }
        check_stop(stop)
    }
}

fn within(path: &str, parent: &str) -> bool {
    path.eq_ignore_ascii_case(parent) || is_under(path, parent)
}

fn rebase(path: &str, from: &str, to: &str) -> String {
    if within(path, from) {
        format!("{}{}", to, &path[from.len()..])
    } else {
        path.to_string()
    }
}

fn visit_link(i: usize, links: &[(String, String)], states: &mut [u8]) -> Result<(), String> {
    match states[i] {
        1 => {
            return Err(format!(
                "junction 形成目录循环：{} → {}",
                links[i].0, links[i].1
            ));
        }
        2 => return Ok(()),
        _ => {}
    }
    states[i] = 1;
    for (j, (path, _)) in links.iter().enumerate() {
        if within(path, &links[i].1) {
            visit_link(j, links, states)?;
        }
    }
    states[i] = 2;
    Ok(())
}

static SCRATCH_ID: AtomicU64 = AtomicU64::new(0);

struct Scratch(PathBuf);

impl Scratch {
    fn new(parent: &Path) -> Result<Self, String> {
        loop {
            let id = SCRATCH_ID.fetch_add(1, Ordering::Relaxed);
            let path = parent.join(format!(".disklens-migration-{}-{}", std::process::id(), id));
            match fs::create_dir(&path) {
                Ok(()) => return Ok(Self(path)),
                Err(e) if e.kind() == io::ErrorKind::AlreadyExists => {}
                Err(e) => return Err(path_error(&path, e)),
            }
        }
    }

    fn clean(self) -> Result<(), String> {
        // On Windows remove_dir_all removes reparse points without traversing them.
        fs::remove_dir_all(&self.0).map_err(|e| path_error(&self.0, e))
    }
}

fn move_path(from: &Path, to: &Path) -> Result<(), String> {
    ensure_vacant(to)?;
    // MoveFileW fails if the destination appeared after the check.
    #[cfg(windows)]
    {
        use std::os::windows::ffi::OsStrExt;
        let wide = |path: &Path| {
            r"\\?\"
                .encode_utf16()
                .chain(path.as_os_str().encode_wide())
                .chain([0])
                .collect::<Vec<_>>()
        };
        let from_wide = wide(from);
        let to_wide = wide(to);
        // SAFETY: both strings are NUL-terminated and live until the call returns.
        if unsafe {
            windows_sys::Win32::Storage::FileSystem::MoveFileW(from_wide.as_ptr(), to_wide.as_ptr())
        } == 0
        {
            return Err(path_error(from, io::Error::last_os_error()));
        }
        Ok(())
    }
    #[cfg(not(windows))]
    fs::rename(from, to).map_err(|e| path_error(from, e))
}

fn restore(backup: &Path, original: &Path, error: String) -> String {
    match move_path(backup, original) {
        Ok(()) => error,
        Err(rollback) => format!(
            "{}；回滚失败，原数据保留在 {}：{}",
            error,
            backup.display(),
            rollback
        ),
    }
}

fn clean_after(
    scratch: Scratch,
    result: Result<Option<String>, String>,
) -> Result<Option<String>, String> {
    match (result, scratch.clean()) {
        (Ok(None), Err(cleanup)) => Ok(Some(cleanup)),
        (Ok(Some(warning)), Err(cleanup)) => Ok(Some(format!("{}；{}", warning, cleanup))),
        (Err(error), Err(cleanup)) => Err(format!("{}；临时目录清理失败：{}", error, cleanup)),
        (result, Ok(())) => result,
    }
}

fn switch_forward(
    from: &Path,
    final_path: &Path,
    content: &Path,
    backup: Option<&Path>,
    link: impl FnOnce() -> Result<(), String>,
) -> Result<(), String> {
    if let Some(backup) = backup {
        move_path(from, backup)?;
    }
    if let Err(error) = move_path(content, final_path) {
        return Err(backup.map_or(error.clone(), |path| restore(path, from, error)));
    }
    if let Err(error) = link() {
        let restored = restore(backup.unwrap_or(final_path), from, error);
        if backup.is_some() {
            if let Err(error) = move_path(final_path, content) {
                return Err(format!(
                    "{}；请检查残留副本 {}：{}",
                    restored,
                    final_path.display(),
                    error
                ));
            }
        }
        return Err(restored);
    }
    Ok(())
}

fn switch_back(link: &Path, link_backup: &Path, content: &Path) -> Result<(), String> {
    move_path(link, link_backup)?;
    move_path(content, link).map_err(|error| restore(link_backup, link, error))
}

/// Copies into an owned temporary directory. A same-volume tree with no junctions
/// keeps the rename path. Only the final switch modifies either public path.
pub(super) fn relocate(
    paths: &Paths,
    tree: &Tree,
    undo: bool,
    stop: &AtomicBool,
    mut progress: impl FnMut(&str, &str, u64, u64),
) -> Result<Option<String>, String> {
    let (from, to) = if undo {
        (&paths.destination, &paths.source)
    } else {
        (&paths.source, &paths.destination)
    };
    let (from_path, to_path) = (Path::new(from), Path::new(to));
    let same_rename = paths.same_volume && !tree.has_junctions();
    check_stop(stop)?;
    if same_rename && !undo {
        progress("switch", "", 0, 0);
        switch_forward(from_path, to_path, from_path, None, || {
            create_junction(from_path, to)
        })?;
        return Ok(None);
    }
    let scratch = Scratch::new(to_path.parent().unwrap())?;
    let content = scratch.0.join("data");
    let result = (|| {
        if !same_rename {
            fs::create_dir(&content).map_err(|e| path_error(&content, e))?;
            progress("copy", "", 0, 0);
            tree.copy(from, to, &content, stop, &mut |p, b, f| {
                progress("copy", p, b, f)
            })?;
            progress("verify", "", tree.bytes, tree.files);
        }
        check_stop(stop)?;
        progress("switch", "", tree.bytes, tree.files);
        if undo {
            let saved_link = scratch.0.join("junction");
            if same_rename {
                switch_back(to_path, &saved_link, from_path)?;
            } else {
                let backup_dir = Scratch::new(from_path.parent().unwrap())?;
                let backup = backup_dir.0.join("original");
                if let Err(error) = move_path(from_path, &backup) {
                    return clean_after(backup_dir, Err(error));
                }
                if let Err(error) = switch_back(to_path, &saved_link, &content) {
                    let error = restore(&backup, from_path, error);
                    if fs::symlink_metadata(&backup).is_ok() {
                        return Err(error);
                    }
                    return clean_after(backup_dir, Err(error));
                }
                return clean_after(backup_dir, Ok(None));
            }
        } else {
            let backup_dir = Scratch::new(from_path.parent().unwrap())?;
            let backup = backup_dir.0.join("original");
            let switched = switch_forward(from_path, to_path, &content, Some(&backup), || {
                create_junction(from_path, to)
            });
            // Preserve the only original copy if Windows prevented rollback.
            if switched.is_err() && fs::symlink_metadata(&backup).is_ok() {
                return switched.map(|_| None);
            }
            return clean_after(backup_dir, switched.map(|_| None));
        }
        Ok(None)
    })();
    if undo && result.is_err() && fs::symlink_metadata(scratch.0.join("junction")).is_ok() {
        return result;
    }
    clean_after(scratch, result)
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;
    use crate::canonical_test_directory;

    #[test]
    fn junction_migration_round_trip() {
        let scratch = Scratch::new(&canonical_test_directory(&std::env::temp_dir())).unwrap();
        let other = std::env::var_os("DISKLENS_TEST_OTHER_VOLUME");
        let parent = other
            .as_deref()
            .map(Path::new)
            .map(canonical_test_directory)
            .unwrap_or_else(|| scratch.0.clone());
        let target = Scratch::new(&parent).unwrap();
        let source = scratch.0.join("source");
        let outside = scratch.0.join("outside");
        fs::create_dir_all(source.join("docs")).unwrap();
        fs::create_dir(&outside).unwrap();
        fs::write(source.join("docs/test.txt"), "inside").unwrap();
        fs::write(outside.join("keep.txt"), "outside").unwrap();
        create_junction(&source.join("inside"), &native_path(&source.join("docs"))).unwrap();
        create_junction(&source.join("outside"), &native_path(&outside)).unwrap();

        let stop = AtomicBool::new(false);
        let src = native_path(&source);
        let dst_root = native_path(&target.0);
        let paths = Paths::new(&src, &dst_root, false).unwrap();
        if other.is_some() {
            assert!(
                !paths.same_volume,
                "the fixture must use two different drive letters"
            );
        }
        let tree = Tree::read(&source, &stop).unwrap();
        tree.check_junctions(&src, &paths.destination).unwrap();
        assert_eq!(tree.files, 1);
        assert_eq!(tree.bytes, 6);

        let stopped = relocate(&paths, &tree, false, &stop, |stage, _, _, _| {
            if stage == "copy" {
                stop.store(true, Ordering::Relaxed);
            }
        });
        assert_eq!(stopped.unwrap_err(), "操作已停止");
        assert_eq!(fs::read_dir(&target.0).unwrap().count(), 0);
        assert!(source.join("docs/test.txt").is_file());
        stop.store(false, Ordering::Relaxed);

        assert_eq!(
            relocate(&paths, &tree, false, &stop, |_, _, _, _| {}).unwrap(),
            None
        );
        let dest = Path::new(&paths.destination);
        assert_eq!(junction_target(&source).unwrap(), paths.destination);
        assert_eq!(
            junction_target(&dest.join("inside")).unwrap(),
            native_path(&dest.join("docs"))
        );
        assert_eq!(
            junction_target(&dest.join("outside")).unwrap(),
            native_path(&outside)
        );
        assert_eq!(
            fs::read_to_string(source.join("inside/test.txt")).unwrap(),
            "inside"
        );
        assert_eq!(
            fs::read_to_string(dest.join("outside/keep.txt")).unwrap(),
            "outside"
        );
        assert!(Paths::new(&src, &dst_root, false).is_err());

        let undo = Paths::new(&src, &dst_root, true).unwrap();
        let tree = Tree::read(dest, &stop).unwrap();
        tree.check_junctions(&paths.destination, &src).unwrap();
        assert_eq!(
            relocate(&undo, &tree, true, &stop, |_, _, _, _| {}).unwrap(),
            None
        );
        assert_eq!(
            junction_target(&source.join("inside")).unwrap(),
            native_path(&source.join("docs"))
        );
        assert_eq!(
            fs::read_to_string(source.join("inside/test.txt")).unwrap(),
            "inside"
        );
        assert_eq!(
            fs::read_to_string(outside.join("keep.txt")).unwrap(),
            "outside"
        );
        assert_eq!(fs::read_dir(&target.0).unwrap().count(), 0);
        assert_eq!(
            fs::read_dir(&scratch.0).unwrap().count(),
            if other.is_some() { 2 } else { 3 }
        );
        target.clean().unwrap();
        scratch.clean().unwrap();
    }

    #[test]
    fn rejects_dangling_and_cyclic_junctions() {
        let fixture = Scratch::new(&canonical_test_directory(&std::env::temp_dir())).unwrap();
        let root = native_path(&fixture.0);
        let link = fixture.0.join("link");
        let stop = AtomicBool::new(false);
        create_junction(&link, &native_path(&fixture.0.join("missing"))).unwrap();
        let tree = Tree::read(&fixture.0, &stop).unwrap();
        assert!(
            tree.check_junctions(&root, &root)
                .unwrap_err()
                .contains("失效")
        );
        fs::remove_dir(&link).unwrap();
        create_junction(&link, &root).unwrap();
        let tree = Tree::read(&fixture.0, &stop).unwrap();
        assert!(
            tree.check_junctions(&root, &root)
                .unwrap_err()
                .contains("目录循环")
        );
        fixture.clean().unwrap();
    }

    #[test]
    fn forward_and_reverse_switches_restore_original_on_failure() {
        let fixture = Scratch::new(&canonical_test_directory(&std::env::temp_dir())).unwrap();
        let from = fixture.0.join("from");
        let to = fixture.0.join("to");
        let copy = fixture.0.join("copy");
        let backup = fixture.0.join("backup");
        fs::create_dir(&from).unwrap();
        fs::create_dir(&copy).unwrap();
        fs::write(from.join("test.txt"), "original").unwrap();
        let err = switch_forward(&from, &to, &copy, Some(&backup), || {
            Err("simulated error".into())
        })
        .unwrap_err();
        assert_eq!(err, "simulated error");
        assert_eq!(
            fs::read_to_string(from.join("test.txt")).unwrap(),
            "original"
        );
        assert!(!to.exists() && !backup.exists() && copy.is_dir());
        create_junction(&to, &native_path(&from)).unwrap();
        assert!(switch_back(&to, &backup, &fixture.0.join("missing")).is_err());
        assert_eq!(junction_target(&to).unwrap(), native_path(&from));
        assert_eq!(fs::read_to_string(to.join("test.txt")).unwrap(), "original");
        fixture.clean().unwrap();
    }
}
