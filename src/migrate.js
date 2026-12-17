// DiskLens 迁移对话框 —— junction 方式一键迁移目录。
// 数据流：右键「迁移此目录」→ 选目标卷 → migrate_check 预检（blockers/warnings）→
// migrate_start 后台三阶段事务，migrate-update 事件驱动进度/被锁清单。
// 无法自动迁移的场景（系统文件/被占用/ACL）在此给出「去哪个软件里改」的指引。

var migSrc = '';          // 当前迁移源路径
var migVolumes = [];
var migChecking = false;
var migRunning = false;
var migUndoing = false;   // 正在执行撤销迁移（done 时不再显示撤销入口）
var migDestDir = '';      // 用户具体选择的目标文件夹；空 = 用 mig-vol 选中的卷根
var migGuidanceMap = [
  { re: /pagefile\.sys|swapfile\.sys/i, t: '虚拟内存文件', s: '这是系统页面文件，不能搬也不能删。请在「系统属性 → 高级 → 性能设置 → 高级 → 虚拟内存 → 更改」里把它设置到其他盘。' },
  { re: /hiberfil\.sys/i, t: '休眠文件', s: '这是休眠/快速启动文件，请在管理员命令行执行 powercfg /h /size 50 缩小，或 powercfg /h off 关闭后自行删除。' },
  { re: /docker.*\.vhdx|ext4\.vhdx|DockerDesktop/i, t: 'Docker Desktop 数据盘', s: '请打开 Docker Desktop → Settings → Resources → Advanced → Disk image location，在软件内修改数据盘位置。' },
  { re: /lxss|wsl|Ubuntu.*\.vhdx/i, t: 'WSL 子系统', s: 'WSL 发行版请用官方方式迁移：wsl --export 导出 → wsl --unregister 注销 → wsl --import 导入到新位置。' },
  { re: /windowsapps/i, t: 'Windows 商店应用', s: '商店应用请在「设置 → 应用 → 安装的应用」里选中应用 → 移动，直接搬会破坏应用。' },
  { re: /onedrive/i, t: 'OneDrive', s: '请在 OneDrive 设置 → 同步和备份 → 更改位置 里迁移，直接搬会导致重新下载全部文件。' },
  { re: /steamapps/i, t: 'Steam 游戏库', s: '请在 Steam → 设置 → 存储 → 库文件夹 里添加新盘并「移动」游戏，Steam 会自动处理。' },
  { re: /\bnode_modules\b|\.cargo|\.gradle|\.m2|go[\/\\]pkg/i, t: '构建缓存目录', s: '这类目录可直接用 junction 迁移，构建工具对路径透明，无需在软件里改。' }
];

function migrationGuidance(paths) {
  var cards = [], seen = {};
  for (var i = 0; i < paths.length; i++) {
    for (var j = 0; j < migGuidanceMap.length; j++) {
      var g = migGuidanceMap[j];
      if (g.re.test(paths[i]) && !seen[g.t]) {
        seen[g.t] = 1;
        cards.push('<div class="mig-card"><div class="mig-card-t">💡 ' + esc(dlText(g.t)) + dlText(' —— 请到软件里改</div><div class="mig-card-s">') + esc(dlText(g.s)) + '</div></div>');
      }
    }
  }
  if (!cards.length) {
    cards.push(dlText('<div class="mig-card"><div class="mig-card-t">💡 文件被程序占用 —— 关闭程序后重试</div><div class="mig-card-s">下列文件正被某个程序使用。关闭占用它们的程序（或直接退出该软件）后点「重试」。若该软件把数据写死在此路径且无法关闭，请到该软件的设置里修改存储位置（多数软件支持自定义数据目录）。</div></div>'));
  }
  return cards.join('');
}

function el(id) { return document.getElementById(id); }

function openMigrate(path) {
  window.__migHandler = onMigrateEvent;   // 接管 migrate-update 事件流
  migSrc = path;
  migUndoing = false;
  el('mig-undo').style.display = 'none';
  el('mig-mask').style.display = 'flex';
  el('mig-src').textContent = path;
  el('mig-vol').innerHTML = dlText('<option>加载卷…</option>');
  el('mig-vol-info').textContent = '';
  el('mig-dest').textContent = '';
  el('mig-check').innerHTML = dlText('<div class="mig-note">正在枚举本地卷…</div>');
  el('mig-prog').style.display = 'none';
  el('mig-locked').style.display = 'none';
  el('mig-locked').innerHTML = '';
  el('mig-start').style.display = '';
  el('mig-start').disabled = true;
  el('mig-start').textContent = dlText('检查中…');
  el('mig-stop').style.display = 'none';
  el('mig-rescan').style.display = 'none';
  el('mig-cancel').disabled = false;
  var node = store.get(path.toLowerCase());
  el('mig-src').textContent = path + (node ? '  ·  ' + fmt(node.s) : '');
  feed.listVolumes(function (vols) {
    migVolumes = (vols || []).filter(function (v) {
      return v.mount && v.mount.length >= 3;
    });
    var srcVol = path.slice(0, 3).toUpperCase();
    var html = '';
    for (var i = 0; i < migVolumes.length; i++) {
      var v = migVolumes[i];
      html += '<option value="' + escAttr(v.mount) + '">' + esc(v.mount) +
        '  ' + esc(v.fs || '?') + dlText('  剩余 ') + fmt(v.free_bytes) + '</option>';
    }
      el('mig-vol').innerHTML = html;
    migDestDir = '';   // 重开对话框回到卷根选择
    // 默认选中一个与源不同且有空间的 NTFS 卷
    var pick = -1;
    for (var k = 0; k < migVolumes.length; k++) {
      var mv = migVolumes[k];
      if (mv.mount.toUpperCase() !== srcVol && (mv.fs || '').toUpperCase() === 'NTFS' && mv.free_bytes > 0) { pick = k; break; }
    }
    if (pick < 0) pick = 0;
    el('mig-vol').selectedIndex = pick;
    runMigrateCheck();
  });
}

function migSelectedRoot() {
  // 用户用「选择文件夹」指定了具体目录时优先；否则用卷下拉选中的卷根
  return migDestDir || (function () {
    var i = el('mig-vol').selectedIndex;
    return i >= 0 && migVolumes[i] ? migVolumes[i].mount : '';
  })();
}

/* 原生对话框选择目标文件夹（仅 Tauri；浏览器模式隐藏按钮）。
   选完后目标父目录 = 所选文件夹，目标位置 = 所选文件夹\\源目录名 */
function chooseMigrationFolder(defaultPath) {
  var dlg = window.__TAURI__ && window.__TAURI__.dialog;
  if (!dlg || !dlg.open) return Promise.reject(dlText('目录选择需要 Windows 桌面应用'));
  var options = { directory: true, multiple: false, title: dlText('选择迁移目标文件夹') };
  if (defaultPath) options.defaultPath = defaultPath;
  return dlg.open(options).then(function (picked) {
    return typeof picked === 'string' ? picked.replace(/\//g, '\\') : picked;
  });
}

function pickMigrateFolder() {
  if (migChecking || migRunning) return;
  chooseMigrationFolder().then(function (picked) {
    if (!picked) return;   // 用户取消
    migDestDir = picked;
    runMigrateCheck();
  }).catch(function (err) { setStatus(String(err), 'err'); });
}

/* 把一段相对路径（如 "Games\\Saves"）接到目标根后：root + \ + rel */
function appendMigrationRoot(root, rel) {
  return normalizeProposalPath(String(root || '').replace(/\\+$/, '') + '\\' + String(rel || '').replace(/\\+$/, ''));
}

/* ===== 目标目录下拉（模糊匹配）：设置「浏览子目录」与提案行级「本次改选」共用 =====
   openDirPicker(anchor, root, onPick)：枚举 root 的直接子目录（feed.listChildDirs），
   输入即模糊筛选，↑↓ 选择、Enter 确认、Esc 关闭；含「上一级」「选择当前目录」。
   onPick(path) 收到确认后的完整目标路径。 */
var dirPickerOpen = false;
var dirPickerAnchor = null;
var dirPickerRoot = '';
var dirPickerItems = [];    // [{name,path}]
var dirPickerFiltered = [];
var dirPickerCursor = -1;
var dirPickerTruncated = false;
var dirPickerOnPick = null;
var dirPickerPendingPick = null;   // 刚新建的文件夹：枚举回来后置顶选中

function dirPickerElements() {
  return {
    box: document.getElementById('dir-dropdown'),
    path: document.getElementById('dir-dropdown-title'),
    filter: document.getElementById('dir-dd-filter'),
    list: document.getElementById('dir-dd-list'),
    up: document.getElementById('dir-dd-up'),
    status: document.getElementById('dir-dd-status'),
    here: document.getElementById('dir-dd-here'),
    createWrap: document.getElementById('dir-dd-create'),
    createName: document.getElementById('dir-dd-create-name'),
    createBtn: document.getElementById('dir-dd-create-confirm'),
    createCancel: document.getElementById('dir-dd-create-cancel'),
    createOpen: document.getElementById('dir-dd-create-open'),
  };
}

var dirPickerCanCreate = false;
var dirPickerCreating = false;
var dirPickerSuppressAnchorFocus = false;   // 关闭时把焦点还给触发输入框，别再自动弹开
var dirPickerMirror = false;                // 主界面盘内路径：锚点输入框自身充当筛选框，焦点不进下拉

/* 是否允许在下拉内新建文件夹：仅设置「浏览子目录」开启，提案行级改选保持精简 */
function dirPickerCreateEnabled() { return dirPickerCanCreate && !dirPickerCreating; }

function paintDirPickerCreate() {
  var parts = dirPickerElements();
  if (!parts.createWrap) return;
  var enabled = dirPickerCreateEnabled() && !dirPickerMirror;   // 主界面盘内路径不下新建
  parts.createWrap.hidden = !enabled;
  if (parts.createOpen) parts.createOpen.hidden = !enabled;
  if (parts.createName) {
    parts.createName.disabled = !enabled;
    if (!enabled) parts.createName.value = '';
  }
}

/* 当前浏览目录下新建文件夹：成功后重新枚举，并把新目录高亮选中（Enter/点击即设为目标） */
function createDirPickerFolder() {
  var parts = dirPickerElements();
  var name = (parts.createName.value || '').trim();
  if (!name) { dirPickerStatus(dlText('文件夹名称不能为空'), true); parts.createName.focus(); return; }
  if (/[<>:"/\\|?*\x00-\x1f]/.test(name)) { dirPickerStatus(dlText('文件夹名称含有非法字符：') + name, true); return; }
  if (/[ .]$/.test(name)) { dirPickerStatus(dlText('文件夹名称不能以点或空格结尾'), true); return; }
  dirPickerCreating = true;
  paintDirPickerCreate();
  dirPickerStatus(dlText('正在创建文件夹…'));
  feed.createDir(dirPickerRoot, name).then(function (created) {
    dirPickerCreating = false;
    paintDirPickerCreate();
    parts.createName.value = '';
    toggleDirPickerCreate(false);
    // 创建即选中为目标：确认回调里做校验/保存/回显，路径非法时下拉重开并标错
    confirmDirPicker(created);
  }).catch(function (err) {
    dirPickerCreating = false;
    paintDirPickerCreate();
    dirPickerStatus(dlText('无法创建文件夹：') + String(err), true);
    parts.createName.focus();
  });
}

function toggleDirPickerCreate(show) {
  var parts = dirPickerElements();
  if (!parts.createWrap) return;
  if (parts.box.hidden) return;   // 整个下拉正在关闭，无需回焦点
  var willShow = typeof show === 'boolean' ? show : parts.createWrap.hidden;
  parts.createWrap.hidden = !willShow;
  if (!willShow) { parts.createName.value = ''; dirPickerStatus(''); parts.filter.focus(); return; }
  parts.createName.focus();
}

function dirPickerStatus(message, isError) {
  var status = dirPickerElements().status;
  status.textContent = message ? dlText(message) : '';
  if (isError) status.setAttribute('data-error', '1');
  else status.removeAttribute('data-error');
}

function fuzzyMatchDir(name, filter) {
  if (!filter) return { score: 0 };
  var n = name.toLowerCase(), f = filter.toLowerCase();
  var idx = n.indexOf(f);
  if (idx === 0) return { score: 100 - name.length };
  if (idx > 0) return { score: 60 - idx - name.length * 0.1 };
  var ni = 0, nf = 0, gaps = 0, last = -2;
  while (ni < n.length && nf < f.length) {
    if (n[ni] === f[nf]) { if (last !== ni - 1) gaps++; last = ni; nf++; }
    ni++;
  }
  if (nf === f.length) return { score: 30 - gaps - name.length * 0.1 };
  return null;
}

function renderDirList() {
  var parts = dirPickerElements();
  var list = parts.list;
  // 主界面盘内路径模式：根输入框本身是筛选框，焦点留在输入框，不抢到下拉里
  var filter = (dirPickerMirror && dirPickerAnchor ? dirPickerAnchor.value : parts.filter.value).trim();
  dirPickerFiltered = [];
  for (var i = 0; i < dirPickerItems.length; i++) {
    var match = fuzzyMatchDir(dirPickerItems[i].name, filter);
    if (match) { dirPickerItems[i].score = match.score; dirPickerFiltered.push(dirPickerItems[i]); }
  }
  if (filter) dirPickerFiltered.sort(function (a, b) { return b.score - a.score || a.name.toLowerCase().localeCompare(b.name.toLowerCase()); });
  // 刚新建的文件夹置顶并选中（无筛选时），Enter/点击即确认
  if (dirPickerPendingPick && !filter) {
    var pi = dirPickerFiltered.findIndex(function (d) { return d.path === dirPickerPendingPick.path; });
    if (pi > 0) dirPickerFiltered.splice(pi, 1);
    if (pi !== 0) dirPickerFiltered.unshift({ name: dirPickerPendingPick.name, path: dirPickerPendingPick.path });
    if (pi === -1) { dirPickerItems.unshift({ name: dirPickerPendingPick.name, path: dirPickerPendingPick.path }); dirPickerFiltered.unshift({ name: dirPickerPendingPick.name, path: dirPickerPendingPick.path }); }
  }
  dirPickerCursor = dirPickerFiltered.length ? 0 : -1;
  if (!dirPickerFiltered.length) {
    var message = dirPickerItems.length === 0 ? '此目录下没有子目录' : '没有匹配的子目录';
    list.innerHTML = '<div class="dir-dd-empty">' + esc(dlText(message)) + '</div>';
  } else {
    var html = '';
    for (var k = 0; k < dirPickerFiltered.length; k++) {
      var item = dirPickerFiltered[k];
      html += '<button type="button" class="dir-dd-item" role="option" data-path="' + escAttr(item.path) +
        '" data-name="' + escAttr(item.name) + '" aria-selected="' + (k === dirPickerCursor) + '"><span class="dir-dd-name">📁 ' +
        esc(item.name) + '</span></button>';
    }
    if (dirPickerTruncated) html += '<div class="dir-dd-more">' + esc(dlText('子目录过多，仅显示前 500 个——请用筛选缩小范围')) + '</div>';
    list.innerHTML = html;
  }
  dirPickerPendingPick = null;
  paintDirCursor();
}

function paintDirCursor() {
  var options = dirPickerElements().list.querySelectorAll('.dir-dd-item');
  for (var i = 0; i < options.length; i++) {
    options[i].setAttribute('aria-selected', String(i === dirPickerCursor));
  }
  if (dirPickerCursor >= 0 && options[dirPickerCursor]) options[dirPickerCursor].scrollIntoView({ block: 'nearest' });
}

function moveDirCursor(delta) {
  if (!dirPickerFiltered.length) return;
  dirPickerCursor = (dirPickerCursor + delta + dirPickerFiltered.length) % dirPickerFiltered.length;
  paintDirCursor();
}

function loadDirPicker(root) {
  dirPickerRoot = root;
  dirPickerElements().path.textContent = root;
  dirPickerElements().list.innerHTML = '<div class="dir-dd-empty">' + esc(dlText('正在读取子目录…')) + '</div>';
  dirPickerStatus('');
  feed.listChildDirs(root, function (listing) {
    if (dirPickerRoot !== (listing && listing.path)) return;   // 已切到别的目录，丢弃过期结果
    dirPickerItems = (listing && listing.dirs) || [];
    dirPickerTruncated = !!(listing && listing.truncated);
    if (listing && listing.error) dirPickerStatus(listing.error, true);
    else if (!dirPickerItems.length) dirPickerStatus('此目录下没有子目录');
    else dirPickerStatus(dirPickerItems.length + dlText(' 个子目录'));
    renderDirList();
  });
}

function closeDirPicker() {
  if (!dirPickerOpen) return;
  dirPickerOpen = false;
  dirPickerElements().box.hidden = true;
  dirPickerCanCreate = false;
  dirPickerMirror = false;
  dirPickerPendingPick = null;
  toggleDirPickerCreate(false);
  if (dirPickerAnchor) {
    dirPickerAnchor.setAttribute('aria-expanded', 'false');
    var anchor = dirPickerAnchor;
    dirPickerAnchor = null;
    if (anchor.tagName === 'INPUT') {
      // 触发源是输入框（主界面盘内路径）时，回焦点但不再自动弹开
      dirPickerSuppressAnchorFocus = true;
      anchor.focus();
    } else {
      anchor.focus();
    }
  }
}

function confirmDirPicker(path) {
  var onPick = dirPickerOnPick;
  closeDirPicker();
  if (onPick && path) onPick(path);
}

/* openDirPicker(anchor, root, onPick, opts)：opts.canCreate 开启「新建文件夹」入口（仅设置浏览）；
   opts.mirror 让锚点输入框自身充当筛选框（主界面盘内路径，焦点不进下拉）。 */
function openDirPicker(anchor, root, onPick, opts) {
  var box = dirPickerElements().box;
  var wasOpen = dirPickerOpen && dirPickerAnchor === anchor;
  if (dirPickerOpen) closeDirPicker();
  if (wasOpen) return;   // 再点同一个按钮 = 关闭
  dirPickerAnchor = anchor;
  dirPickerOnPick = onPick;
  dirPickerCanCreate = !!(opts && opts.canCreate);
  dirPickerMirror = !!(opts && opts.mirror);
  dirPickerPendingPick = null;
  dirPickerOpen = true;
  anchor.setAttribute('aria-expanded', 'true');
  // 锚点在设置 dialog 内 → 下拉搬进 dialog（modal 处于顶层，外面进不去）；
  // 锚点在主界面（盘内路径）→ 下拉挂到 body，避免被 display:none 的 dialog 连带隐藏。
  var settingsDialog = document.getElementById('settings');
  var host = anchor.closest && anchor.closest('#settings') ? settingsDialog : document.body;
  if (box.parentElement !== host) host.appendChild(box);
  var rect = anchor.getBoundingClientRect();
  box.hidden = false;
  var width = box.offsetWidth, height = box.offsetHeight;
  var left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - width - 8));
  var top = rect.bottom + 6;
  if (top + height > window.innerHeight - 8) top = Math.max(8, rect.top - height - 6);   // 上方空间更足时朝上弹
  box.style.left = left + 'px';
  box.style.top = top + 'px';
  dirPickerElements().filter.value = '';
  paintDirPickerCreate();
  loadDirPicker(root);
  if (dirPickerMirror) {
    renderDirList();
    anchor.focus();
  } else {
    dirPickerElements().filter.focus();
  }
}

function initDirPicker() {
  var parts = dirPickerElements();
  parts.filter.addEventListener('input', renderDirList);
  parts.filter.addEventListener('keydown', function (event) {
    if (event.key === 'ArrowDown') { event.preventDefault(); moveDirCursor(1); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); moveDirCursor(-1); }
    else if (event.key === 'Enter') {
      event.preventDefault();
      if (dirPickerCursor >= 0 && dirPickerFiltered[dirPickerCursor]) confirmDirPicker(dirPickerFiltered[dirPickerCursor].path);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeDirPicker();
    }
  });
  parts.list.addEventListener('click', function (event) {
    var item = event.target.closest('.dir-dd-item');
    if (item && item.dataset.path) confirmDirPicker(item.dataset.path);
  });
  parts.up.addEventListener('click', function () {
    var parent = dirPickerRoot.replace(/\\+$/, '').replace(/\\[^\\]+$/, '');
    if (!/^[A-Za-z]:$/.test(parent)) parent += '\\';
    if (parent && parent !== dirPickerRoot) loadDirPicker(parent);
  });
  parts.here.addEventListener('click', function () { confirmDirPicker(dirPickerRoot); });
  // 新建文件夹（仅设置浏览开启）：展开输入行，Enter 创建、Esc 收起
  if (parts.createOpen) parts.createOpen.addEventListener('click', function () { toggleDirPickerCreate(true); });
  if (parts.createCancel) parts.createCancel.addEventListener('click', function () { toggleDirPickerCreate(false); });
  if (parts.createBtn) parts.createBtn.addEventListener('click', createDirPickerFolder);
  if (parts.createName) parts.createName.addEventListener('keydown', function (event) {
    if (event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); createDirPickerFolder(); }
    else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); toggleDirPickerCreate(false); }
  });
  // 点下拉/触发按钮之外的地方关闭（mousedown 先于 click，避免立刻又被打开）
  document.addEventListener('mousedown', function (event) {
    if (!dirPickerOpen) return;
    if (parts.box.contains(event.target) || (dirPickerAnchor && dirPickerAnchor.contains(event.target))) return;
    closeDirPicker();
  });
  document.addEventListener('disklens-language-change', function () {
    if (!dirPickerOpen) return;
    parts.path.textContent = dirPickerRoot;
    parts.filter.placeholder = dlText('筛选子目录');
    parts.up.textContent = dlText('上一级');
    parts.here.textContent = dlText('选择当前目录');
    if (parts.createOpen) parts.createOpen.textContent = dlText('新建文件夹');
    if (parts.createName) parts.createName.placeholder = dlText('新建文件夹名称');
    if (parts.createBtn) parts.createBtn.textContent = dlText('创建');
    if (parts.createCancel) parts.createCancel.textContent = dlText('取消');
    renderDirList();
  });
}

(function () {
  if (document.getElementById('dir-dropdown')) {
    document.addEventListener('DOMContentLoaded', initDirPicker);
  }
})();

function runMigrateCheck() {
  var destRoot = migSelectedRoot();
  if (!destRoot || !migSrc) return;
  var basename = migSrc.replace(/\\+$/, '').split('\\').pop();
  el('mig-dest').textContent = destRoot.replace(/\\+$/, '') + '\\' + basename;
  el('mig-start').disabled = true;
  el('mig-start').textContent = dlText('检查中…');
  el('mig-check').innerHTML = dlText('<div class="mig-note"><span class="spin" style="width:14px;height:14px;border-width:2px;display:inline-block;vertical-align:-3px;margin-right:8px"></span>正在评估：统计体积、检查空间与可迁移性…</div>');
  migChecking = true;
  feed.migrateCheck(migSrc, destRoot, function (r) {
    migChecking = false;
    if (!r) { el('mig-check').innerHTML = dlText('<div class="mig-err">预检失败</div>'); return; }
    var html = '';
    for (var i = 0; i < r.blockers.length; i++)
      html += '<div class="mig-item err">⛔ ' + esc(dlNativeText(r.blockers[i])) + '</div>';
    for (var j = 0; j < r.warnings.length; j++)
      html += '<div class="mig-item warn">⚠ ' + esc(dlNativeText(r.warnings[j])) + '</div>';
    if (r.ok) {
      el('mig-dest').textContent = r.dest_path;
      var fast = r.same_volume ? dlText('（同卷：rename 瞬时完成）') : dlText('（复制 → 校验 → 切换）');
      html += dlText('<div class="mig-item ok">✓ 可以迁移：') + fmt(r.src_bytes) + ' · ' + r.src_files.toLocaleString() + dlText(' 个文件 ') + fast + '</div>';
    } else {
      html += dlText('<div class="mig-card"><div class="mig-card-t">💡 无法自动迁移？</div><div class="mig-card-s">系统文件与被程序写死的数据目录不适合 junction 迁移——请到对应软件的设置里修改存储位置（虚拟内存、Docker、WSL、OneDrive、Steam 等常见项的改法见本页指引）。</div></div>');
    }
    el('mig-check').innerHTML = html;
    el('mig-vol-info').textContent = dlText('目标剩余 ') + fmt(r.dest_free);
    el('mig-start').disabled = !r.ok;
    el('mig-start').textContent = r.ok ? dlText('开始迁移') : dlText('不可迁移');
  });
}

function renderMigProgress(ev) {
  el('mig-prog').style.display = '';
  var pct = ev.bytes_total > 0 ? Math.min(100, ev.bytes_done / ev.bytes_total * 100) : (ev.stage === 'done' ? 100 : 0);
  el('mig-fill').style.width = pct.toFixed(1) + '%';
  var stageNames = { copy: dlText('复制'), verify: dlText('校验'), switch: dlText('切换') };
  var st = stageNames[ev.stage] || '';
  if (ev.stage === 'verify' || ev.stage === 'switch') pct = 100; // 两阶段瞬间完成
  el('mig-stage').textContent = st ? st + '… ' + fmt(ev.bytes_done) + ' / ' + fmt(ev.bytes_total) : ev.message;
  el('mig-cur').textContent = ev.current || '';
}

function renderMigLocked(ev) {
  el('mig-locked').style.display = '';
  var html = '<div class="mig-item err">⛔ ' + esc(dlNativeText(ev.message)) + '</div>';
  html += migrationGuidance(ev.locked);
  html += '<div class="mig-locked-list">';
  for (var i = 0; i < ev.locked.length && i < 20; i++)
    html += '<div class="mig-mono mig-locked-row">' + esc(ev.locked[i]) + '</div>';
  if (ev.locked.length > 20)
    html += dlText('<div class="mig-locked-row">…共 ') + ev.locked.length + dlText(' 个</div>');
  html += '</div>';
  el('mig-locked').innerHTML = html;
}

function onMigrateEvent(ev) {
  if (!ev || !ev.stage) return;
  if (ev.stage === 'copy' || ev.stage === 'verify' || ev.stage === 'switch') {
    renderMigProgress(ev);
    return;
  }
  if (ev.stage === 'locked') {
    renderMigProgress(ev);
    renderMigLocked(ev);
    migRunning = false;
    el('mig-stop').style.display = 'none';
    el('mig-start').style.display = '';
    el('mig-start').disabled = false;
    el('mig-start').textContent = dlText('重试');
    return;
  }
  if (ev.stage === 'done') {
    renderMigProgress(ev);
    el('mig-stage').textContent = '✓ ' + dlNativeText(ev.message);
    el('mig-fill').style.width = '100%';
    el('mig-fill').classList.add('ok');
    migRunning = false;
    el('mig-stop').style.display = 'none';
    el('mig-start').style.display = 'none';
    el('mig-rescan').style.display = '';
    // done 态提供撤销入口（撤销完成后 junction 已不存在，不再显示）
    if (!migUndoing && migSrc && migSelectedRoot()) el('mig-undo').style.display = '';
    el('mig-cancel').disabled = false;
    return;
  }
  if (ev.stage === 'error' || ev.stage === 'aborted') {
    el('mig-prog').style.display = '';
    el('mig-stage').textContent = (ev.stage === 'error' ? '⛔ ' : '⏹ ') + dlNativeText(ev.message);
    migRunning = false;
    el('mig-stop').style.display = 'none';
    if (ev.locked && ev.locked.length) {
      el('mig-locked').style.display = '';
      el('mig-locked').innerHTML = migrationGuidance(ev.locked) +
        '<div class="mig-locked-list">' + ev.locked.slice(0, 20).map(function (p) {
          return '<div class="mig-mono mig-locked-row">' + esc(p) + '</div>';
        }).join('') + '</div>';
      el('mig-start').style.display = '';
      el('mig-start').disabled = false;
      el('mig-start').textContent = dlText('重试');
    } else {
      el('mig-start').style.display = '';
      el('mig-start').disabled = ev.stage === 'error' && /不可迁移|系统目录|盘根/.test(ev.message);
      if (!el('mig-start').disabled) el('mig-start').textContent = dlText('重试');
    }
    el('mig-cancel').disabled = false;
  }
}

function closeMigrate() {
  if (migRunning) { feed.migrateStop(); migRunning = false; }
  el('mig-mask').style.display = 'none';
}

(function initMigrateUI() {
  document.getElementById('mi-migrate').addEventListener('click', function () {
    var p = menuPath;
    hideCtx();
    if (p) openMigrate(p);
  });
  el('mig-vol').addEventListener('change', function () {
    if (migChecking) return;
    migDestDir = '';   // 换卷 = 回到卷根；之前选的具体文件夹作废
    runMigrateCheck();
  });
  el('mig-pick').addEventListener('click', pickMigrateFolder);
  if (!window.__TAURI__) el('mig-pick').style.display = 'none';
  el('mig-start').addEventListener('click', function () {
    if (migRunning || migChecking || el('mig-start').disabled) return;
    el('mig-start').style.display = 'none';
    el('mig-stop').style.display = '';
    el('mig-locked').style.display = 'none';
    el('mig-fill').classList.remove('ok');
    migRunning = true;
    el('mig-cancel').disabled = true;
    feed.migrateStart(migSrc, migSelectedRoot());
  });
  el('mig-stop').addEventListener('click', function () { feed.migrateStop(); });
  // 撤销迁移：删 junction + 数据回原位（复用迁移对话框的进度/事件流展示）
  el('mig-undo').addEventListener('click', function () {
    if (!migSrc || !migSelectedRoot()) return;
    migUndoing = true;
    el('mig-undo').disabled = true;
    el('mig-start').style.display = 'none';
    el('mig-rescan').style.display = 'none';
    el('mig-locked').style.display = 'none';
    el('mig-prog').style.display = '';
    el('mig-fill').classList.remove('ok');
    migRunning = true;
    el('mig-cancel').disabled = true;
    el('mig-stage').textContent = dlText('撤销中…');
    feed.migrateUndo(migSrc, migSelectedRoot());
    // 进度/结果由 migrate-update 事件流驱动 onMigrateEvent（撤销事件同构）
  });
  el('mig-rescan').addEventListener('click', function () {
    closeMigrate();
    el('scan-btn').click();   // 重新扫描以刷新视图
  });
  el('mig-cancel').addEventListener('click', closeMigrate);
  el('mig-close').addEventListener('click', closeMigrate);
  el('mig-mask').addEventListener('mousedown', function (ev) {
    if (ev.target === this && !migRunning) closeMigrate();
  });
})();
