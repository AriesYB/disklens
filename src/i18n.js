/* DiskLens interface messages. Keep paths, filenames, and diagnostic data as provided. */
var diskLensEnglish = Object.freeze({
  "移入回收站？": "Move to the Recycle Bin?",
  "复制失败：": "Copy failed: ",
  "撤销完成": "Undo complete",
  "迁移完成": "Move complete",
  "目标不能位于源目录内部": "The destination cannot be inside the source folder.",
  "目标位置已存在：": "Destination already exists: ",
  "目标文件夹不存在：": "Destination folder does not exist: ",
  "无法读取源路径：": "Could not read the source path: ",
  "目录刷新完成": "Folder refresh complete",
  "DiskLens 盘析 — 看清每一寸磁盘": "DiskLens — Disk Space Analyzer",
  "关于 DiskLens": "About DiskLens",
  "盘析": "",
  "当前路径": "Current path",
  "盘符": "Drive",
  "盘内相对路径": "Relative path on the drive",
  "盘内路径（留空为盘根）": "Path on drive (blank for root)",
  "开始扫描": "Start scan",
  "停止": "Stop",
  "让 AI 根据当前路径的扫描数据给出迁移或清理提案": "Ask AI to suggest migration or cleanup for the scanned path",
  "🤖 AI 分析": "🤖 AI analysis",
  "就绪": "Ready",
  "方块视图": "Treemap",
  "列表视图": "List",
  "大文件榜": "Largest files",
  "类型统计": "File types",
  "历史对比": "Scan history",
  "自动展开控制（两个条件可任选，同时启用时需都满足）：占比限制多大的子目录才展开；深度限制最多展开几层。手动单击展开不受限": "Set a minimum size share or a maximum depth for automatic expansion. With both set, both apply. Click any folder to expand it manually.",
  "自动展开": "Auto-expand",
  "占比不限": "Any size",
  "深度不限": "Any depth",
  "1 层": "1 level",
  "2 层": "2 levels",
  "3 层": "3 levels",
  "5 层": "5 levels",
  "搜索名称，支持 * ? 通配（含目录名）": "Search file or folder names (* and ? supported)",
  "导出当前榜单（含搜索结果）为 CSV": "Export the current ranking, including search results, to CSV",
  "📤 导出 CSV": "📤 Export CSV",
  "导出类型统计为 CSV": "Export file type statistics to CSV",
  "导出对比结果为 CSV": "Export the scan comparison to CSV",
  "等待扫描开始…": "Waiting for scan…",
  "关于": "About",
  "看清每一寸磁盘": "See what is using your disk space",
  "正在启动…": "Starting…",
  "无权限目录": "Inaccessible folders",
  "关闭": "Close",
  "下列目录无法读取（ACL 受限），体积只含已读到的部分。可提升权限（以管理员运行）后重扫获得完整数据。": "Permissions prevent access to the folders below. Sizes include only readable data. Run as administrator and scan again to include more files.",
  "📋 复制全部路径": "📋 Copy all paths",
  "在资源管理器中打开": "Open in File Explorer",
  "调出系统右键菜单…": "Show Windows context menu…",
  "复制完整路径": "Copy full path",
  "进入此目录": "Open this folder",
  "展开": "Expand",
  "）": ")",
  "重新扫描此目录": "Rescan this folder",
  "移入回收站（可还原）": "Move to Recycle Bin",
  "迁移此目录（junction）…": "Move this folder with a junction…",
  "AI 辅助迁移 / 清理…": "AI-assisted migration or cleanup…",
  "AI 辅助迁移 / 清理": "AI-assisted migration or cleanup",
  "迁移设置": "Migration settings",
  "提案默认目标文件夹": "Default proposal destination folder",
  "清除默认目标": "Clear default destination",
  "目录选择需要 Windows 桌面应用": "Folder selection requires the Windows desktop app",
  "请选择迁移目标文件夹": "Choose a destination folder",
  "本次改选": "Choose for this move",
  "恢复目标": "Reset destination",
  "迁移到": "Move to",
  "无法设置迁移目标：": "Could not set the destination: ",
  "请选择本地盘符下的有效文件夹": "Choose a valid folder on a local drive",
  "多项迁移使用了同一目标位置，请为其中一项改选文件夹": "Multiple moves use the same destination. Choose another folder for one of them.",
  "确认迁移到以下位置？": "Move to the following destinations?",
  "预检目标与确认位置不一致，请重新选择目标文件夹": "The checked destination differs from the confirmed path. Choose the folder again.",
  "目标不能包含源目录": "The destination cannot contain the source folder.",
  "请选择本地 NTFS 目标卷": "Choose a destination on a local NTFS drive.",
  "源目录必须位于本地 NTFS 卷": "The source folder must be on a local NTFS drive.",
  "操作已停止": "Operation stopped",
  "操作完成，请检查残留目录：": "Operation complete. Check the remaining folder: ",
  "（复制 → 校验 → 切换）": "(Copy → verify → switch)",
  "迁移校验失败：文件树或 junction 目标已变化": "Verification failed because the file tree or a junction target changed.",
  "🔍 扫描分析": "🔍 Analyze scan",
  "AI 出方案 · 应用内执行": "Review suggestions and run them in DiskLens",
  "🔧 深度处理此目录": "🔧 Inspect this folder in depth",
  "AI 自己动手 · 需装 skill": "Use an AI assistant with the skill installed",
  "高级": "Advanced",
  "端点": "Endpoint",
  "📋 复制": "📋 Copy",
  "令牌": "Token",
  "生成新令牌并写盘，旧令牌立即失效（重启后也不再变化）。已发给 AI 的接入信息需重新复制": "Save a new token and invalidate the old one immediately. Copy the new token to reconnect your assistant.",
  "换新令牌": "Rotate token",
  "允许 AI 访问本机数据（仅 127.0.0.1 + 令牌校验）": "Allow AI access to local data (127.0.0.1 with token authentication)",
  "分析数据": "Data source",
  "重新扫描": "Rescan",
  "使用已有记录": "Use previous scan",
  "📋 复制 AI 指令": "📋 Copy AI prompt",
  "GitHub 仓库": "GitHub repository",
  "直接 junction 迁移…": "Move using a junction…",
  "查看指令内容": "View prompt",
  "还没装 skill？一条命令安装：": "Install the skill with:",
  "🤖 AI 提案": "🤖 AI suggestions",
  "收起（提案保留，可从状态栏「📋 待确认」重新打开）": "Hide this panel. You can reopen pending suggestions from the status bar.",
  "来自 AI 助手的建议清单。勾选要执行的": "Review the AI assistant’s suggestions. Select the",
  "迁移": "folder moves",
  "项后点击执行—— 复制 → 校验 → junction 切换全程由 DiskLens 完成，任何失败源目录原样保留。 清理类建议只做展示与定位（删除请自行确认）。": "you want to run. DiskLens copies and verifies files, then creates a junction. Failed moves leave the source directory in place. Cleanup suggestions help you locate files and review them before deletion.",
  "全部忽略": "Dismiss all",
  "执行选中项": "Run selected",
  "看清每一寸磁盘 —— 实时方块图 · 列表 · 大文件榜 · junction 迁移": "Explore disk usage with a live treemap, folder list, largest files, and junction migration.",
  "问题反馈 / 功能建议": "Send feedback",
  "应用内提交": "Send from DiskLens",
  "复制诊断报告（本机运行日志）": "Copy diagnostics and local logs",
  "进剪贴板": "To clipboard",
  "带日志去 GitHub 提 Issue": "Open a GitHub issue with logs",
  "提交前可检查内容": "Review before submitting",
  "项目主页（下载 / 使用指南）": "Project website and downloads",
  "开源仓库（MIT，求 Star）": "Source repository (MIT)",
  "公开反馈": "Public issue tracker",
  "更新日志": "Release notes",
  "⟳ 检查更新": "⟳ Check for updates",
  "磁盘分析在本机运行。检查更新和主动提交反馈时会联网。": "Disk analysis runs locally. Checking for updates or sending feedback uses an internet connection.",
  "类型": "Type",
  "问题": "Bug",
  "建议": "Suggestion",
  "其他": "Other",
  "反馈内容": "Feedback",
  "发生了什么，或希望增加什么功能？": "What happened or what would you like to see?",
  "联系方式（选填）": "Contact information (optional)",
  "邮箱或其他联系方式": "Email or other contact information",
  "附上诊断日志": "Include diagnostic logs",
  "诊断预览（近期日志可能含本机路径，可编辑）": "Diagnostic preview (editable, may include local paths)",
  "提交后，表单内容和应用版本将存到 ikanp.top。": "Submitting sends the form contents and app version to ikanp.top.",
  "反馈副本": "Feedback copy",
  "返回": "Back",
  "提交反馈": "Send feedback",
  "发现新版本": "Update available",
  "立即更新": "Install update",
  "以后再说": "Later",
  "迁移目录": "Move folder",
  "迁移到": "Move to",
  "选择一个具体的文件夹作为迁移目标": "Choose a destination folder",
  "📁 选择文件夹…": "📁 Choose folder…",
  "目标路径": "Destination",
  "检查中…": "Checking…",
  "验证相关软件可用后，可一键撤销：删 junction 并把数据搬回原位": "Undo removes the junction and moves the data back to its original location.",
  "↩ 撤销迁移": "↩ Undo move",
  "界面语言": "Interface language",
  "源不是目录（junction 方式只适用于目录；文件请到对应软件里改路径）": "The source must be a folder. To move a file, change its location in the app that uses it.",
  "源本身已是链接（junction/symlink），无需重复迁移": "The source already points to another location through a junction or symlink.",
  "暂不支持该路径类型（需要本地盘符路径）": "The source must be on a local drive.",
  "目标需为本地盘符路径（如 D:\\）": "The destination must be on a local drive, such as D:\\.",
  "无法解析目录名": "Could not resolve the folder name.",
  "源目录内含其他链接（junction/symlink），暂不支持嵌套链接迁移": "The source contains nested junctions or symlinks, which this move does not support.",
  "目标卷为 FAT32（单文件 4GB 上限），建议选择 NTFS 卷": "FAT32 limits individual files to 4 GB. Select an NTFS drive if possible.",
  "这是软件安装/公共数据目录：junction 对程序透明，通常无感；但带自更新校验的软件可能异常，建议优先在软件内改路径": "This is an app installation or shared data folder. A junction usually preserves access, but some self-updating apps may fail verification. Change the path in the app if available.",
  "💻 所有磁盘": "💻 All drives",
  "刚刚": "just now",
  " 分钟": " min",
  " 小时": " hr",
  " 天": " days",
  "单击展开/收起 · 双击进入 · 右键更多操作": "Click to expand or collapse · Double-click to open · Right-click for actions",
  "双击进入目录 · 单击表头排序 · 右键更多操作": "Double-click to open folders · Click headers to sort · Right-click for actions",
  "双击定位所在目录 · 「定位」在资源管理器中选中 · 顶部可按名称搜索（含目录）": "Double-click to jump to the containing folder · Locate opens File Explorer · Search by file or folder name",
  "单击类型行 → 查看该扩展名的全部大文件": "Click a file type to see its largest files",
  "上次扫描 vs 本次：增长/新增最大的目录（重扫两次后可用）": "Compare two scans to find the largest new or growing folders",
  "后台扫描中…": "Scanning in the background…",
  "渲染异常：": "Display error: ",
  " · 尚未扫描</b>": " · No scan yet</b>",
  "卷总容量 <b>": "Drive capacity <b>",
  "卷已用 <b>": "Used space <b>",
  "<span style=\"color:var(--muted,#5B6472)\">尚未扫描 · 点「开始扫描」开始</span>": "<span style=\"color:var(--muted,#5B6472)\">Select Start scan to begin</span>",
  "当前 <b>": "Current path <b>",
  "</b> · 尚未扫描": "</b> · No scan yet",
  " 还没有扫描记录 —— 点上方「开始扫描」开始</div></div>": " has no scan history. Select Start scan to begin.</div></div>",
  "⬅ 返回": "⬅ Back",
  " · 占用 ": " · On disk ",
  "已扫描 ": "Scanned ",
  "根目录总计 ": "Root total ",
  "（占用 ": " (on disk ",
  "已访问 ": "Visited ",
  " 个目录、": " folders, ",
  " 个文件": " files",
  "已完成 ": "Finished ",
  " 个扫描根": " scan roots",
  "用时 ": "Elapsed ",
  " · 已感知 ": " · Detected ",
  " 项变更": " changes",
  " 项": " items",
  "<div class=\"d-empty\">当前扫描没有受限目录</div>": "<div class=\"d-empty\">No inaccessible folders in this scan</div>",
  "<div class=\"d-act\"><button class=\"d-open\">📂 定位</button><button class=\"d-go\">进入</button></div></div>": "<div class=\"d-act\"><button class=\"d-open\">📂 Locate</button><button class=\"d-go\">Open</button></div></div>",
  "已复制 ": "Copied ",
  " 条路径": " paths",
  "已复制 CSV 到剪贴板（浏览器模式）": "CSV copied to the clipboard (browser mode)",
  "剪贴板不可用，浏览器模式请在客户端内导出": "Clipboard unavailable. Export from the desktop app instead.",
  "CSV 表格": "CSV files",
  "已导出：": "Exported: ",
  "导出失败：": "Export failed: ",
  "文件": "File",
  "目录": "Folder",
  "排名": "Rank",
  "完整路径": "Full path",
  "名称": "Name",
  "大小(字节)": "Size (bytes)",
  "占用(字节)": "On disk (bytes)",
  "大小(可读)": "Size (formatted)",
  "扩展名": "Extension",
  "文件数": "Files",
  "AI 发起的后台扫描中…": "Scanning in the background for AI analysis…",
  "完成": "Done",
  "扫描完成": "Scan complete",
  "，用时 ": " · Elapsed ",
  "s，增量复用 ": "s · Reused ",
  " 个目录": " folders",
  " · 部分明细已聚合": " · Some entries are grouped",
  " · 部分明细已聚合，优先保留大目录": " · Some entries are grouped to retain details for larger folders",
  "后台刷新目录中…": "Refreshing folder in the background…",
  "目录刷新已停止": "Folder refresh stopped",
  "目录刷新结束": "Folder refresh finished",
  "准备后台扫描…": "Preparing scan…",
  "调出系统右键菜单失败：": "Could not open Windows context menu: ",
  "模拟扫描完成": "Demo scan complete",
  "已停止": "Stopped",
  "浏览器模式：打开文件夹需在 Tauri 客户端内使用": "Opening folders is available in the desktop app.",
  "浏览器模式：调出系统右键菜单需在 Tauri 客户端内使用": "The Windows context menu is available in the desktop app.",
  "系统目录（C:\\Windows）不可迁移": "The Windows system folder cannot be moved.",
  "开始迁移前请关闭正在使用该目录的程序": "Close any apps using this folder before moving it.",
  "（模拟）开始迁移前请关闭正在使用该目录的程序": "(Demo) Close any apps using this folder before moving it.",
  "已停止：已完成部分保留，重新发起会自动续传": "Stopped. Completed files are kept and the next attempt will resume.",
  "复制中…": "Copying…",
  "校验中…": "Verifying…",
  "切换中：删除源目录内容…": "Switching over: removing contents from the source…",
  "（模拟）迁移完成：原路径已是指向新位置的 junction": "(Demo) Move complete. A junction at the original path points to the new folder.",
  "已移除 junction，正在恢复原目录…": "Junction removed. Restoring the original folder…",
  "撤销完成：数据已回到原位": "Undo complete. Data restored to the original location.",
  "⚠ 上次会话异常退出——可在「关于」面板带日志反馈": "⚠ The previous session ended unexpectedly. Send logs through About.",
  "已恢复上次扫描结果（": "Restored earlier scan (",
  " 小时前）· 建议重新扫描刷新": " hr ago). Rescan to refresh.",
  "浏览器模式（合成数据）": "Browser demo (sample data)",
  "正在停止扫描…": "Stopping scan…",
  "扫描进行中——请先「停止」再切换扫描范围": "Stop the current scan before changing its scope.",
  "全部磁盘": "All drives",
  "已切换到 ": "Switched to ",
  " · 显示上次扫描结果": " · Showing previous scan",
  "前）": " ago)",
  " · 点「开始扫描」刷新": " · Select Start scan to refresh",
  " · 该范围尚未扫描，点「开始扫描」开始": " · Select Start scan to scan this location",
  "请输入有效的盘内路径": "Enter a valid path on this drive.",
  "请输入文件夹路径": "Enter a folder path.",
  "已有扫描在进行，请先等它结束或点击「停止」": "Wait for the current scan to finish or select Stop.",
  "\">💻 全部磁盘（": "\">💻 All drives (",
  " 个 · 剩余 ": " · Free ",
  " · 剩余 ": " · Free ",
  "<div class=\"l-up\" id=\"l-up\">⬅ 返回上一级（": "<div class=\"l-up\" id=\"l-up\">⬅ Up one level (",
  "已汇总大小。点击「开始扫描」查看目录明细。": "Size is summarized. Select Start scan to see details.",
  "空目录，没有子项": "This folder is empty.",
  "正在统计子项…": "Counting items…",
  ">上一页</button> ": ">Previous</button> ",
  " 页 · ": " pages · ",
  " 项 <button data-list-page=\"1\"": " items <button data-list-page=\"1\"",
  ">下一页</button></div>": ">Next</button></div>",
  "<div class=\"th\" data-sort=\"name\">名称": "<div class=\"th\" data-sort=\"name\">Name",
  "<div class=\"th rt\" data-sort=\"size\">大小": "<div class=\"th rt\" data-sort=\"size\">Size",
  "<div class=\"th rt\">占用</div>": "<div class=\"th rt\">On disk</div>",
  "<div class=\"th\">占比</div>": "<div class=\"th\">Share</div>",
  "<div class=\"th\">状态</div></div>": "<div class=\"th\">Status</div></div>",
  "⟳ 统计中": "⟳ Counting",
  "⛔ 受限": "⛔ Restricted",
  "☁ 云端": "☁ Cloud",
  "⛓ 硬链接": "⛓ Hard link",
  "✓ 就绪": "✓ Ready",
  "匹配 ": "Matched ",
  " · 实时更新中": " · Updating live",
  "共 ": "Total: ",
  " 个 ≥1MB 大文件": " files ≥1 MB",
  "搜索「": "Search for “",
  "」命中 <b>": "” found <b>",
  "</b> 项（大文件 + 目录名匹配）": "</b> items (large files and matching folder names)",
  "共 <b>": "Total: <b>",
  "</b> 个 ≥1MB 的大文件": "</b> files ≥1 MB",
  "没有匹配「": "No files or folders match “",
  "」的文件或目录（搜索范围：已入索引的大文件与全部目录）": "” (searched indexed large files and all folders)",
  "扫描中，发现大文件后自动上榜": "Scanning. Large files appear here as they are found.",
  "本次扫描未发现 ≥1MB 的大文件": "This scan found no files ≥1 MB.",
  "<div class=\"f-head\"><div>#</div><div>名称</div><div class=\"f-fsize\" style=\"text-align:right\">大小</div>": "<div class=\"f-head\"><div>#</div><div>Name</div><div class=\"f-fsize\" style=\"text-align:right\">Size</div>",
  "<div>所在位置</div><div></div></div>": "<div>Location</div><div></div></div>",
  "<div class=\"f-act\"><button class=\"icon-btn act-open\">📂 定位</button>": "<div class=\"f-act\"><button class=\"icon-btn act-open\">📂 Locate</button>",
  "<button class=\"icon-btn act-copy\">📋 复制</button></div></div>": "<button class=\"icon-btn act-copy\">📋 Copy</button></div></div>",
  "<div class=\"f-meta\">（仅显示前 ": "<div class=\"f-meta\">Showing the first ",
  " 个，其余 ": " items. ",
  " 个已省略，导出 CSV 含全部结果）</div>": " more are available in the CSV export.</div>",
  "（无扩展名）": "(No extension)",
  "</b> 种类型 · <b>": "</b> types · <b>",
  "</b> 个文件 · 单击行查看该类型文件": "</b> files · Select a row to see files of that type",
  "暂无类型数据（扫描开始后自动聚合）": "File types will appear when a scan starts.",
  "扫描中…": "Scanning…",
  "先扫描，类型分布自动聚合": "Start a scan to see the distribution by file type.",
  "<div class=\"t-head\"><div>类型</div><div class=\"rt\">文件数</div>": "<div class=\"t-head\"><div>Type</div><div class=\"rt\">Files</div>",
  "<div class=\"rt\">大小</div><div class=\"rt\">占用</div><div>占比</div></div>": "<div class=\"rt\">Size</div><div class=\"rt\">On disk</div><div>Share</div></div>",
  "暂无历史数据——连续完成两次扫描后，这里显示「上次 vs 本次」的目录级增减": "Complete two scans to compare folder sizes.",
  "<div class=\"t-empty\">完成两次扫描后可查看：哪些目录在增长、哪些是新出现的大头</div>": "<div class=\"t-empty\">Complete two scans to see new and growing folders.</div>",
  "上次扫描是其他范围（": "The last scan covered a different location (",
  "）——重新扫描当前范围后即可对比": "). Rescan this location to compare results.",
  "<div class=\"t-empty\">历史对比按范围分开：切回上次扫描的范围，或重新扫描当前范围</div>": "<div class=\"t-empty\">Select the previous scan location or scan the current location again to compare.</div>",
  "上次：": "Previous: ",
  "</b> 个增长目录 / <b>": "</b> growing folders / <b>",
  "</b> 个新增大目录（≥1MB）": "</b> new large folders (≥1 MB)",
  "<div class=\"f-meta\" style=\"padding-left:18px\">📈 增长最大（本次 - 上次）</div>": "<div class=\"f-meta\" style=\"padding-left:18px\">📈 Largest increases since the previous scan</div>",
  "<div class=\"t-head\"><div>目录</div><div class=\"rt\">上次</div><div class=\"rt\">本次</div><div class=\"rt\">增量</div><div></div></div>": "<div class=\"t-head\"><div>Folder</div><div class=\"rt\">Previous</div><div class=\"rt\">Current</div><div class=\"rt\">Change</div><div></div></div>",
  "<div class=\"f-meta\" style=\"padding-left:18px;margin-top:10px\">🆕 新出现的大目录</div>": "<div class=\"f-meta\" style=\"padding-left:18px;margin-top:10px\">🆕 New large folders</div>",
  "<div class=\"t-head\"><div>目录</div><div class=\"rt\" colspan2></div><div class=\"rt\">大小</div><div></div><div></div></div>": "<div class=\"t-head\"><div>Folder</div><div class=\"rt\" colspan2></div><div class=\"rt\">Size</div><div></div><div></div></div>",
  "</div><div class=\"t-num\">新增</div><div></div></div>": "</div><div class=\"t-num\">New</div><div></div></div>",
  "<div class=\"t-empty\">与上次相比没有明显增长（≥1MB 粒度）——盘面很稳定 👍</div>": "<div class=\"t-empty\">No growth of 1 MB or more since the previous scan.</div>",
  "虚拟内存文件": "Page file",
  "这是系统页面文件，不能搬也不能删。请在「系统属性 → 高级 → 性能设置 → 高级 → 虚拟内存 → 更改」里把它设置到其他盘。": "Use System Properties → Advanced → Performance Settings → Advanced → Virtual Memory → Change to choose another drive.",
  "休眠文件": "Hibernation file",
  "这是休眠/快速启动文件，请在管理员命令行执行 powercfg /h /size 50 缩小，或 powercfg /h off 关闭后自行删除。": "This file supports hibernation and Fast Startup. Run powercfg /h /size 50 in an elevated terminal to reduce its size, or powercfg /h off to disable hibernation.",
  "Docker Desktop 数据盘": "Docker Desktop disk image",
  "请打开 Docker Desktop → Settings → Resources → Advanced → Disk image location，在软件内修改数据盘位置。": "Change the image location in Docker Desktop → Settings → Resources → Advanced → Disk image location.",
  "WSL 子系统": "WSL distribution",
  "WSL 发行版请用官方方式迁移：wsl --export 导出 → wsl --unregister 注销 → wsl --import 导入到新位置。": "Use the WSL tools to move a distribution. Verify the backup from wsl --export before unregistering it, then use wsl --import to restore it to the new location.",
  "Windows 商店应用": "Microsoft Store app",
  "商店应用请在「设置 → 应用 → 安装的应用」里选中应用 → 移动，直接搬会破坏应用。": "Use Settings → Apps → Installed apps → Move for supported Store apps. Moving them manually can break them.",
  "请在 OneDrive 设置 → 同步和备份 → 更改位置 里迁移，直接搬会导致重新下载全部文件。": "Change the location in OneDrive settings. Moving it manually may trigger a full download.",
  "Steam 游戏库": "Steam library",
  "请在 Steam → 设置 → 存储 → 库文件夹 里添加新盘并「移动」游戏，Steam 会自动处理。": "Add a drive under Steam → Settings → Storage, then use Steam to move the game.",
  "构建缓存目录": "Build cache",
  "这类目录可直接用 junction 迁移，构建工具对路径透明，无需在软件里改。": "A junction can move this directory while keeping its original path available to the build tools.",
  " —— 请到软件里改</div><div class=\"mig-card-s\">": " — use the app’s settings</div><div class=\"mig-card-s\">",
  "<div class=\"mig-card\"><div class=\"mig-card-t\">💡 文件被程序占用 —— 关闭程序后重试</div><div class=\"mig-card-s\">下列文件正被某个程序使用。关闭占用它们的程序（或直接退出该软件）后点「重试」。若该软件把数据写死在此路径且无法关闭，请到该软件的设置里修改存储位置（多数软件支持自定义数据目录）。</div></div>": "<div class=\"mig-card\"><div class=\"mig-card-t\">💡 Files are in use</div><div class=\"mig-card-s\">Close the apps that are using the files below, then select Retry. If an app cannot be closed, check whether its settings support changing the data location.</div></div>",
  "<option>加载卷…</option>": "<option>Loading drives…</option>",
  "<div class=\"mig-note\">正在枚举本地卷…</div>": "<div class=\"mig-note\">Finding local drives…</div>",
  "  剩余 ": "  Free ",
  "选择迁移目标文件夹": "Choose a destination folder",
  "设置": "Settings",
  "反馈与诊断": "Feedback and diagnostics",
  "查看诊断": "View diagnostics",
  "收起诊断": "Collapse diagnostics",
  "收起诊断（Esc）": "Collapse diagnostics (Esc)",
  "浏览子目录": "Browse subfolders",
  "选择其他文件夹…": "Choose another folder…",
  "新建文件夹": "New folder",
  "新建文件夹名称": "New folder name",
  "创建": "Create",
  "取消": "Cancel",
  "正在创建文件夹…": "Creating folder…",
  "已创建文件夹：": "Folder created: ",
  "已设为默认目标：": "Set as default destination: ",
  "已清除默认目标": "Cleared the default destination",
  "无法设置迁移目标：": "Could not set the migration destination: ",
  "无法创建文件夹：": "Could not create the folder: ",
  "文件夹名称不能为空": "The folder name cannot be empty",
  "文件夹名称含有非法字符：": "The folder name contains invalid characters: ",
  "文件夹名称不能以点或空格结尾": "The folder name cannot end with a dot or a space",
  "同名文件夹已存在": "A folder with the same name already exists",
  "盘内路径子目录": "Subfolders of this path",
  "目标盘符": "Target drive",
  "子目录": "Subfolders",
  "筛选子目录": "Filter subfolders",
  "正在读取子目录…": "Reading subfolders…",
  "此目录下没有子目录": "No subfolders in this folder",
  "没有匹配的子目录": "No matching subfolders",
  "个子目录": " subfolders",
  "选择当前目录": "Use this folder",
  "子目录过多，仅显示前 500 个——请用筛选缩小范围": "Too many subfolders — showing the first 500. Refine with the filter.",
  "诊断预览": "Diagnostic preview",
  "报告保存在本机，由你选择是否分享。": "The report stays on this device until you choose to share it.",
  "复制报告": "Copy report",
  "导出 TXT": "Export TXT",
  "项目主页": "Project website",
  "源代码": "Source code",
  "用户设置": "User setting",
  "已执行目标": "Executed destination",
  "提案提供的回退目标": "Proposal fallback",
  "内置默认": "Built-in default",
  "内置默认盘": "Built-in drive",
  "（未检测到）": " (not detected)",
  "未检测到内置目标卷。请连接该卷或选择其他本地 NTFS 文件夹。": "The built-in destination drive was not detected. Connect it or choose another local NTFS folder.",
  "无法读取内置目标卷。请检查该卷或选择其他本地 NTFS 文件夹。": "The built-in destination drive could not be read. Check it or choose another local NTFS folder.",
  "内置目标卷不是 NTFS。请选择本地 NTFS 文件夹。": "The built-in destination drive is not NTFS. Choose a folder on a local NTFS drive.",
  "请检查目标后重试，或为此项改选文件夹。": "Check the destination and retry, or choose another folder for this move.",
  "日志文件缺失": "Log file is missing",
  "日志文件无法读取": "Log file could not be read",
  "没有可分享的事件": "No shareable events",
  "仅显示最近的日志": "Showing recent log entries only",
  "DiskLens 诊断报告": "DiskLens diagnostic report",
  "当前会话": "Current session",
  "上次会话（异常退出）": "Previous session (unexpected exit)",
  "上次会话": "Previous session",
  "无法读取本机诊断": "Could not read local diagnostics",
  "已导出诊断报告": "Diagnostic report exported",
  "无法导出诊断报告": "Could not export diagnostics",
  "⚠ 上次会话异常退出，可在设置中查看诊断": "⚠ The previous session ended unexpectedly. View diagnostics in Settings.",

  "目录迁移": "Migration",
  "用于 AI 迁移提案。每项仍可单独改选。": "Used by AI migration proposals. You can choose a different folder for each item.",
  "外观": "Appearance",
  "界面主题": "Theme",
  "浅色": "Light",
  "深色": "Dark",
  "语言": "Language",
  "更新": "Updates",
  "当前版本": "Current version",
  "检查更新": "Check for updates",
  "查看更新": "View update",
  "尚未检查更新": "No update check yet",
  "正在检查更新…": "Checking for updates…",
  "已是最新版本": "You’re up to date",
  "浏览器模式无法检查更新": "Update checks are unavailable in browser mode",
  "此手测版本已停用正式更新": "Updates are disabled in this test build",
  "可更新至": "Update available",
  "<div class=\"mig-note\"><span class=\"spin\" style=\"width:14px;height:14px;border-width:2px;display:inline-block;vertical-align:-3px;margin-right:8px\"></span>正在评估：统计体积、检查空间与可迁移性…</div>": "<div class=\"mig-note\"><span class=\"spin\" style=\"width:14px;height:14px;border-width:2px;display:inline-block;vertical-align:-3px;margin-right:8px\"></span>Checking folder size, free space, and compatibility…</div>",
  "<div class=\"mig-err\">预检失败</div>": "<div class=\"mig-err\">Preflight check failed</div>",
  "（同卷：rename 瞬时完成）": "(same drive: move via rename)",
  "（跨卷：复制 → 校验 → 切换，全程可断点续传）": "(between drives: copy, verify, switch. Interrupted copies can resume.)",
  "<div class=\"mig-item ok\">✓ 可以迁移：": "<div class=\"mig-item ok\">✓ Ready to move: ",
  " 个文件 ": " files ",
  "<div class=\"mig-card\"><div class=\"mig-card-t\">💡 无法自动迁移？</div><div class=\"mig-card-s\">系统文件与被程序写死的数据目录不适合 junction 迁移——请到对应软件的设置里修改存储位置（虚拟内存、Docker、WSL、OneDrive、Steam 等常见项的改法见本页指引）。</div></div>": "<div class=\"mig-card\"><div class=\"mig-card-t\">💡 Move blocked</div><div class=\"mig-card-s\">For system files or app-managed data, change the location in Windows or the app settings. See the notes above for supported options.</div></div>",
  "目标剩余 ": "Destination free space: ",
  "开始迁移": "Start move",
  "不可迁移": "Move unavailable",
  "复制": "Copy",
  "校验": "Verify",
  "切换": "Switch",
  "<div class=\"mig-locked-row\">…共 ": "<div class=\"mig-locked-row\">… ",
  " 个</div>": " total</div>",
  "重试": "Retry",
  "撤销中…": "Undoing move…",
  "正在检查中…": "Checking…",
  "✓ 已是最新版本": "✓ You are up to date",
  "检查更新失败：": "Update check failed: ",
  "性能优化与问题修复。": "Performance improvements and fixes.",
  "下载中…": "Downloading…",
  "安装中…（完成后自动重启）": "Installing… DiskLens will restart when it finishes.",
  "更新完成，正在重启…": "Update complete. Restarting…",
  "更新失败：": "Update failed: ",
  "检查 DiskLens 新版本": "Check for a new version of DiskLens",
  "上次会话正常退出 · 本机日志留档 ": "Previous session closed normally · Local log ",
  "（含 panic ": " (includes ",
  " 次）": " panics)",
  "正在读取日志…": "Reading diagnostics…",
  "无法读取诊断日志。你仍可提交文字反馈。": "Could not read diagnostics. You can still send written feedback.",
  "请填写反馈内容。": "Enter your feedback.",
  "正在提交…": "Sending…",
  "反馈已提交。编号 ": "Feedback sent. Reference ",
  "联系方式：": "Contact: ",
  "提交太频繁，请稍后再试。": "Too many submissions. Try again later.",
  "未收到提交确认。": "No submission confirmation was received.",
  "已复制反馈内容。": "Feedback copied.",
  "可手动复制下方内容。": "You can copy the text below.",
  "诊断日志不可用（浏览器模式或读取失败）": "Diagnostics are unavailable in this session.",
  "已复制诊断报告": "Diagnostics copied",
  "复制诊断报告失败": "Could not copy diagnostics",
  "打开所在文件夹（并选中）": "Show file in File Explorer",
  "收起": "Collapse",
  "聚合 ": "Combined ",
  " 个极小/未扫完项": " small or unscanned items",
  "<span style=\"color:var(--muted,#5B6472)\"> · 占用 ": "<span style=\"color:var(--muted,#5B6472)\"> · On disk ",
  "<span style=\"color:var(--accent-ink,#1D4FD8)\"> ☁ 云端占位</span>": "<span style=\"color:var(--accent-ink,#1D4FD8)\"> ☁ Cloud placeholder</span>",
  "<span style=\"color:var(--muted,#5B6472)\"> ⛓ 硬链接副本（已在他处计数）</span>": "<span style=\"color:var(--muted,#5B6472)\"> ⛓ Hard link (counted elsewhere)</span>",
  "<span style=\"color:var(--muted,#5B6472)\"> · 文件</span>": "<span style=\"color:var(--muted,#5B6472)\"> · File</span>",
  "<span style=\"color:var(--muted,#5B6472)\"> · 目录 · 单击展开/收起 · 双击进入</span>": "<span style=\"color:var(--muted,#5B6472)\"> · Folder · Click to expand or collapse · Double-click to open</span>",
  "<br><span style=\"color:var(--orange-ink,#C2410C)\">⛔ 无权限：体积只含已读到的部分</span>": "<br><span style=\"color:var(--orange-ink,#C2410C)\">⛔ Restricted: size includes only readable data</span>",
  "<br><span style=\"color:var(--muted,#5B6472)\">右键：": "<br><span style=\"color:var(--muted,#5B6472)\">Right-click: ",
  "打开所在文件夹": "Reveal containing folder",
  "更多操作": "More actions",
  "… 剩余": "… Remaining",
  "项（极小/未扫完）": " small or unscanned items",
  "⟳ 统计中…": "⟳ Counting…",
  "空目录，或全部子项已折叠进“剩余”条": "Empty folder or all items are grouped under Remaining.",
  "已请求调出系统右键菜单": "Windows context menu requested",
  "正在重新扫描此目录…": "Rescanning this folder…",
  "扫描进行中——请先停止再删除": "Stop the scan before removing items.",
  "盘根不可删除": "A drive root cannot be removed.",
  " 移入回收站？": " to the Recycle Bin?",
  "可在系统回收站还原，确认无误前请勿清空回收站。": "You can restore it from the Recycle Bin. Keep it there until you have verified the result.",
  "正在移入回收站…": "Moving to Recycle Bin…",
  "移入回收站失败（文件被占用？）：": "Could not move to the Recycle Bin. The item may be in use: ",
  "已移入回收站：": "Moved to Recycle Bin: ",
  "✓ 已复制": "✓ Copied",
  "复制失败": "Could not copy",
  "分析范围：": "Analysis scope: ",
  "复制指令发给已装 c-relocator skill 的 AI 助手：": "Copy the prompt to an AI assistant with the c-relocator skill installed:",
  "🔌 浏览器模式不可用": "🔌 Unavailable in browser mode",
  "🔌 通道未启动": "🔌 Local channel is unavailable",
  "🔌 已停用": "🔌 Disabled",
  "🔌 已就绪 · 读取已有结果": "🔌 Ready · Use existing results",
  "确定换新令牌？\n旧令牌立即失效，之前发给 AI 助手的接入信息需要重新复制。": "Rotate the token? The old token stops working immediately. Copy the new connection details to reconnect the assistant.",
  "已生成新令牌（已自动写盘，重启后不变）——请重新复制通道接入信息": "New token saved. Copy the updated connection details.",
  "已复制通道接入信息": "Connection details copied",
  "AI 提案待确认：": "Pending AI suggestions: ",
  " —— 点击打开确认面板": " · Click to review",
  "通用": "General",
  "收到新 AI 提案，但当前批次执行中——完成后可从状态栏「待确认」打开": "A new suggestion arrived. Review it after the current batch finishes.",
  "执行选中的迁移": "Run selected moves",
  "执行选中项（": "Run selected (",
  " 迁移": " moves",
  " 清理": " cleanup",
  "⛔ 迁移对话框正在执行——请先等它完成或关闭": "⛔ Wait for the active move to finish or close its dialog.",
  "没有勾选任何可执行项": "Select at least one action.",
  "⛔ 移入回收站失败（文件被占用？）": "⛔ Could not move to the Recycle Bin. A file may be in use.",
  "🗑 已移入回收站（可在回收站还原）": "🗑 Moved to the Recycle Bin. You can restore it from there.",
  "🗑 移入回收站": "🗑 Move to Recycle Bin",
  "移入 Windows 系统回收站（可在回收站还原，勿随手清空回收站）": "Move to the Windows Recycle Bin. You can restore it there. Do not empty the Recycle Bin casually.",
  "勾选后随「执行」一并移入回收站": "Selected items move to the Recycle Bin when you run",
  " 永久删除": " permanent delete",
  "🗑 直接删除": "🗑 Delete permanently",
  "勾选后随「执行」一并永久删除（不可还原）": "Selected items are deleted permanently when you run. This cannot be undone.",
  "永久删除（不经回收站、不可还原，执行前会二次确认）": "Delete permanently. Skips the Recycle Bin and cannot be undone. You will be asked to confirm first.",
  "正在永久删除 · 已用 ": "Deleting permanently · ",
  "✓ 已永久删除（不经回收站，无法还原）": "✓ Deleted permanently. It did not go to the Recycle Bin and cannot be restored.",
  "⛔ 永久删除失败（文件被占用或无权限？）": "⛔ Could not delete permanently. A file may be in use, or you lack permission.",
  "⛔ 路径无效。请选择本地盘符下明确的文件或文件夹路径。": "⛔ Invalid path. Specify a full file or folder path on a local drive.",
  "⛔ 已拒绝永久删除盘根或受保护的系统位置。": "⛔ Cannot permanently delete a drive root or protected system location.",
  "⛔ 路径经过链接，或所选文件夹包含链接或特殊文件系统节点。": "⛔ The path passes through a link, or the selected folder contains a link or another reparse point.",
  "⛔ 删除中途停止，部分内容可能已删除。请检查剩余文件。": "⛔ Deletion stopped partway through. Some contents may have been deleted. Check the remaining files.",
  "⛔ 当前平台不支持安全的永久删除。": "⛔ Safe permanent deletion is unavailable on this platform.",
  "⛔ 无法安全删除。请检查路径是否存在、权限和文件占用情况。": "⛔ Could not safely delete. Check that the path exists, that you have permission, and that files are not in use.",
  "完成：永久删除 ": "Done: permanently deleted ",
  " 项成功": " items",
  " 项失败": " failed",
  "即将永久删除 ": "About to permanently delete ",
  " 项：": " items:",
  "… 以及另外 ": "… and ",
  "⚠ 永久删除不经回收站，删除后无法还原。请确认这些文件不再需要。": "⚠ Permanent delete skips the Recycle Bin. These items cannot be restored. Make sure you no longer need them.",
  "🗑 清空回收站": "🗑 Empty Recycle Bin",
  "清空 Windows 系统回收站（全部盘，不可还原，执行前会二次确认）": "Empty the Windows Recycle Bin (all drives, cannot be undone, you will be asked to confirm first)",
  "即将清空 Windows 系统回收站（全部盘）的全部内容。": "About to empty all contents of the Windows Recycle Bin (all drives).",
  "⚠ 清空后回收站里的所有文件将被永久删除，无法还原。此操作不可撤销。": "⚠ Everything in the Recycle Bin will be permanently deleted and cannot be restored. This action cannot be undone.",
  "正在清空回收站…": "Emptying the Recycle Bin…",
  "清空回收站失败：": "Could not empty the Recycle Bin: ",
  "已清空系统回收站": "Recycle Bin emptied",
  "⛔ 预检失败": "⛔ Preflight check failed",
  "✓ 迁移完成（原位置已建 junction）· 建议先验证相关软件可用，确认后再决定是否撤销": "✓ Move complete. A junction points to the new location. Check your apps before deciding whether to undo.",
  "正在停止（当前项完成后结束）…": "Stopping after the current item…",
  "当前批次执行中，稍后再撤销": "Wait for the current batch to finish before undoing.",
  "⟳ 撤销迁移中…": "⟳ Undoing move…",
  "↩ 撤销完成：数据已回到原位（目标侧已清理）": "↩ Undo complete. Data is back in its original location.",
  "完成：✓ ": "Done: ✓ ",
  " 成功 · ⛔ ": " succeeded · ⛔ ",
  " 失败": " failed",
  " · 已手动停止": " · Stopped by user",
  " 部分失败": " partly failed",
  "\" title=\"移出分析范围\">×</button>": "\" title=\"Remove from analysis scope\">×</button>",
  "<select id=\"ai-scope-add\" title=\"添加分析范围\"><option value=\"\">＋ 添加盘…</option>": "<select id=\"ai-scope-add\" title=\"Add to analysis scope\"><option value=\"\">＋ Add drive…</option>",
  "<div class=\"ai-card\"><div class=\"ai-card-t\">未选定目录</div>": "<div class=\"ai-card\"><div class=\"ai-card-t\">No folder selected</div>",
  "<span class=\"pr-badge migrate\">📦 迁移</span>": "<span class=\"pr-badge migrate\">📦 Move</span>",
  "<span class=\"pr-badge cleanup\">🧹 清理建议</span>": "<span class=\"pr-badge cleanup\">🧹 Cleanup suggestion</span>",
  "<span class=\"pr-badge note\">📝 说明</span>": "<span class=\"pr-badge note\">📝 Notes</span>",
  "\" title=\"勾选后随「执行」一并移入回收站\">": "\" title=\"Select to move to the Recycle Bin when the batch runs\">",
  "\">📂 定位</button>": "\">📂 Locate</button>",
  "\" title=\"移入 Windows 系统回收站（可在回收站还原，勿随手清空回收站）\">🗑 移入回收站</button>": "\" title=\"Move to the Windows Recycle Bin for later restoration\">🗑 Move to Recycle Bin</button>",
  "<div>目标：<span class=\"dest\">": "<div>Destination: <span class=\"dest\">",
  "<div class=\"reason\">理由：": "<div class=\"reason\">Reason: ",
  "<div class=\"pr-empty\">提案没有条目</div>": "<div class=\"pr-empty\">No suggestions to show</div>",
  "将指令发给 AI 后，DiskLens 会扫描所选范围。可在主界面停止。": "After you send the prompt, DiskLens scans the selected locations. You can stop the scan from the main window.",
  "AI 会读取已有记录，并说明数据时间。": "The assistant uses an existing scan and tells you how old it is.",
  "（AI 联动通道可在桌面客户端使用。）": "The AI connection is available in the desktop app.",
  "（正在获取通道端点，稍候…若长时间无响应请重启应用。）": "Connecting to the local AI channel… Restart the app if the connection does not open.",
  "<div class=\"ai-card-s\">深度处理针对单个目录——请先在方块/列表视图里右键一个目录再进此场景。</div></div>": "<div class=\"ai-card-s\">For detailed analysis, right-click a folder in the treemap or list view.</div></div>",
  "<div class=\"ai-card\"><div class=\"ai-card-t\">⛔ 系统目录 / 系统文件</div>": "<div class=\"ai-card\"><div class=\"ai-card-t\">⛔ System folder or file</div>",
  "<div class=\"ai-card-s\">不适合迁移或清理，AI 也不会碰它（c-relocator 有硬性禁止清单）。</div></div>": "<div class=\"ai-card-s\">This system path is protected from moves and cleanup by c-relocator.</div></div>",
  "<div class=\"ai-card\"><div class=\"ai-card-t\">识别为：": "<div class=\"ai-card\"><div class=\"ai-card-t\">Recognized as: ",
  "<div class=\"ai-card-s\">推荐方式：<b>": "<div class=\"ai-card-s\">Suggested method: <b>",
  "<div class=\"ai-card\"><div class=\"ai-card-t\">未识别的目录</div>": "<div class=\"ai-card\"><div class=\"ai-card-t\">Unrecognized folder</div>",
  "<div class=\"ai-card-s\">按通用流程处理：junction 方式迁移对绝大多数程序透明；": "<div class=\"ai-card-s\">A junction can preserve the original path when you move this folder. ",
  "若里面有可再生的缓存/临时文件，也可以让 AI 先分析哪些能安全清理。</div></div>": "You can ask the assistant to identify temporary files and rebuildable caches before deciding what to clean up.</div></div>",
  " 项）": " succeeded)",
  "正在移入回收站 · 已用 ": "Moving to Recycle Bin · ",
  " 秒": " s",
  " · 系统估算": " · System estimate",
  "（结果已回传，AI 可经 /api/proposal 查询）": " · The AI assistant can check the results through /api/proposal.",
  "AI 提案执行完毕（成功 ": "AI proposal complete (",
  "预检中": "Checking destination…",
  "预检未通过": "Preflight check failed",
  "准备迁移": "Preparing move…",
  "✓ 迁移完成 · 建议先验证相关软件可用 <button class=\"pr-undo\" data-i=\"": "✓ Move complete. Check that affected apps still work. <button class=\"pr-undo\" data-i=\"",
  "\" style=\"padding:2px 8px;font-size:11px;margin-left:6px\">↩ 撤销迁移</button>": "\" style=\"padding:2px 8px;font-size:11px;margin-left:6px\">↩ Undo move</button>",
  " 个文件被占用）": " files in use)",
  "⟳ 撤销·": "⟳ Undo · ",
  "官方配置重定向（最干净，软件无感）": "Change the location using the app’s own settings",
  "junction 目录联接（对程序透明）": "Move through a directory junction",
  "可清理缓存（先列清单再删）": "Review caches before cleaning them up",
  "到软件内迁移（不适合直接搬）": "Move data through the application",
  "GRADLE_USER_HOME 环境变量": "GRADLE_USER_HOME environment variable",
  "settings.xml 的 localRepository": "localRepository in settings.xml",
  "CARGO_HOME / RUSTUP_HOME 环境变量": "CARGO_HOME and RUSTUP_HOME environment variables",
  ".condarc 的 envs_dirs/pkgs_dirs": "envs_dirs and pkgs_dirs in .condarc",
  "PIP_CACHE_DIR 环境变量": "PIP_CACHE_DIR environment variable",
  "GOPATH / GOMODCACHE 环境变量": "GOPATH and GOMODCACHE environment variables",
  "HF_HOME 环境变量": "HF_HOME environment variable",
  "idea.properties 可改 system/config 位置": "Set the system and config locations in idea.properties",
  "无官方重定向，junction 兜底": "A junction can preserve the existing path",
  "npm/yarn 项目": "npm/Yarn project",
  "直接迁移（构建工具对 junction 透明）": "Move the folder using a junction",
  "通用缓存": "General cache",
  "多为可再生产物，可迁移或清理": "Review which files can be regenerated before moving or cleaning them",
  "Electron 更新缓存": "Electron update cache",
  "多为旧版本安装包，可安全清理": "Often contains older installers. Review the files before removing them.",
  "Settings → Resources 官方迁移（勿 junction）": "Move the disk image in Docker Desktop Settings → Resources",
  "wsl --export / --import（勿直接搬）": "Use WSL’s export and import workflow",
  "OneDrive 设置内更改位置": "Change the location in OneDrive settings",
  "Steam → 存储 → 库文件夹移动": "Move the library through Steam → Settings → Storage",
  "<span title=\"可对当前目录开始扫描，展开更多明细\">部分明细已聚合</span>": "<span title=\"Scan this folder directly to see more detail\">Some entries are grouped</span>",
  "<span style=\"color:var(--amber)\" title=\"扫描器看不到的部分：System Volume Information（还原点）等受保护目录、NTFS 元数据（$MFT/USN 日志）、无权限目录\">未计入 ": "<span style=\"color:var(--amber)\" title=\"Protected folders, NTFS metadata, and folders the scanner cannot read\">Unaccounted: ",
  "<span style=\"color:var(--amber)\" title=\"扫描占用高于卷已用：压缩/稀疏文件按逻辑大小估算偏高\">口径高估 ": "<span style=\"color:var(--amber)\" title=\"Compressed and sparse files can make the estimated disk usage higher than the drive reports\">Estimated excess: ",
  "<span id=\"denied-link\" style=\"color:var(--amber);cursor:pointer;text-decoration:underline dotted\" title=\"这些目录无权限读取，体积只含已读到的部分——点击查看清单\">⛔ ": "<span id=\"denied-link\" style=\"color:var(--amber);cursor:pointer;text-decoration:underline dotted\" title=\"These folders could not be read. Sizes include readable data only. Click to view the list.\">⛔ ",
  " 个目录无权限</span>": " inaccessible folders</span>",
  "<span style=\"color:var(--green)\">⏱ 实时监视中": "<span style=\"color:var(--green)\">⏱ Watching for changes",
  "磁盘占用：簇对齐后的实际占用；云占位文件为 0，硬链接副本不重复计": "On-disk size: actual space after cluster alignment. Cloud placeholders count 0, and hard-link copies are not counted twice.",
  "⚠ 上次会话异常退出（panic ": "⚠ The previous session ended unexpectedly (panic ",
  " 次）——可带日志反馈帮助定位": " times). Send logs to help locate the problem.",
  "DiskLens AI 联动通道\n端点: ": "DiskLens AI channel\nEndpoint: ",
  "\n令牌: ": "\nToken: ",
  "\n示例: curl -s -H \"X-DiskLens-Token: ": "\nExample: curl -s -H \"X-DiskLens-Token: ",
  "（响应几 KB，直接读 stdout）": " (the response is a few KB; read stdout directly)",
  "（": " (",
  "项）": " items)",
  "、": ", ",
  "第 ": "Item ",
  " 项：清理 ": ": cleaning up ",
  " 项：预检 ": ": checking ",
  "回移": "Moving back",
  "恢复目录": "Restoring folder",
  "取消": "Cancel"
});
var diskLensLanguage;
var diskLensLanguages = {
  "zh-CN": {
    "label": "界面语言",
    "slug": ""
  },
  "zh-TW": {
    "label": "介面語言",
    "slug": "zh-tw"
  },
  "en": {
    "label": "Interface language",
    "slug": "en"
  },
  "es": {
    "label": "Idioma de la interfaz",
    "slug": "es"
  },
  "pt-BR": {
    "label": "Idioma da interface",
    "slug": "pt-br"
  },
  "fr": {
    "label": "Langue de l’interface",
    "slug": "fr"
  },
  "de": {
    "label": "Sprache der Benutzeroberfläche",
    "slug": "de"
  },
  "ja": {
    "label": "表示言語",
    "slug": "ja"
  },
  "ko": {
    "label": "인터페이스 언어",
    "slug": "ko"
  }
};

function dlTextAt(language, message) {
  if (language === 'zh-CN') return message;
  if (message === '界面语言') return diskLensLanguages[language].label;
  var localeMessages = diskLensAdditionalLanguages[language];
  if (localeMessages && Object.hasOwn(localeMessages, message)) return localeMessages[message];
  return Object.hasOwn(diskLensEnglish, message) ? diskLensEnglish[message] : message;
}

function dlText(message) {
  return dlTextAt(diskLensLanguage, message);
}

function dlBrowserLocale(preferred) {
  for (var language of preferred) {
    var tag = language.toLowerCase();
    if (/^zh-(?:[^-]+-)*(?:hant|tw|hk|mo)(?:-|$)/.test(tag)) return 'zh-TW';
    var base = tag.split('-')[0];
    if (base === 'zh') return 'zh-CN';
    var supported = Object.keys(diskLensLanguages).find(function (locale) {
      return locale.toLowerCase().split('-')[0] === base;
    });
    if (supported) return supported;
  }
  return 'en';
}

function dlNativeText(message) {
  if (diskLensLanguage === 'zh-CN' || !message) return message;
  var translated = dlText(message);
  if (translated !== message) return translated;
  var completed = message.match(/^扫描完成，用时 (\d+(?:\.\d+)?)s，增量复用 (\d+) 个目录( · 部分明细已聚合，优先保留大目录)?$/);
  if (completed) {
    return dlText('扫描完成') + dlText('，用时 ') + completed[1] + dlText('s，增量复用 ')
      + completed[2] + dlText(' 个目录') + dlText(completed[3] || '');
  }
  if (message === '目录刷新完成 · 部分明细已聚合') {
    return dlText('目录刷新完成') + dlText(' · 部分明细已聚合');
  }
  // Tauri sends diagnostic text. Keep the original details when no stable English wording is available.
  var unreadable = message.match(/^(\d+) 个子项无法读取（权限限制），迁移会在这些项上失败$/);
  if (unreadable) return unreadable[1] + ' items are unreadable. The move will fail for those items.';
  var noSpace = message.match(/^目标空间不足：需要 (.+)，目标仅剩 (.+)$/);
  if (noSpace) return 'Not enough free space. Required: ' + noSpace[1] + '. Available: ' + noSpace[2] + '.';
  var nativePrefixes = {
    '扫描完成': 'Scan complete',
    '目录刷新完成': 'Folder refresh complete',
    '无法读取源路径：': 'Could not read the source path: ',
    '目标文件夹不存在：': 'Destination folder does not exist: ',
    '目标位置已存在：': 'Destination already exists: ',
    '目标不能位于源目录内部': 'The destination cannot be inside the source folder.',
    '无法访问目录 ': 'Cannot access folder ',
    '无法访问 ': 'Cannot access ',
    '请选择普通目录，不能使用链接：': 'Choose a regular folder instead of this link: ',
    '路径经过链接，请选择实际目录：': 'This path passes through a link. Choose the actual folder: ',
    '请使用实际目录路径：': 'Choose the actual folder path: ',
    '撤销目标与原 junction 指向的位置不匹配：': 'The undo destination does not match the original junction target: ',
    'junction 目标失效、循环或无法访问：': 'The junction target is missing, cyclic, or inaccessible: ',
    'junction 形成目录循环：': 'The junction creates a directory cycle: ',
    'junction 经外部别名指回迁移目录，请先改用实际路径：': 'The junction points back into the source through an alias. Use the actual folder path: ',
    'junction 目标不是本地盘符目录：': 'The junction target is not a local drive folder: ',
    '不支持的链接类型': 'Unsupported reparse tag ',
    '迁移期间路径已变化：': 'Path changed during migration: ',
    '操作完成，请检查残留目录：': 'Operation complete. Check the remaining folder: ',
    '迁移完成': 'Move complete',
    '撤销完成': 'Undo complete',
    '复制失败：': 'Copy failed: ',
  };
  var prefix = Object.keys(nativePrefixes).find(function (key) { return message.startsWith(key); });
  if (!prefix) return message;
  var localizedPrefix = dlText(prefix);
  return (localizedPrefix === prefix ? nativePrefixes[prefix] : localizedPrefix) + message.slice(prefix.length);
}

(function initLanguage() {
  var key = 'disklens.locale';
  var select = document.getElementById('app-language');
  var saved;
  try { saved = localStorage.getItem(key); } catch (_) {}
  var initial = Object.hasOwn(diskLensLanguages, saved)
    ? saved
    : dlBrowserLocale(navigator.languages || [navigator.language]);

  // Capture the static labels once, before scans and dialogs create their own content.
  var labels = [];
  function addLabel(read, write, source) {
    var message = source.trim().replace(/\s+/g, ' ');
    if (!Object.hasOwn(diskLensEnglish, message)) return;
    var localize = function (language) {
      return source.replace(source.trim(), function () { return dlTextAt(language, message); });
    };
    labels.push({ read: read, write: write, localize: localize, previous: source });
  }
  var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (var current = walker.nextNode(); current; current = walker.nextNode()) {
    if (current.parentElement.closest('script, style, #app-language option, #app-theme option')) continue;
    (function (node) {
      addLabel(function () { return node.data; }, function (v) { node.data = v; }, node.data);
    })(current);
  }
  document.querySelectorAll('[title], [placeholder], [aria-label]').forEach(function (element) {
    ['title', 'placeholder', 'aria-label'].forEach(function (name) {
      if (!element.hasAttribute(name)) return;
      addLabel(function () { return element.getAttribute(name); }, function (v) {
        element.setAttribute(name, v);
      }, element.getAttribute(name));
    });
  });

  function apply(language) {
    diskLensLanguage = language;
    document.documentElement.lang = language;
    document.title = dlText('DiskLens 盘析 — 看清每一寸磁盘');
    select.value = language;
    select.setAttribute('aria-label', dlText('界面语言'));
    select.title = dlText('界面语言');
    labels.forEach(function (label) {
      if (label.read() !== label.previous) return;
      label.previous = label.localize(language);
      label.write(label.previous);
    });
  }
  apply(initial);
  select.addEventListener('change', function () {
    var previous = diskLensLanguage;
    apply(select.value);
    try { localStorage.setItem(key, select.value); } catch (_) {}
    document.dispatchEvent(new CustomEvent('disklens-language-change', { detail: previous }));
  });
})();

/* 外观主题：默认浅色（产品页同款纸感），html[data-theme="dark"] 切夜间。
   首帧前的应用由 index.html 里的内联脚本完成，这里负责设置页的读写与联动。 */
(function initTheme() {
  var key = 'disklens.theme';
  var select = document.getElementById('app-theme');
  if (!select) return;
  var saved;
  try { saved = localStorage.getItem(key); } catch (_) {}
  var initial = saved === 'dark' || saved === 'light' ? saved : 'light';

  function apply(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    select.value = theme;
  }
  function optionLabels() {
    for (var i = 0; i < select.options.length; i++) {
      var option = select.options[i];
      option.textContent = dlText(option.value === 'dark' ? '深色' : '浅色');
    }
  }
  apply(initial);
  optionLabels();
  select.addEventListener('change', function () {
    apply(select.value);
    try { localStorage.setItem(key, select.value); } catch (_) {}
  });
  document.addEventListener('disklens-language-change', optionLabels);
})();
