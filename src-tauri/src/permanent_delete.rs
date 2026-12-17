use serde::Serialize;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub(super) enum Reason {
    #[cfg(windows)]
    InvalidPath,
    #[cfg(windows)]
    ProtectedPath,
    #[cfg(windows)]
    ReparsePoint,
    Unavailable,
    #[cfg(windows)]
    Partial,
    #[cfg(not(windows))]
    Unsupported,
}

#[cfg(not(windows))]
pub(super) fn remove(_: &str) -> Result<(), Reason> {
    Err(Reason::Unsupported)
}

#[cfg(windows)]
pub(super) use native::remove;

#[cfg(windows)]
mod native {
    use super::Reason;
    use crate::system_guard;
    use std::{
        fs::{File, OpenOptions},
        mem::{offset_of, size_of, size_of_val},
        os::windows::{
            fs::OpenOptionsExt,
            io::{AsRawHandle, FromRawHandle},
        },
        ptr::{null, null_mut},
    };
    use windows_sys::{
        Wdk::{
            Foundation::OBJECT_ATTRIBUTES,
            Storage::FileSystem::{
                FILE_NAMES_INFORMATION, FILE_OPEN, FILE_OPEN_REPARSE_POINT,
                FILE_SYNCHRONOUS_IO_NONALERT, FileNamesInformation, NtCreateFile,
                NtQueryDirectoryFile,
            },
        },
        Win32::{
            Foundation::{
                OBJ_CASE_INSENSITIVE, OBJ_DONT_REPARSE, STATUS_NO_MORE_FILES, STATUS_NO_SUCH_FILE,
                STATUS_REPARSE_POINT_ENCOUNTERED, UNICODE_STRING,
            },
            Globalization::{CSTR_EQUAL, CompareStringOrdinal},
            Storage::FileSystem::{
                DELETE, FILE_ATTRIBUTE_DIRECTORY, FILE_ATTRIBUTE_REPARSE_POINT,
                FILE_ATTRIBUTE_TAG_INFO, FILE_DISPOSITION_FLAG_DELETE,
                FILE_DISPOSITION_FLAG_POSIX_SEMANTICS, FILE_DISPOSITION_INFO_EX,
                FILE_FLAG_BACKUP_SEMANTICS, FILE_FLAG_OPEN_REPARSE_POINT, FILE_LIST_DIRECTORY,
                FILE_READ_ATTRIBUTES, FILE_SHARE_READ, FileAttributeTagInfo, FileDispositionInfoEx,
                GetFileInformationByHandleEx, GetFinalPathNameByHandleW,
                GetVolumeNameForVolumeMountPointW, SYNCHRONIZE, SetFileInformationByHandle,
                VOLUME_NAME_DOS, VOLUME_NAME_GUID,
            },
            System::{IO::IO_STATUS_BLOCK, SystemInformation::GetSystemWindowsDirectoryW},
        },
    };

    fn same_name(a: &str, b: &str) -> bool {
        let a: Vec<_> = a.encode_utf16().collect();
        let b: Vec<_> = b.encode_utf16().collect();
        // SAFETY: both buffers are readable for the specified lengths.
        unsafe {
            CompareStringOrdinal(a.as_ptr(), a.len() as i32, b.as_ptr(), b.len() as i32, 1)
                == CSTR_EQUAL
        }
    }

    fn valid_component(name: &str) -> bool {
        if name.is_empty()
            || name.starts_with(' ')
            || name.ends_with(['.', ' '])
            || name.contains(['\\', '/', ':', '<', '>', '"', '|', '?', '*'])
            || name.chars().any(char::is_control)
            || name.encode_utf16().count() > 255
        {
            return false;
        }
        let stem = name
            .split('.')
            .next()
            .unwrap()
            .trim_end()
            .to_ascii_uppercase();
        !matches!(
            stem.as_str(),
            "CON" | "PRN" | "AUX" | "NUL" | "CONIN$" | "CONOUT$"
        ) && !["COM", "LPT"].iter().any(|prefix| {
            stem.strip_prefix(prefix).is_some_and(|n| {
                matches!(
                    n,
                    "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "¹" | "²" | "³"
                )
            })
        })
    }

    fn validate_path(path: &str) -> Result<(), Reason> {
        let bytes = path.as_bytes();
        if bytes.len() < 3
            || !bytes[0].is_ascii_alphabetic()
            || bytes[1..3] != *b":\\"
            || (path.len() > 3 && !path[3..].split('\\').all(valid_component))
        {
            return Err(Reason::InvalidPath);
        }
        if system_guard(path).is_some() {
            return Err(Reason::ProtectedPath);
        }
        Ok(())
    }

    fn volume_name(root: &str) -> Result<String, Reason> {
        let root: Vec<_> = root.encode_utf16().chain([0]).collect();
        let mut volume = [0u16; 50];
        // SAFETY: root is NUL-terminated and volume has the specified capacity.
        if unsafe {
            GetVolumeNameForVolumeMountPointW(
                root.as_ptr(),
                volume.as_mut_ptr(),
                volume.len() as u32,
            )
        } == 0
        {
            return Err(Reason::InvalidPath);
        }
        let len = volume
            .iter()
            .position(|&unit| unit == 0)
            .ok_or(Reason::InvalidPath)?;
        String::from_utf16(&volume[..len]).map_err(|_| Reason::InvalidPath)
    }

    fn final_path(file: &File, flags: u32) -> Result<String, Reason> {
        let mut path = vec![0u16; 32768];
        // SAFETY: file owns a live handle and path is writable for the specified capacity.
        let len = unsafe {
            GetFinalPathNameByHandleW(
                file.as_raw_handle(),
                path.as_mut_ptr(),
                path.len() as u32,
                flags,
            )
        } as usize;
        if len == 0 || len >= path.len() {
            return Err(Reason::Unavailable);
        }
        String::from_utf16(&path[..len]).map_err(|_| Reason::InvalidPath)
    }

    fn windows_directory() -> Result<String, Reason> {
        let mut path = [0u16; 260];
        // SAFETY: path is writable for the specified capacity.
        let len =
            unsafe { GetSystemWindowsDirectoryW(path.as_mut_ptr(), path.len() as u32) } as usize;
        if len == 0 || len >= path.len() {
            return Err(Reason::Unavailable);
        }
        let path = String::from_utf16(&path[..len]).map_err(|_| Reason::Unavailable)?;
        let root = path
            .get(..3)
            .filter(|root| root.ends_with(":\\"))
            .ok_or(Reason::Unavailable)?;
        Ok(volume_name(root)? + &path[3..])
    }

    fn at_or_under(path: &str, parent: &str) -> bool {
        same_name(path, parent)
            || (path.as_bytes().get(parent.len()) == Some(&b'\\')
                && path
                    .get(..parent.len())
                    .is_some_and(|prefix| same_name(prefix, parent)))
    }

    fn attributes(file: &File) -> Result<u32, Reason> {
        let mut tag = FILE_ATTRIBUTE_TAG_INFO::default();
        // SAFETY: the handle is live and the output matches the requested information class.
        if unsafe {
            GetFileInformationByHandleEx(
                file.as_raw_handle(),
                FileAttributeTagInfo,
                (&mut tag as *mut FILE_ATTRIBUTE_TAG_INFO).cast(),
                size_of_val(&tag) as u32,
            )
        } == 0
        {
            return Err(Reason::Unavailable);
        }
        if tag.FileAttributes & FILE_ATTRIBUTE_REPARSE_POINT != 0 {
            return Err(Reason::ReparsePoint);
        }
        Ok(tag.FileAttributes)
    }

    fn open_child(
        parent: &File,
        name: &str,
        access: u32,
        ignore_case: bool,
    ) -> Result<File, Reason> {
        if !valid_component(name) {
            return Err(Reason::InvalidPath);
        }
        let mut name: Vec<_> = name.encode_utf16().collect();
        let length = size_of_val(name.as_slice()) as u16;
        let mut object_name = UNICODE_STRING {
            Length: length,
            MaximumLength: length,
            Buffer: name.as_mut_ptr(),
        };
        let attrs = OBJECT_ATTRIBUTES {
            Length: size_of::<OBJECT_ATTRIBUTES>() as u32,
            RootDirectory: parent.as_raw_handle(),
            ObjectName: &mut object_name,
            Attributes: OBJ_DONT_REPARSE | if ignore_case { OBJ_CASE_INSENSITIVE } else { 0 },
            ..Default::default()
        };
        let mut handle = null_mut();
        let mut status_block = IO_STATUS_BLOCK::default();
        // SAFETY: attributes refer to a live parent and one component. This synchronous open
        // leaves all input and output buffers live until the call returns.
        let status = unsafe {
            NtCreateFile(
                &mut handle,
                access | FILE_READ_ATTRIBUTES | SYNCHRONIZE,
                &attrs,
                &mut status_block,
                null(),
                0,
                FILE_SHARE_READ,
                FILE_OPEN,
                FILE_OPEN_REPARSE_POINT | FILE_SYNCHRONOUS_IO_NONALERT,
                null(),
                0,
            )
        };
        if status == STATUS_REPARSE_POINT_ENCOUNTERED {
            return Err(Reason::ReparsePoint);
        }
        if status < 0 || handle.is_null() {
            return Err(Reason::Unavailable);
        }
        // SAFETY: successful NtCreateFile transferred ownership of this handle.
        Ok(unsafe { File::from_raw_handle(handle) })
    }

    struct Target {
        // Keep every verified ancestor open without delete sharing until the operation finishes.
        _ancestors: Vec<File>,
        file: File,
        path: String,
    }

    fn open_target(path: &str) -> Result<Target, Reason> {
        validate_path(path)?;
        let root = &path[..3];
        let volume = volume_name(root)?;
        let root_handle = OpenOptions::new()
            .access_mode(FILE_READ_ATTRIBUTES | SYNCHRONIZE)
            .share_mode(FILE_SHARE_READ)
            .custom_flags(FILE_FLAG_BACKUP_SEMANTICS | FILE_FLAG_OPEN_REPARSE_POINT)
            .open(root)
            .map_err(|_| Reason::Unavailable)?;
        if !same_name(&final_path(&root_handle, VOLUME_NAME_GUID)?, &volume) {
            return Err(Reason::InvalidPath);
        }
        attributes(&root_handle)?;

        let mut ancestors = vec![root_handle];
        let mut components = path[3..].split('\\').peekable();
        while let Some(component) = components.next() {
            let parent = ancestors.last().unwrap();
            if components.peek().is_none() {
                let file = open_child(parent, component, DELETE | FILE_LIST_DIRECTORY, true)?;
                attributes(&file)?;
                let resolved = final_path(&file, VOLUME_NAME_DOS)?;
                let resolved = resolved.strip_prefix(r"\\?\").ok_or(Reason::InvalidPath)?;
                validate_path(resolved)?;
                let resolved_volume_path = final_path(&file, VOLUME_NAME_GUID)?;
                let windows = windows_directory()?;
                if at_or_under(&resolved_volume_path, &windows)
                    || at_or_under(&windows, &resolved_volume_path)
                {
                    return Err(Reason::ProtectedPath);
                }
                if !same_name(path, resolved) {
                    return Err(Reason::InvalidPath);
                }
                return Ok(Target {
                    _ancestors: ancestors,
                    file,
                    path: resolved.to_owned(),
                });
            }
            let directory = open_child(parent, component, 0, true)?;
            if attributes(&directory)? & FILE_ATTRIBUTE_DIRECTORY == 0 {
                return Err(Reason::InvalidPath);
            }
            ancestors.push(directory);
        }
        Err(Reason::InvalidPath)
    }

    fn child_names(directory: &File) -> Result<Vec<String>, Reason> {
        let mut children = Vec::new();
        let mut restart = true;
        // The aligned buffer holds the fixed header and one maximum-length NTFS name.
        let mut buffer = [0u64; 80];
        let name_offset = offset_of!(FILE_NAMES_INFORMATION, FileName);
        loop {
            let mut status_block = IO_STATUS_BLOCK::default();
            // SAFETY: the synchronous directory handle, aligned buffer and status block are live.
            let status = unsafe {
                NtQueryDirectoryFile(
                    directory.as_raw_handle(),
                    null_mut(),
                    None,
                    null(),
                    &mut status_block,
                    buffer.as_mut_ptr().cast(),
                    size_of_val(&buffer) as u32,
                    FileNamesInformation,
                    true,
                    null(),
                    restart,
                )
            };
            if status == STATUS_NO_MORE_FILES || (restart && status == STATUS_NO_SUCH_FILE) {
                return Ok(children);
            }
            restart = false;
            if status != 0 || status_block.Information < name_offset {
                return Err(Reason::Unavailable);
            }
            // SAFETY: a successful query filled the header up to FileName.
            let bytes =
                unsafe { (*buffer.as_ptr().cast::<FILE_NAMES_INFORMATION>()).FileNameLength }
                    as usize;
            if bytes == 0
                || bytes % 2 != 0
                || name_offset + bytes > status_block.Information
                || name_offset + bytes > size_of_val(&buffer)
            {
                return Err(Reason::Unavailable);
            }
            // SAFETY: the checked name range lies within the initialized output buffer.
            let name = unsafe {
                std::slice::from_raw_parts(
                    buffer.as_ptr().cast::<u8>().add(name_offset).cast::<u16>(),
                    bytes / 2,
                )
            };
            let name = String::from_utf16(name).map_err(|_| Reason::InvalidPath)?;
            if name != "." && name != ".." {
                children.push(name);
            }
        }
    }

    fn unlink(file: &File) -> Result<(), Reason> {
        attributes(file)?;
        let disposition = FILE_DISPOSITION_INFO_EX {
            Flags: FILE_DISPOSITION_FLAG_DELETE | FILE_DISPOSITION_FLAG_POSIX_SEMANTICS,
        };
        // SAFETY: the disposition buffer has the required layout and file is open for DELETE.
        if unsafe {
            SetFileInformationByHandle(
                file.as_raw_handle(),
                FileDispositionInfoEx,
                (&disposition as *const FILE_DISPOSITION_INFO_EX).cast(),
                size_of_val(&disposition) as u32,
            )
        } == 0
        {
            return Err(Reason::Unavailable);
        }
        Ok(())
    }

    fn walk(
        file: &File,
        path: &str,
        depth: usize,
        deleted: &mut Option<usize>,
    ) -> Result<(), Reason> {
        validate_path(path)?;
        if depth >= 256 {
            return Err(Reason::Unavailable);
        }
        if attributes(file)? & FILE_ATTRIBUTE_DIRECTORY != 0 {
            // Snapshot names before mutating this directory so deletes cannot advance its cursor.
            for name in child_names(file)? {
                let child_path = format!("{path}\\{name}");
                validate_path(&child_path)?;
                let access = FILE_LIST_DIRECTORY | if deleted.is_some() { DELETE } else { 0 };
                let child = open_child(file, &name, access, false)?;
                walk(&child, &child_path, depth + 1, deleted)?;
            }
        }
        if let Some(count) = deleted {
            unlink(file)?;
            *count += 1;
        }
        Ok(())
    }

    pub(crate) fn remove(path: &str) -> Result<(), Reason> {
        let target = open_target(path)?;
        // Reject existing reparse points anywhere in the tree before changing any contents.
        walk(&target.file, &target.path, 0, &mut None)?;
        // Every open in the deletion pass is checked again. A concurrent change can stop a
        // partially completed directory delete, but cannot redirect traversal to another tree.
        let mut deleted = Some(0);
        walk(&target.file, &target.path, 0, &mut deleted).map_err(|reason| {
            if deleted == Some(0) {
                reason
            } else {
                Reason::Partial
            }
        })
    }

    #[cfg(test)]
    mod tests {
        use super::*;
        use std::fs;

        #[test]
        fn permanent_preflight_rejects_protected_and_ambiguous_names() {
            for path in [r"C:\", r"C:\Windows\System32", r"D:\$Recycle.Bin"] {
                assert_eq!(validate_path(path), Err(Reason::ProtectedPath), "{path}");
            }
            for path in [
                r"C:relative",
                r"\relative",
                r"relative",
                r"C:\folder\..\name",
                r"C:\folder\name. ",
                r"C:\folder\\name",
                r"C:\folder\CON.txt",
                r"C:\folder\name:stream",
                r"\\?\C:\folder",
                r"\\server\share\name",
            ] {
                assert_eq!(validate_path(path), Err(Reason::InvalidPath), "{path}");
            }
            assert_eq!(validate_path(r"E:\ordinary folder\file.txt"), Ok(()));
        }

        #[test]
        fn permanent_preflight_refuses_junctions_at_each_level() {
            let fixture = crate::canonical_test_directory(&std::env::temp_dir())
                .join(format!("dl-perm-link-{}", crate::gen_token()));
            let target = fixture.join("target");
            let folder = fixture.join("folder");
            let link = folder.join("link");
            fs::create_dir_all(&target).unwrap();
            fs::create_dir_all(&folder).unwrap();
            fs::write(target.join("sentinel.txt"), b"test").unwrap();
            fs::write(folder.join("ordinary.txt"), b"test").unwrap();
            crate::migration::create_junction(&link, target.to_str().unwrap()).unwrap();

            assert!(matches!(
                open_target(link.to_str().unwrap()),
                Err(Reason::ReparsePoint)
            ));
            assert!(matches!(
                open_target(link.join("sentinel.txt").to_str().unwrap()),
                Err(Reason::ReparsePoint)
            ));
            let selected = open_target(folder.to_str().unwrap()).unwrap();
            assert_eq!(
                walk(&selected.file, &selected.path, 0, &mut None),
                Err(Reason::ReparsePoint)
            );
            assert_eq!(fs::read(folder.join("ordinary.txt")).unwrap(), b"test");
            assert_eq!(fs::read(target.join("sentinel.txt")).unwrap(), b"test");
            drop(selected);
            fs::remove_dir(link).unwrap();
            fs::remove_dir_all(fixture).unwrap();
        }
    }
}
