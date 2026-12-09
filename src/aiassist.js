// DiskLens × c-relocator 联动 —— AI 辅助迁移/清理。
// 识别目录属于哪个工具，给出推荐动作（官方配置重定向 / junction / 清理），
// 并生成可直接发给 AI 助手（已安装 c-relocator skill）的现成指令。
// skill 安装：npx skills add AriesYB/c-relocator  |  https://github.com/AriesYB/c-relocator

var AI_GITHUB = 'https://github.com/AriesYB/c-relocator';

// 知识库：与 c-relocator 的 rules.json 对齐（npm/pip/conda/Gradle/Maven/cargo/Go/
// HuggingFace/JetBrains/VS Code/微信 QQ/WPS/CUDA/~/.cache 等）
var AI_KB = [
  { re:/\.gradle(\\|$)/i,        tool:'Gradle',          via:'GRADLE_USER_HOME 环境变量',            act:'redirect' },
  { re:/\.m2(\\|$)|repository/i, tool:'Maven',           via:'settings.xml 的 localRepository',      act:'redirect' },
  { re:/\.cargo|\.rustup/i,      tool:'cargo / rustup',  via:'CARGO_HOME / RUSTUP_HOME 环境变量',    act:'redirect' },
  { re:/conda|anaconda|miniconda/i, tool:'Conda',        via:'.condarc 的 envs_dirs/pkgs_dirs',      act:'redirect' },
  { re:/pip(\\|$)|pip\\cache/i,  tool:'pip',             via:'PIP_CACHE_DIR 环境变量',               act:'redirect' },
  { re:/npm-cache|\.npm/i,       tool:'npm',             via:'npm config set cache',                 act:'redirect' },
  { re:/go(\\|\/)(pkg|mod)/i,    tool:'Go',              via:'GOPATH / GOMODCACHE 环境变量',         act:'redirect' },
  { re:/huggingface/i,           tool:'HuggingFace',     via:'HF_HOME 环境变量',                     act:'redirect' },
  { re:/JetBrains/i,             tool:'JetBrains IDE',   via:'idea.properties 可改 system/config 位置', act:'redirect' },
  { re:/CUDA(\\|$)/i,            tool:'CUDA Toolkit',    via:'无官方重定向，junction 兜底',          act:'junction' },
  { re:/node_modules/i,          tool:'npm/yarn 项目',   via:'直接迁移（构建工具对 junction 透明）', act:'junction' },
  { re:/\.cache(\\|$)/i,         tool:'通用缓存',        via:'多为可再生产物，可迁移或清理',         act:'clean' },
  { re:/Electron|SquirrelTemp/i, tool:'Electron 更新缓存', via:'多为旧版本安装包，可安全清理',       act:'clean' },
  { re:/Docker.*\.vhdx|ext4\.vhdx/i, tool:'Docker Desktop', via:'Settings → Resources 官方迁移（勿 junction）', act:'tool' },
  { re:/lxss|wsl(\\|$)/i,        tool:'WSL',             via:'wsl --export / --import（勿直接搬）',  act:'tool' },
  { re:/OneDrive/i,              tool:'OneDrive',        via:'OneDrive 设置内更改位置',              act:'tool' },
  { re:/steamapps|Steam/i,       tool:'Steam',           via:'Steam → 存储 → 库文件夹移动',          act:'tool' }
];

function aiMatchKB(path) {
  for (var i = 0; i < AI_KB.length; i++) {
    if (AI_KB[i].re.test(path)) return AI_KB[i];
  }
  return null;
}

var ACT_LABEL = { redirect:'官方配置重定向（最干净，软件无感）',
                  junction:'junction 目录联接（对程序透明）',
                  clean:'可清理缓存（先列清单再删）',
                  tool:'到软件内迁移（不适合直接搬）' };

/* ===== AI 面板：扫描分析 / 单目录深度处理 ===== */
var aiMode = 'scan';   // 当前场景
var aiPath = null;     // 右键选中的目录
var aiScope = null;    // 手动选定的盘符范围
var aiDataChoice = 'fresh';

function aiScanRoots(){
  return aiScope || (aiPath ? [aiPath] : curPath===THISPC ? ROOTS.slice() : [curPath]);
}

function openAiAssist(path, mode) {
  var el = function(id){ return document.getElementById(id); };
  window.__migHandler = null;
  aiPath = path || null;
  aiScope = null;   // 每次打开重置为跟随当前扫描范围
  aiDataChoice = 'fresh';
  el('ai-mask').style.display = 'flex';
  setAiMode(mode || 'scan');
}

function setAiMode(m) {
  aiMode = (m === 'skill') ? 'skill' : 'scan';
  var modes = document.querySelectorAll('#ai-modes .ai-mode');
  for (var i = 0; i < modes.length; i++)
    modes[i].classList.toggle('active', modes[i].dataset.mode === aiMode);
  // 场景专属区块显隐：通道只在 scan 场景出现；skill 专属按钮/安装提示只在 skill 场景
  document.getElementById('ai-channel').style.display = (aiMode === 'scan') ? '' : 'none';
  document.getElementById('ai-scan-settings').hidden = aiMode !== 'scan';
  document.getElementById('ai-github').style.display = (aiMode === 'skill') ? '' : 'none';
  document.getElementById('ai-migrate').style.display = (aiMode === 'skill' && aiPath) ? '' : 'none';
  var inst = document.querySelector('.ai-install');
  if (inst) inst.style.display = (aiMode === 'skill') ? '' : 'none';
  if (aiMode === 'scan') refreshAiChannel();   // 通道区块随场景出现并刷新状态
  renderAiPanel();
}

function syncAiScanControls(){
  document.querySelectorAll('[data-ai-data]').forEach(function(button){
    button.setAttribute('aria-pressed', button.dataset.aiData===aiDataChoice);
  });
  if(aiMode==='scan'){
    aiChEl('ai-prompt-label').textContent = aiDataChoice==='fresh'
      ? dlText('将指令发给 AI 后，DiskLens 会扫描所选范围。可在主界面停止。')
      : dlText('AI 会读取已有记录，并说明数据时间。');
  }
}

function renderAiPanel() {
  var el = function(id){ return document.getElementById(id); };
  var kbHit = null, isSystem = false, node = null, sizeTxt = '';
  if (aiPath) {
    node = store.get(aiPath.toLowerCase());
    sizeTxt = node && node.s > 0 ? ' · ' + fmt(node.s) : '';
    kbHit = aiMatchKB(aiPath);
    if (!kbHit && typeof migGuidanceMap !== 'undefined') {
      for (var gi = 0; gi < migGuidanceMap.length; gi++) {
        if (migGuidanceMap[gi].re.test(aiPath)) { kbHit = { tool: migGuidanceMap[gi].t, act: 'tool', via: migGuidanceMap[gi].s }; break; }
      }
    }
    isSystem = /\\windows(\\|$)/i.test(aiPath) || /WindowsApps/i.test(aiPath) ||
               /pagefile|hiberfil|swapfile/i.test(aiPath);
  }

  // 顶部对象行
  if (aiPath) {
    el('ai-src').textContent = aiPath + sizeTxt;
  } else {
    // 盘根范围可增减盘符，目录范围跟随当前路径。
    var scopeRoots = aiScanRoots();
    var drives = (typeof drivesCache !== 'undefined' && drivesCache) ? drivesCache : [];
    var chips = '';
    for (var ci = 0; ci < scopeRoots.length; ci++) {
      var rp = scopeRoots[ci];
      var lab = rp;
      for (var di = 0; di < drives.length; di++) {
        if (String(drives[di].mount).toLowerCase() === String(rp).toLowerCase()) {
          lab = drives[di].mount + (drives[di].label ? ' ' + drives[di].label : '');
          break;
        }
      }
      chips += '<span class="ai-scope-chip">' + esc(lab) +
        (scopeRoots.length > 1 ? '<button class="ai-scope-x" data-p="' + escAttr(rp) + dlText('" title="移出分析范围">×</button>') : '') +
        '</span>';
    }
    var rest = '';
    for (var ri = 0; ri < drives.length; ri++) {
      var dm = drives[ri].mount, hit = false;
      for (var rj = 0; rj < scopeRoots.length; rj++) {
        if (String(scopeRoots[rj]).toLowerCase() === String(dm).toLowerCase()) { hit = true; break; }
      }
      if (!hit) rest += '<option value="' + escAttr(dm) + '">' + esc(dm + (drives[ri].label ? ' ' + drives[ri].label : '')) + '</option>';
    }
    var adder = rest && scopeRoots.every(function(path){ return /^[a-z]:\\$/i.test(path); })
      ? dlText('<select id="ai-scope-add" title="添加分析范围"><option value="">＋ 添加盘…</option>') + rest + '</select>'
      : '';
    el('ai-src').innerHTML = dlText('分析范围：') + chips + adder;
    var xBtns = el('ai-src').querySelectorAll('button.ai-scope-x');
    for (var xb = 0; xb < xBtns.length; xb++) {
      xBtns[xb].addEventListener('click', function(){
        var p = this.dataset.p, next = [];
        var cur0 = aiScanRoots();
        for (var k = 0; k < cur0.length; k++) {
          if (String(cur0[k]).toLowerCase() !== String(p).toLowerCase()) next.push(cur0[k]);
        }
        if (next.length) { aiScope = next; renderAiPanel(); }   // 至少保留一个盘
      });
    }
    var addEl = document.getElementById('ai-scope-add');
    if (addEl) {
      addEl.addEventListener('change', function(){
        if (!this.value) return;
        var cur1 = aiScanRoots().slice();
        cur1.push(this.value);
        aiScope = cur1;
        renderAiPanel();
      });
    }
  }

  var prompt = '';
  if (aiMode === 'scan') {
    el('ai-body').innerHTML = '';   // 说明都在指令里，面板只留复制动作
    var chOk = aiChInfo && aiChInfo.enabled && aiChInfo.port;
    if (!IN_TAURI) {
      prompt = dlText('（AI 联动通道可在桌面客户端使用。）');
    } else if (!chOk) {
      prompt = dlText('（正在获取通道端点，稍候…若长时间无响应请重启应用。）');
    } else {
      var base = 'http://127.0.0.1:' + aiChInfo.port;
      var hd = '-H "X-DiskLens-Token: ' + aiChInfo.token + '"';
      var scanRoots = aiScanRoots();
      var policy = aiDataChoice==='reuse' ? 'reuse' : 'auto';
      var paths = scanRoots.map(function(path){ return 'path='+encodeURIComponent(path).replace(/'/g,'%27'); });
      var read = 'curl -sS --max-time 5 ' + hd + ' "' + base;
      var statusCommand = read + '/api/status?' + paths.join('&') + '&policy=' + policy + '"';
      var treeCommands = paths.map(function(path){
        return read + '/api/tree?' + path + '&depth=4&min=100MB&flat=1"';
      }).join('\n    ');
      var snapshotCommands = paths.map(function(path){
        return read + '/api/scan?' + path + '&depth=3"';
      }).join('\n    ');
      var scopeNote = scanRoots.length > 1
        ? '本次分析范围为 ' + scanRoots.join('、')
        : '本次分析和提案范围仅限「' + scanRoots[0] + '」及其子目录';
      var fresh = aiDataChoice === 'fresh';
      var prepare;
      if(fresh){
        var scanRequest = {roots:scanRoots, policy:'refresh'};
        if(needsDetailedScan(scanRoots)) scanRequest.full = true;
        var request = JSON.stringify(scanRequest).replace(/'/g,'\\u0027');
        var start = 'curl -sS --max-time 8 -X POST ' + hd +
          ' -H "Content-Type: application/json" --data-binary ' + "'" + request + "'" + ' ' + base + '/api/scan';
        prepare = '第 0 步·按所选范围启动一次后台扫描。DiskLens 会按列表顺序逐盘扫描，盘内并行。执行下方命令。\n    ' + start + '\n' +
          '  · 仅在返回 started=true 时记录 scanId。若请求失败、超时或已有扫描在运行，请说明情况并结束，勿重发 POST。\n' +
          '  · 每 5 秒分次执行下方 GET。运行时使用 progress 的已访问文件、目录、已统计字节和完成扫描根数来报告进展。' +
          '只要这些指标还在推进就继续等待。若连续 120 秒无推进，告知我当前 scanId 和进度，并保留本次任务供后续查询。\n    ' + statusCommand + '\n' +
          '  · 仅在 scanId 与本次一致且 scanState=completed、ready=true 时取数。若 source=snapshot，另需 snapshotScanId 等于本次 scanId；扫描完成后最多再等 30 秒发布快照。' +
          '若已停止或 scanId 改变，说明情况并结束。勿读取以前的快照或重新发起扫描。\n';
      } else {
        prepare = '第 0 步·只读检查一次。请执行下方 GET 命令。\n    ' + statusCommand + '\n' +
          '  · 若 ready=false、scanning=true 或请求失败，告诉我现有数据不可用或扫描正在进行，然后结束。不要自动重试或轮询。\n' +
          '  · 若 ready=true，说明结果已有 scanAgeSeconds 秒，根据 source 读取对应的数据。\n';
      }
      prompt = '请作为磁盘清理顾问，通过 DiskLens 分析数据。禁止用其他工具自行遍历磁盘。\n' +
        scopeNote + '。\n' + prepare +
        '第 1 步·读取已有数据。\n' +
        '  · 若状态返回 detailsLimited=true，目录总量包含已聚合内容，明细只保留部分目录。分析时请说明这一点。\n' +
        '  · 若 source=detail，执行以下大小清单查询。\n    ' + treeCommands + '\n' +
        '  · 若 source=snapshot，执行以下快照查询。快照可能只包含部分子项，请说明这一限制，并依据列出的条目分析。\n    ' + snapshotCommands + '\n' +
        '  · 下钻只允许本次范围内的目录。读数失败时请结束并告知我。\n' +
        '第 2 步·分析并回传提案：curl -s -X POST ' + hd + ' -d "@proposal.json" ' + base + '/api/proposal\n' +
        '  body: {"summary":"一句话结论","items":[\n' +
        '    {"action":"migrate","src":"绝对路径","reason":"为什么值得 junction 迁移"},\n' +
        '    {"action":"cleanup","src":"…","reason":"可再生缓存/临时文件，说明为什么安全"},\n' +
        '    {"action":"note","src":"…","reason":"需改软件配置才能迁的，给出具体改法"}]}\n' +
        '  提案按范围（盘符）并存：范围含多个盘时，可逐盘分析、每盘各回传一份提案（哪些盘以第 0 步确认的本次范围为准），用户会逐个确认——不要等所有盘都分析完才回传，也不要分析范围之外的盘；\n' +
        '第 3 步·执行约定：我会在 DiskLens 弹出的确认面板里勾选，migrate 项由 DiskLens 事务引擎执行' +
        '（复制→校验→junction，失败源目录原样保留）——你不要直接操作我的文件系统。\n' +
        '· 官方配置重定向类（GRADLE_USER_HOME、PIP_CACHE_DIR、Docker/WSL 数据盘等）一律放 note 项写清改法，不要提议 migrate。';
      if (aiPath) {
        prompt += '\n\n本次重点关注：「' + aiPath + '」' +
          (kbHit ? '（识别为 ' + kbHit.tool + dlText('）') : '') +
          (node && node.s > 0 ? '，约 ' + fmt(node.s) : '') + '。';
      }
      prompt += '\n执行结果：curl -s ' + hd + ' ' + base + '/api/proposal?id=<POST 返回的 id> 轮询（多盘提案并存，必带 id）。';
    }
  } else {
    // skill 场景：单目录深度处理（AI 自己动手：重定向 / 配置 / 清理台账）
    el('ai-prompt-label').textContent = dlText('复制指令发给已装 c-relocator skill 的 AI 助手：');
    if (!aiPath) {
      el('ai-body').innerHTML = dlText('<div class="ai-card"><div class="ai-card-t">未选定目录</div>') +
        dlText('<div class="ai-card-s">深度处理针对单个目录——请先在方块/列表视图里右键一个目录再进此场景。</div></div>');
      el('ai-prompt').textContent = '';
      el('ai-prompt-wrap').style.display = 'none';
      return;
    }
    var html = '';
    if (isSystem) {
      html += dlText('<div class="ai-card"><div class="ai-card-t">⛔ 系统目录 / 系统文件</div>') +
        dlText('<div class="ai-card-s">不适合迁移或清理，AI 也不会碰它（c-relocator 有硬性禁止清单）。</div></div>');
    } else if (kbHit) {
      html += dlText('<div class="ai-card"><div class="ai-card-t">识别为：') + esc(dlText(kbHit.tool)) + '</div>' +
        dlText('<div class="ai-card-s">推荐方式：<b>') + dlText(ACT_LABEL[kbHit.act]||'') + '</b>' +
        (kbHit.via ? '——' + esc(dlText(kbHit.via)) : '') + '</div></div>';
    } else {
      html += dlText('<div class="ai-card"><div class="ai-card-t">未识别的目录</div>') +
        dlText('<div class="ai-card-s">按通用流程处理：junction 方式迁移对绝大多数程序透明；') +
        dlText('若里面有可再生的缓存/临时文件，也可以让 AI 先分析哪些能安全清理。</div></div>');
    }
    el('ai-body').innerHTML = html;
    if (isSystem) {
      prompt = '请检查「' + aiPath + '」是否有可安全清理的缓存或临时内容，'
        + '列出清单征求我确认后再操作；系统核心文件一律不动。';
    } else if (kbHit && kbHit.act === 'clean') {
      prompt = '请使用 c-relocator skill 分析「' + aiPath + '」：'
        + '先 audit 确认哪些是可再生缓存，列出可安全清理清单征求我确认；'
        + '其余部分如体积可观可迁移到剩余空间最大的 NTFS 盘并保留 undo 台账。';
    } else if (kbHit && kbHit.act === 'tool') {
      prompt = '「' + aiPath + '」属于 ' + kbHit.tool + ' 的数据，官方迁移方式：' + kbHit.via +
        '。请协助我完成迁移（不要直接搬目录）。';
    } else {
      var via = kbHit ? ('该目录属于 ' + kbHit.tool + '，优先走官方重定向（' + kbHit.via + dlText('）'))
                  : '优先检查所属软件是否支持官方改路径/重定向';
      prompt = '请使用 c-relocator skill 迁移「' + aiPath + '」到剩余空间最大的 NTFS 盘：'
        + via + '；无法重定向的部分用 NTFS junction 兜底；'
        + '迁移前预占位，完成后 audit 验证，保留 manifest 台账与 undo 能力。';
    }
  }
  el('ai-prompt').textContent = prompt;
  syncAiScanControls();
  el('ai-prompt-wrap').style.display = (aiMode === 'skill' && isSystem) ? 'none' : '';
}

function closeAiAssist() {
  document.getElementById('ai-mask').style.display = 'none';
}

function openExternal(url) {
  try {
    if (IN_TAURI && window.__TAURI__.opener && window.__TAURI__.opener.openUrl) {
      window.__TAURI__.opener.openUrl(url);
      return;
    }
  } catch (e) {}
  window.open(url, '_blank');
}

(function initAiAssistUI() {
  document.getElementById('mi-ai').addEventListener('click', function () {
    var p = menuPath;
    hideCtx();
    openAiAssist(p, 'scan');
  });
  // 顶栏入口以当前展示路径为分析范围。
  document.getElementById('ai-bar-btn').addEventListener('click', function () {
    openAiAssist(null, 'scan');
  });
  document.querySelectorAll('[data-ai-data]').forEach(function(button){
    button.addEventListener('click', function(){
      aiDataChoice = this.dataset.aiData;
      renderAiPanel();
    });
  });
  // 场景卡片切换
  var modes = document.querySelectorAll('#ai-modes .ai-mode');
  for (var i = 0; i < modes.length; i++) {
    modes[i].addEventListener('click', function () { setAiMode(this.dataset.mode); });
  }
  document.getElementById('ai-close').addEventListener('click', closeAiAssist);
  document.getElementById('ai-mask').addEventListener('mousedown', function (ev) {
    if (ev.target === this) closeAiAssist();
  });
  document.getElementById('ai-copy').addEventListener('click', function () {
    var b = this;
    copyPath(document.getElementById('ai-prompt').textContent, b);
  });
  document.getElementById('ai-github').addEventListener('click', function () {
    openExternal(AI_GITHUB);
  });
  document.getElementById('ai-migrate').addEventListener('click', function () {
    closeAiAssist();
    if (aiPath) openMigrate(aiPath);
  });
})();

/* ===== AI 联动通道（本地 HTTP）：端点展示 / 启用开关 ===== */
var aiChInfo = null;   // {port, token, enabled}

function aiChEl(id){ return document.getElementById(id); }

function refreshAiChannel(){
  var st = aiChEl('ai-ch-status'), url = aiChEl('ai-ch-url'), tok = aiChEl('ai-ch-token');
  var tgl = aiChEl('ai-ch-enabled');
  if(!IN_TAURI){
    url.textContent='—'; tok.textContent='—'; tgl.checked=false; tgl.disabled=true;
    st.textContent=dlText('🔌 浏览器模式不可用'); st.className='ai-ch-status off';
    return;
  }
  feed.aiChannelInfo(function(info){
    if(!info || !info.port){
      url.textContent='—'; tok.textContent='—';
      st.textContent=dlText('🔌 通道未启动'); st.className='ai-ch-status err';
      return;
    }
    aiChInfo = info;
    url.textContent='http://127.0.0.1:'+info.port;
    tok.textContent=info.token;
    tgl.checked=!!info.enabled; tgl.disabled=false;
    if(!info.enabled){ st.textContent=dlText('🔌 已停用'); st.className='ai-ch-status off'; }
    else { st.textContent=dlText('🔌 已就绪 · 读取已有结果'); st.className='ai-ch-status ok'; }
    // 通道端点就绪后刷新提示词。
    if (aiMode === 'scan' && document.getElementById('ai-mask').style.display !== 'none') renderAiPanel();
  });
}

(function initAiChannel(){
  aiChEl('ai-ch-enabled').addEventListener('change', function(){
    var on = this.checked;
    if (IN_TAURI && feed.aiChannelSetEnabled) feed.aiChannelSetEnabled(on);
    var st = aiChEl('ai-ch-status');
    if(aiChInfo){ aiChInfo.enabled = on; }
    if(!on){ st.textContent=dlText('🔌 已停用'); st.className='ai-ch-status off'; }
    else { st.textContent=dlText('🔌 已就绪 · 读取已有结果'); st.className='ai-ch-status ok'; }
  });
  // 轮换令牌：旧令牌立即失效，已发给 AI 的接入信息要重新复制
  aiChEl('ai-ch-rotate').addEventListener('click', function(){
    if(!IN_TAURI || !feed.aiChannelRotateToken) return;
    if(!window.confirm(dlText('确定换新令牌？\n旧令牌立即失效，之前发给 AI 助手的接入信息需要重新复制。'))){
      return;
    }
    feed.aiChannelRotateToken(function(){
      refreshAiChannel();
      setStatus(dlText('已生成新令牌（已自动写盘，重启后不变）——请重新复制通道接入信息'), 'done');
    });
  });
  aiChEl('ai-ch-copy').addEventListener('click', function(){
    if(!aiChInfo || !aiChInfo.port) return;
    var b='http://127.0.0.1:'+aiChInfo.port;
    var txt=dlText('DiskLens AI 联动通道\n端点: ')+b+dlText('\n令牌: ')+aiChInfo.token+
      dlText('\n示例: curl -s -H "X-DiskLens-Token: ')+aiChInfo.token+'" "'+b+'/api/tree?depth=3"'+dlText('（响应几 KB，直接读 stdout）');
    copyPath(txt,null);
    setStatus(dlText('已复制通道接入信息'),'done');
  });
})();

/* ===== AI 提案面板：确认 + 串行执行迁移队列 ===== */
var propData = null;       // 当前展示的提案 {id, summary, items, scope, ...}
var propQueue = [];        // 待确认提案队列：按盘符范围并存（先扫 C 再切 D，两边可同时等确认）
var propRunning = false;   // 执行中（禁止关闭/忽略/再次执行）
var propAborted = false;   // 用户点停：结束当前项后不再继续
var propMigrationTargets = new WeakMap();
var propCompletedMigrations = new WeakMap();
var propBatchDrive = '';   // 提案内批量改选的目标盘符（如 'E'）：只改盘符，不改子路径；行级改选仍优先
var migrationDefaultKey = 'disklens.migration.defaultRoot';
var migrationDriveKey = 'disklens.migration.builtInDrive';
var builtInFallbackDrive = 'D';
var builtInMigrationDrive = builtInFallbackDrive;
var builtInMigrationVolumeStatus = '';
var migrationVolumeCache = [];
var readingMigrationVolume = false;
var propPickingTarget = false;
var propPreparing = false;
var propRunTotal = 0;           // 批量执行总项数（顶部常驻进度用）
var propRunIndex = 0;           // 当前正在处理的是第几项（0 基）
var propRunStage = '';          // 当前项所处阶段名（复制/校验/切换 junction/…）
var propRunStart = 0;           // 当前项开始时间戳，用于「已用 N 秒」
var propRunTimer = null;        // 顶部进度 1s 心跳
var propWatchdog = null;        // 单项迁移静默兜底：后端长时间不发事件也不报错时强制失败续跑
var propWatchdogFor = -1;       // 兜底归属的条目下标，防止串项误伤

function builtInMigrationRoot(){
  return builtInMigrationDrive + ':\\';
}

(function initBuiltInDrive(){
  var saved = '';
  try { saved = (localStorage.getItem(migrationDriveKey) || '').trim(); } catch (_) {}
  if(/^[A-Za-z]$/.test(saved)) builtInMigrationDrive = saved.toUpperCase();
})();

// 折叠路径里重复的斜杠/反斜杠（C://Users//x → C:\Users\x）。
// 保留盘根必要的尾反斜杠（C:\）与 UNC 前缀（\\server\share）；
// \\?\ / \??\ 前缀按原样保留，其后的部分照常归一化。
function normalizeProposalPath(path){
  var s = String(path == null ? '' : path).trim();
  if(!s) return '';
  var prefix = '';
  var unc = /^\\{2,}/.exec(s);              // UNC 前缀：开头 ≥2 根反斜杠，归一为恰好两根
  if(unc){
    prefix = '\\\\';
    s = s.slice(unc[0].length);
  } else if(/^\\\\\?\\/.test(s) || /^\\\?\?\\/.test(s)){
    prefix = s.slice(0, 4);                 // \\?\ / \??\ 原样保留
    s = s.slice(prefix.length);
  }
  s = s.replace(/[\\/]+/g, '\\');
  var isDriveRoot = !prefix && /^[A-Za-z]:\\?$/.test(s);
  if(s.length > 1) s = s.replace(/\\+$/, '');
  if(isDriveRoot) s += '\\';
  if(s === '') s = '\\';
  return prefix + s;
}

var permanentDeleteSource = new WeakMap();
function normalizeProposal(p){
  if(!p || !Array.isArray(p.items)) return p;
  p.items.forEach(function(it){
    if(!it) return;
    if(typeof it.src === 'string'){
      // Permanent deletion must validate the original spelling, including trailing spaces.
      if(it.action === 'cleanup' && !permanentDeleteSource.has(it)) permanentDeleteSource.set(it, it.src);
      it.src = normalizeProposalPath(it.src);
    }
    if(typeof it.dest_root === 'string') it.dest_root = normalizeProposalPath(it.dest_root);
  });
  return p;
}

function migrationDefaultRoot(){
  try { return localStorage.getItem(migrationDefaultKey) || ''; } catch (_) { return ''; }
}

function resolveMigrationTarget(it){
  var completed = it && propCompletedMigrations.get(it);
  if(completed) return { root: completed, source: '已执行目标' };
  var override = it && propMigrationTargets.get(it);
  if(override) return { root: override, source: '本次改选' };
  // 提案内批量改选盘符：只换盘符、沿用原目标的子路径，行级改选仍优先
  if(propBatchDrive) return { root: normalizeProposalPath(propBatchDrive + ':\\'), source: '批量改选盘符' };
  var saved = migrationDefaultRoot();
  if(saved) return { root: saved, source: '用户设置' };
  var legacy = it && typeof it.dest_root === 'string' ? it.dest_root.trim().replace(/\//g, '\\') : '';
  if(legacy) return { root: legacy, source: '提案提供的回退目标' };
  return { root: builtInMigrationRoot(), source: '内置默认' };
}

function migrationVolumeMessage(target){
  return target.source === '内置默认' && builtInMigrationVolumeStatus
    ? dlText(builtInMigrationVolumeStatus) : '';
}

function driveOptionLabel(drive){
  var root = drive + ':\\';
  var volume = migrationVolumeCache.find(function(v){
    return String(v.mount || '').toUpperCase() === root;
  });
  var label = drive + ':\\';
  if(volume && volume.fs) label += '  ' + volume.fs;
  if(volume && typeof volume.free_bytes === 'number') label += dlText('  剩余 ') + fmt(volume.free_bytes);
  else if(!volume) label += dlText('（未检测到）');
  return label;
}

function migrationDriveLetters(){
  // 只列真实检测到的本地卷盘符；卷信息未加载时为空，不凭空补盘符（避免出现不存在的盘）
  var drives = migrationVolumeCache.map(function(v){
    var m = String(v.mount || '');
    return /^[A-Za-z]:\\?$/.test(m) ? m.charAt(0).toUpperCase() : '';
  }).filter(Boolean);
  drives = drives.filter(function(drive, i){ return drives.indexOf(drive) === i; }).sort();
  // 始终保留当前选中的内置默认盘（不在已检测列表时标「未检测到」，便于用户看到并改选）
  if(drives.indexOf(builtInMigrationDrive) < 0) drives.unshift(builtInMigrationDrive);
  return drives;
}

function renderMigrationDriveOptions(){
  var select = aiChEl('migration-default-drive');
  if(!select) return;
  var drives = migrationDriveLetters();
  select.innerHTML = drives.map(function(drive){
    return '<option value="' + drive + '">' + esc(driveOptionLabel(drive)) + '</option>';
  }).join('');
  select.value = builtInMigrationDrive;
}

/* 提案内批量改选盘符：列出候选盘，选中当前生效盘；无迁移项时隐藏 */
function refreshProposalBatchDrive(){
  var wrap = aiChEl('prop-batch-drive-wrap');
  var select = aiChEl('prop-batch-drive');
  if(!wrap || !select) return;
  var hasMigrate = !!(propData && (propData.items || []).some(function(it){
    return it && (it.action || 'note') === 'migrate';
  }));
  wrap.hidden = !hasMigrate;
  wrap.style.display = hasMigrate ? '' : 'none';
  if(!hasMigrate) return;
  var drives = migrationDriveLetters();
  select.innerHTML = drives.map(function(drive){
    return '<option value="' + drive + '">' + esc(driveOptionLabel(drive)) + '</option>';
  }).join('');
  var current = propBatchDrive;
  if(!current){
    var base = migrationDefaultRoot() || builtInMigrationRoot();
    var m = /^([A-Za-z]):/.exec(String(base));
    current = m ? m[1].toUpperCase() : builtInMigrationDrive;
  }
  if(drives.indexOf(current) < 0){ drives.push(current); }
  select.value = current;
  aiChEl('prop-batch-drive-label').textContent = dlText('目标盘符');
}

function refreshMigrationVolume(){
  if(readingMigrationVolume) return;
  var core = window.__TAURI__ && window.__TAURI__.core;
  if(!core){ renderMigrationDriveOptions(); return; }
  readingMigrationVolume = true;
  feed.listVolumes(function(volumes){
    readingMigrationVolume = false;
    migrationVolumeCache = volumes || [];
    var root = builtInMigrationRoot();
    var volume = migrationVolumeCache.find(function(v){
      return String(v.mount || '').toUpperCase() === root;
    });
    builtInMigrationVolumeStatus = !volume ? '未检测到内置目标卷。请连接该卷或选择其他本地 NTFS 文件夹。'
      : !volume.fs ? '无法读取内置目标卷。请检查该卷或选择其他本地 NTFS 文件夹。'
      : volume.fs.toUpperCase() !== 'NTFS' ? '内置目标卷不是 NTFS。请选择本地 NTFS 文件夹。' : '';
    aiChEl('migration-default-availability').textContent = migrationVolumeMessage(resolveMigrationTarget());
    renderMigrationDriveOptions();
    refreshProposalTargets();
  });
}

function proposalDestination(it, root){
  var src = normalizeProposalPath(it.src);
  return normalizeProposalPath(root).replace(/\\+$/, '') + '\\' + src.split('\\').pop();
}

function refreshProposalTargets(){
  if(!propData) return;
  document.querySelectorAll('#prop-list .pr-target').forEach(function(row){
    var it = propData.items[Number(row.dataset.i)];
    var target = resolveMigrationTarget(it);
    row.querySelector('.dest').textContent = proposalDestination(it, target.root);
    row.querySelector('.pr-target-label').textContent = dlText(target.source);
    row.querySelector('.pr-target-availability').textContent = migrationVolumeMessage(target);
    row.querySelector('.pr-target-pick').textContent = dlText('本次改选');
    row.querySelector('.pr-target-reset').textContent = dlText('恢复目标');
    row.querySelector('.pr-target-pick').disabled = propRunning || propPreparing || propData.status !== 'pending';
    row.querySelector('.pr-target-reset').hidden = !propMigrationTargets.has(it);
    row.querySelector('.pr-target-reset').disabled = propRunning || propPreparing || propData.status !== 'pending';
  });
}

function validMigrationRoot(path){
  if(typeof path !== 'string' || !/^[A-Za-z]:\\/.test(path) || /[<>:"/|?*\x00-\x1f]/.test(path.slice(3))) return false;
  var rest = path.slice(3).replace(/\\+$/, '');
  return !rest || rest.split('\\').every(function(part){ return part && !/[ .]$/.test(part); });
}

(function initMigrationSettings(){
  var dialog = aiChEl('settings');
  var opener = aiChEl('settings-open');
  var feedback = aiChEl('migration-settings-status');
  var pick = aiChEl('migration-default-pick');
  var clear = aiChEl('migration-default-clear');
  var driveSelect = aiChEl('migration-default-drive');
  var browse = aiChEl('migration-default-browse');
  function refresh(){
    var target = resolveMigrationTarget();
    aiChEl('migration-default-source').textContent = dlText(target.source);
    aiChEl('migration-default-path').textContent = target.root;
    aiChEl('migration-default-availability').textContent = migrationVolumeMessage(target);
    clear.disabled = !migrationDefaultRoot();
    renderMigrationDriveOptions();
    refreshProposalTargets();
  }
  function setStatus(ok, message) {
    feedback.textContent = message;
    if (ok) feedback.setAttribute('data-ok', '1');
    else feedback.removeAttribute('data-ok');
  }
  function save(root) {
    if (root && !validMigrationRoot(root)) throw dlText('请选择本地盘符下的有效文件夹');
    if (root) localStorage.setItem(migrationDefaultKey, root);
    else localStorage.removeItem(migrationDefaultKey);
    refresh();
    if (!root) refreshMigrationVolume();
    // 成功也要可见回显，别让主人猜「到底设上没有」
    setStatus(true, root ? dlText('已设为默认目标：') + root : dlText('已清除默认目标'));
  }
  function showError(err){ setStatus(false, dlText('无法设置迁移目标：') + String(err)); }
  opener.addEventListener('click', function(){
    setStatus(false, '');
    refresh();
    refreshMigrationVolume();
    opener.focus();
    dialog.showModal();
  });
  pick.addEventListener('click', function(){
    pick.disabled = true;
    chooseMigrationFolder(resolveMigrationTarget().root).then(function(path){
      if(path && dialog.open) save(path);
    }).catch(showError).finally(function(){
      pick.disabled = false;
      if(dialog.open && document.activeElement === document.body) pick.focus();
    });
  });
  clear.addEventListener('click', function(){
    try { save(''); pick.focus(); } catch(err) { showError(err); }
  });
  driveSelect.addEventListener('change', function(){
    try {
      builtInMigrationDrive = driveSelect.value;
      localStorage.setItem(migrationDriveKey, builtInMigrationDrive);
      refresh();
      refreshMigrationVolume();
      setStatus(true, dlText('内置默认盘已设为 ') + driveSelect.value + ':\\');
    } catch(err){ showError(err); }
  });
  /* 浏览子目录（主入口）：在当前生效目标下枚举子目录，选中即设为默认目标；
     下拉内可新建文件夹，也可用「选择其他文件夹…」走原生对话框跳出当前根 */
  browse.addEventListener('click', function(){
    var root = resolveMigrationTarget().root;
    if(!validMigrationRoot(root)){ showError(dlText('请选择本地盘符下的有效文件夹')); return; }
    openDirPicker(browse, root, function(path){
      try { save(path); } catch(err){ showError(err); }
    }, { canCreate: true });
  });
  document.addEventListener('disklens-language-change', function(){
    refresh();
    if(!migrationDefaultRoot()) refreshMigrationVolume();
  });
})();

// 提案范围口语名（后端从 items[].src 推导的 scope 键 →「C:\」「C:\+D:\」，空=未标注）
function propScopeLabel(p){
  var key = String((p && p.scope) || '');
  if(!key || key === 'global') return '';
  return key.split(',').filter(Boolean).map(function(r){
    return String(r).replace(/\\+$/, '').toUpperCase() + '\\';
  }).join('+');
}

// 面板顶部多提案切换条：pending ≥2 时出现（按范围并存时逐个确认）
function renderPropTabs(){
  var el = aiChEl('prop-tabs');
  if(!el) return;
  var pend = propQueue.filter(function(q){ return q.status==='pending'; });
  if(pend.length < 2){ el.style.display='none'; el.innerHTML=''; return; }
  var html='';
  for(var i=0;i<pend.length;i++){
    var q = pend[i];
    var act = (propData && propData.id===q.id) ? ' active' : '';
    html += '<button class="prop-tab'+act+'" data-id="'+escAttr(String(q.id||''))+'">'+
      esc(propScopeLabel(q)||dlText('通用'))+dlText('（')+(q.items||[]).length+dlText('项）')+'</button>';
  }
  el.innerHTML = html;
  el.style.display = 'flex';
}

// 悬浮角标同步：有 pending 提案才显示，多提案时带数量；title 列出各范围
function updatePropFab(){
  var b = document.getElementById('prop-fab');
  if(!b) return;
  var pend = propQueue.filter(function(q){ return q.status==='pending'; });
  if(pend.length){
    b.style.display = 'flex';
    document.getElementById('prop-fab-n').textContent = pend.length > 1 ? String(pend.length) : '';
    var names = pend.map(function(q){ return propScopeLabel(q)||dlText('通用'); }).join(dlText('、'));
    b.title = dlText('AI 提案待确认：') + names + dlText(' —— 点击打开确认面板');
  } else {
    b.style.display = 'none';
  }
}

function showProposal(p){
  if(!p || !p.items || !p.items.length) return;
  normalizeProposal(p);   // 入库即归一化：展示、预检、执行用的都是折叠后的路径
  // pending 提案登记进队列（重开/已在队列的不重复）。
  // 角标无条件同步——启动恢复路径的提案是先入队再弹面板，
  // 走不到下面的推入分支，只在这里刷角标会漏（悬浮窗消失 bug）
  if(p.status==='pending' && p.id && !propQueue.some(function(q){ return q.id===p.id; })){
    propQueue.push(p);
  }
  updatePropFab();
  var reopening = !!(propData && propData.id === p.id);
  diagLog(reopening ? 'proposal_reopened' : 'proposal_received');
  if(propRunning || propPreparing){   // 正在处理上一批，提案留在队列
    setStatus(dlText('收到新 AI 提案，但当前批次执行中——完成后可从状态栏「待确认」打开'),'err');
    return;
  }
  propData = p;
  if(!reopening){ propResults = []; propBatchDrive = ''; }   // 重开同一提案保留已累积的行级结果与批量改选
  aiChEl('prop-scope').textContent = propScopeLabel(p) ? '【' + propScopeLabel(p) + '】' : '';
  aiChEl('prop-summary').textContent = p.summary || '';
  aiChEl('prop-progress').textContent = '';
  aiChEl('prop-stop').style.display = 'none';
  aiChEl('prop-perm').checked = false;   // 每次打开/切换提案，直接删除开关回到默认（更安全的回收站）
  renderProposal();
  updatePermModeLabels();
  renderPropTabs();
  updateRunBtn();
  aiChEl('prop-reject').disabled = false;
  aiChEl('prop-close').disabled = false;
  aiChEl('prop-mask').style.display = 'flex';
}

// 启动恢复：把落盘的 pending 提案整队登记（多盘并存），弹最新一条
function restoreProposals(list){
  var pend = (list||[]).filter(function(p){
    return p && p.status==='pending' && p.items && p.items.length;
  });
  for(var i=0;i<pend.length;i++){
    if(!propQueue.some(function(q){ return q.id===pend[i].id; })) propQueue.push(pend[i]);
  }
  if(pend.length){
    if(!propRunning) showProposal(pend[pend.length-1]);
    else updatePropFab();
  }
}

function renderProposal(){
  var items = propData.items || [];
  var html = '';
  for(var i=0;i<items.length;i++){
    var it = items[i] || {};
    var act = it.action || 'note';
    var badge = act==='migrate' ? dlText('<span class="pr-badge migrate">📦 迁移</span>')
              : act==='cleanup' ? dlText('<span class="pr-badge cleanup">🧹 清理建议</span>')
              : dlText('<span class="pr-badge note">📝 说明</span>');
    var node = store.get(String(it.src||'').toLowerCase());
    var size = node ? fmt(node.s) : (it.est_bytes ? fmt(it.est_bytes) : '');
    // 迁移默认勾选；清理默认不勾（由用户主动勾选，按钮文案随勾选实时刷新）；说明项不可执行
    var cb = act==='migrate' ? '<input type="checkbox" class="pr-cb" data-i="'+i+'" checked>'
              : act==='cleanup' ? '<input type="checkbox" class="pr-cb" data-i="'+i+dlText('" title="勾选后随「执行」一并移入回收站">')
              : '<span style="display:inline-block;width:13px"></span>';
    var actBtns = '';
    if (it.src) {
      actBtns += '<button class="pr-loc" data-p="'+escAttr(it.src)+dlText('">📂 定位</button>');
      if (act==='cleanup') actBtns += '<button class="pr-recycle" data-i="'+i+dlText('" title="移入 Windows 系统回收站（可在回收站还原，勿随手清空回收站）">🗑 移入回收站</button>');
    }
    html+='<div class="pr-row">'
      +'<div class="pr-top">'+cb+badge
      +'<span class="pr-path" title="'+escAttr(it.src||'')+'">'+esc(it.src||'')+'</span>'
      +(size?'<span class="pr-size">'+size+'</span>':'')
      +'<span class="pr-act">'+actBtns+'</span>'
      +'</div><div class="pr-sub">'
      +(act==='migrate'?'<div class="pr-target migration-path" data-i="'+i+'">'
        +'<span class="pr-target-label"></span> <span class="dest"></span>'
        +'<button class="pr-target-pick"></button>'
        +'<button class="pr-target-reset" hidden></button>'
        +'<div class="pr-target-availability settings-hint"></div></div>':'')
      +(it.reason?dlText('<div class="reason">理由：')+esc(it.reason)+'</div>':'')
      +'</div><div class="pr-st" id="pr-st-'+i+'"></div></div>';
  }
  aiChEl('prop-list').innerHTML = html || dlText('<div class="pr-empty">提案没有条目</div>');
  refreshProposalBatchDrive();
  refreshProposalTargets();
  restoreProposalMarks();   // 重渲染后回填逐项 ✓成功/⛔失败 标记，不让已执行结果被清掉
  if(items.some(function(it){ return it && it.action === 'migrate' && resolveMigrationTarget(it).source === '内置默认'; })){
    refreshMigrationVolume();
  }
  updateRunBtn();
}

// 底部按钮文案随勾选实时刷新：展示本次将处理的条目数（迁移几个 / 清理几个）
function updateRunBtn(){
  var cbs = document.querySelectorAll('#prop-list .pr-cb');
  var mig=0, cln=0;
  for(var c=0;c<cbs.length;c++){
    if(!cbs[c].checked) continue;
    var it = (propData && propData.items) ? propData.items[parseInt(cbs[c].dataset.i,10)] : null;
    if(!it) continue;
    if((it.action||'note')==='cleanup') cln++; else mig++;
  }
  var b = aiChEl('prop-run');
  var total = mig+cln;
  var perm = propPermOn();
  b.textContent = !total ? dlText('执行选中的迁移')
    : dlText('执行选中项（')+mig+dlText(' 迁移')+(cln?dlText(' · ')+cln+(perm?dlText(' 永久删除'):dlText(' 清理')):'')+dlText('）');
  b.disabled = propRunning || propPreparing || propPickingTarget || !total || !propData || propData.status !== 'pending';
}

function prSt(i, cls, text){
  var el = document.getElementById('pr-st-'+i);
  if(el){ el.className='pr-st '+cls; el.textContent=text; }
}

/* 迁移成功行的撤销入口（验证可用后可一键回迁）。供执行完成与重渲染恢复共用 */
function prUndoBtnHtml(i){
  return dlText(' <button class="pr-undo" data-i="')+i+dlText('" style="padding:2px 8px;font-size:11px;margin-left:6px">↩ 撤销迁移</button>');
}

/* 重渲染（重开面板/切换提案）后恢复逐项终态标记：✓成功 / ⛔失败。
   数据源是整批累积的 propResults——每项结束时就地把最终标记 HTML 存进该条结果，
   重开面板/切回提案时按 src 回填，保证与结束摘要一致、不会因重渲染被清掉。 */
function restoreProposalMarks(){
  if(!propData || !propResults || !propResults.length) return;
  var items = propData.items || [];
  propResults.forEach(function(r){
    if(!r || typeof r.src !== 'string' || typeof r.markHtml !== 'string') return;
    for(var i=0;i<items.length;i++){
      if(normalizeProposalPath(items[i] && items[i].src) !== normalizeProposalPath(r.src)) continue;
      var stEl = document.getElementById('pr-st-'+i);
      if(stEl){ stEl.className = 'pr-st ' + (r.ok ? 'ok' : 'err'); stEl.innerHTML = r.markHtml; }
      break;
    }
  });
}

function propProg(t){ aiChEl('prop-progress').textContent = t; }

/* 顶部常驻进度心跳：执行期间始终显示「第 k/N 项 · 阶段 · 已用 N 秒」，
   小目录复制阶段几乎没有字节推进时也能看出没卡住。用户点停止后让位给「正在停止」提示。 */
function propHeaderTick(){
  if(propAborted) return;
  var secs = propRunStart ? Math.floor((Date.now()-propRunStart)/1000) : 0;
  propProg(dlText('第 ')+(propRunIndex+1)+'/'+propRunTotal+dlText(' 项 · ')+(propRunStage||dlText('准备'))
    +dlText(' · 已用 ')+secs+dlText(' 秒'));
}
function propHeaderStart(i, stage){
  propRunIndex = i; propRunStage = stage; propRunStart = Date.now();
  if(propRunTimer) clearInterval(propRunTimer);
  propHeaderTick();
  propRunTimer = setInterval(propHeaderTick, 1000);
}
function propHeaderStop(){
  if(propRunTimer){ clearInterval(propRunTimer); propRunTimer = null; }
}
/* 单项迁移静默兜底：后端既不发 migrate-update 也不让 invoke 落定（异常/挂死）时，
   不能让整条链无限卡住——超时按失败记一笔并续跑后续项。事件/异常先到则兜底作废。 */
function propArmWatchdog(i, src, onError){
  propWatchdogFor = i;
  if(propWatchdog) clearTimeout(propWatchdog);
  propWatchdog = setTimeout(function(){
    if(!propRunning || propWatchdogFor !== i) return;
    propWatchdog = null;
    onError(dlText('迁移无响应（后端长时间未回报进度）'), i, src);
  }, 120000);
}
function propDisarmWatchdog(){
  if(propWatchdog){ clearTimeout(propWatchdog); propWatchdog = null; }
  propWatchdogFor = -1;
}

function propItemProgress(i, label, pct, current){
  var row = document.getElementById('pr-st-'+i);
  if(!row) return;
  var bar = row.querySelector('progress');
  if(!bar){
    row.className = 'pr-st run';
    var status = document.createElement('div');
    status.className = 'pr-progress-label';
    bar = document.createElement('progress');
    bar.max = 100;
    var currentPath = document.createElement('div');
    currentPath.className = 'pr-current';
    row.replaceChildren(status,bar,currentPath);
  }
  bar.hidden = pct===null;
  if(pct!==null && bar.value!==pct) bar.value = pct;
  bar.setAttribute('aria-label',label);
  row.querySelector('.pr-progress-label').textContent = label+(pct===null?'':' · '+Math.floor(pct)+'%');
  var path = row.querySelector('.pr-current');
  path.hidden = !current;
  if(path.textContent!==(current||'')){
    path.textContent = current||'';
    path.title = current||'';
  }
}

function recycleProposalItem(i, src, cb){
  recycleProposalItems([i], [src], function(failedMap){
    cb(failedMap[i] ? [failedMap[i]] : []);
  });
}

// 把多个清理项整批移入系统回收站（可在回收站还原）。idxs/srcs 按序一一对应，
// 后端把整批 paths 交给 Shell 一次处理（单选时就是长度 1 的批）。
// 完成后 cb(failedMap)：failedMap[i] = 第 i 项的失败原因（被占用等），成功项不出现。
function recycleProposalItems(idxs, srcs, cb){
  var start = Date.now();
  var current = srcs[0] || '', pct = null;
  var active = true;
  function render(){
    propItemProgress(idxs[0],dlText('正在移入回收站 · 已用 ')+Math.floor((Date.now()-start)/1000)+dlText(' 秒')+
      (pct===null?'':dlText(' · 系统估算'))+
      (idxs.length>1?dlText(' · ')+idxs.length+dlText(' 项'):''),
      pct, current);
  }
  render();
  var timer = setInterval(render, 1000);
  feed.recycleDelete(srcs.slice(), function(failed){
    active = false;
    clearInterval(timer);
    var failedSet = {};
    (failed||[]).forEach(function(p){ failedSet[String(p).replace(/[\\/]+$/,'').replace(/\//g,'\\').toLowerCase()] = true; });
    var failedMap = {};
    for(var k=0;k<idxs.length;k++){
      var i = idxs[k], src = srcs[k] || '';
      var path = src.replace(/[\\/]+$/,'').replace(/\//g,'\\');
      if(failedSet[path.toLowerCase()]){
        failedMap[i] = path;
        continue;
      }
      var rm = removeSubtree(path);
      propDelta(path, -rm.s, -rm.al);
      markDirty();
      var cbEl = document.querySelector('.pr-cb[data-i="'+i+'"]');
      if(cbEl){ cbEl.checked = false; cbEl.disabled = true; }
      var rcEl = document.querySelector('.pr-recycle[data-i="'+i+'"]');
      if(rcEl) rcEl.disabled = true;
    }
    cb(failedMap);
  }, function(ev){
    if(!active) return;
    if(ev.current) current = ev.current;
    if(ev.total>0 && Number.isFinite(ev.done)){
      pct = Math.max(pct||0, Math.min(99,ev.done/ev.total*100));
    }
    render();
  });
}

// 行级「移入回收站」的批量执行壳：加执行锁、收集结果回写、恢复面板按钮。
// idxs/srcs 是本次要移入回收站的清理项（多选时为全部勾选项，单选时只有一项）。
// clickedBtns 是这些行的回收按钮，用于完成后恢复失败项的可重试态。
function runRecycleBatch(idxs, srcs, clickedBtns){
  propRunning = true;
  updateRunBtn();
  aiChEl('prop-close').disabled = true;
  aiChEl('prop-reject').disabled = true;
  recycleProposalItems(idxs, srcs, function(failedMap){
    propRunning = false;
    updateRunBtn();
    aiChEl('prop-close').disabled = false;
    aiChEl('prop-reject').disabled = false;
    for(var k=0;k<idxs.length;k++){
      var i = idxs[k], src = srcs[k] || '';
      var ok = !failedMap[i];
      if(ok){
        prSt(i,'ok',dlText('🗑 已移入回收站（可在回收站还原）'));
        resultsPush(propData.id, {src:src, ok:true, action:'recycled'});
      }else{
        prSt(i,'err',dlText('⛔ 移入回收站失败（文件被占用？）'));
        resultsPush(propData.id, {src:src, ok:false, error:'回收站删除失败'});
      }
      // 成功项按钮已在 recycleProposalItems 里禁用；失败项保持可重试（勾选框仍在）
      var btn = clickedBtns[k];
      if(btn && !ok) btn.disabled = false;
    }
  });
}

// ======================== 永久删除（不经回收站，不可还原） ========================

// 「直接删除」开关是否打开：打开后行级清理按钮与「执行」对这些项走永久删除而非回收站
function propPermOn(){ var el = aiChEl('prop-perm'); return !!(el && el.checked); }

function permanentDeleteMessage(reason){
  switch(reason){
    case 'invalid_path': return dlText('⛔ 路径无效。请选择本地盘符下明确的文件或文件夹路径。');
    case 'protected_path': return dlText('⛔ 已拒绝永久删除盘根或受保护的系统位置。');
    case 'reparse_point': return dlText('⛔ 路径经过链接，或所选文件夹包含链接或特殊文件系统节点。');
    case 'partial': return dlText('⛔ 删除中途停止，部分内容可能已删除。请检查剩余文件。');
    case 'unsupported': return dlText('⛔ 当前平台不支持安全的永久删除。');
    default: return dlText('⛔ 无法安全删除。请检查路径是否存在、权限和文件占用情况。');
  }
}

// 把多行清理项整批永久删除（不经回收站）。idxs/srcs 一一对应，复用回收站批量的
// 进度/失败可重试/成功禁用模式，仅把 feed 调用换成 permanentDelete、状态文案换成「已永久删除」。
// 完成后 cb(failedMap)：failedMap[i] = 第 i 项失败原因（被占用/无权限），成功项不出现。
function permDeleteProposalItems(idxs, srcs, cb){
  var start = Date.now();
  var current = srcs[0] || '', pct = null;
  var active = true;
  function render(){
    propItemProgress(idxs[0],dlText('正在永久删除 · 已用 ')+Math.floor((Date.now()-start)/1000)+dlText(' 秒')+
      (pct===null?'':dlText(' · 系统估算'))+
      (idxs.length>1?dlText(' · ')+idxs.length+dlText(' 项'):''),
      pct, current);
  }
  render();
  var timer = setInterval(render, 1000);
  feed.permanentDelete(srcs.slice(), function(failed){
    active = false;
    clearInterval(timer);
    var failedByIndex = new Map(failed.map(function(f){ return [f.index, f.reason]; }));
    var failedMap = {};
    for(var k=0;k<idxs.length;k++){
      var i = idxs[k], src = srcs[k] || '';
      var path = src.replace(/[\\/]+$/,'').replace(/\//g,'\\');
      if(failedByIndex.has(k)){
        failedMap[i] = permanentDeleteMessage(failedByIndex.get(k));
        continue;
      }
      var rm = removeSubtree(path);
      propDelta(path, -rm.s, -rm.al);
      markDirty();
      var cbEl = document.querySelector('.pr-cb[data-i="'+i+'"]');
      if(cbEl){ cbEl.checked = false; cbEl.disabled = true; }
      var rcEl = document.querySelector('.pr-recycle[data-i="'+i+'"]');
      if(rcEl) rcEl.disabled = true;
    }
    cb(failedMap);
  }, function(ev){
    if(!active) return;
    if(ev.current) current = ev.current;
    if(ev.total>0 && Number.isFinite(ev.done)){
      pct = Math.max(pct||0, Math.min(99,ev.done/ev.total*100));
    }
    render();
  });
}

// 单项永久删除（串行「执行」路径用），与 recycleProposalItem 同构
function permDeleteProposalItem(i, src, cb){
  permDeleteProposalItems([i], [src], function(failedMap){
    cb(failedMap[i] ? [failedMap[i]] : []);
  });
}

// 行级「直接删除」/勾选执行的批量壳：执行锁 + 结果回写 + 恢复面板按钮 + 恢复失败项可重试。
function runPermDeleteBatch(idxs, srcs, clickedBtns){
  propRunning = true;
  updateRunBtn();
  aiChEl('prop-close').disabled = true;
  aiChEl('prop-reject').disabled = true;
  aiChEl('prop-perm').disabled = true;
  permDeleteProposalItems(idxs, srcs, function(failedMap){
    propRunning = false;
    updateRunBtn();
    aiChEl('prop-close').disabled = false;
    aiChEl('prop-reject').disabled = false;
    aiChEl('prop-perm').disabled = false;
    for(var k=0;k<idxs.length;k++){
      var i = idxs[k], src = srcs[k] || '';
      var ok = !failedMap[i];
      if(ok){
        prSt(i,'ok',dlText('✓ 已永久删除（不经回收站，无法还原）'));
        resultsPush(propData.id, {src:src, ok:true, action:'permanently_deleted'});
      }else{
        prSt(i,'err',failedMap[i]);
        resultsPush(propData.id, {src:src, ok:false, error:failedMap[i]});
      }
      var btn = clickedBtns[k];
      if(btn && !ok) btn.disabled = false;
    }
    propProg(dlText('完成：永久删除 ')+(idxs.length-Object.keys(failedMap).length)+dlText(' 项成功')+
      (Object.keys(failedMap).length?dlText(' · ')+Object.keys(failedMap).length+dlText(' 项失败'):''));
  });
}

// 永久删除前的强制二次确认：列清条目数 + 路径摘要 + 「不可从回收站还原」警示。
// 用户点「永久删除」才回调 onOk；点取消 / 关闭 / 遮罩一律不执行。
function askPermDelete(idxs, srcs, onOk){
  var mask = aiChEl('perm-confirm-mask');
  var list = aiChEl('perm-confirm-list');
  aiChEl('perm-confirm-msg').textContent = dlText('即将永久删除 ')+idxs.length+dlText(' 项：');
  list.innerHTML = '';
  var shown = Math.min(srcs.length, 8);
  for(var i=0;i<shown;i++){
    var li = document.createElement('li');
    li.textContent = srcs[i] || '';
    list.appendChild(li);
  }
  if(srcs.length > shown){
    var more = document.createElement('li');
    more.className = 'perm-more';
    more.textContent = dlText('… 以及另外 ')+(srcs.length-shown)+dlText(' 项');
    list.appendChild(more);
  }
  aiChEl('perm-confirm-warn').textContent = dlText('⚠ 永久删除不经回收站，删除后无法还原。请确认这些文件不再需要。');
  mask.style.display = 'flex';
  function close(){ mask.style.display = 'none'; }
  aiChEl('perm-confirm-ok').onclick = function(){ close(); onOk(); };
  aiChEl('perm-confirm-cancel').onclick = function(){ close(); };
  mask.onmousedown = function(ev){ if(ev.target===mask) close(); };
}

// 按当前「直接删除」开关刷新清理行的动态文案（勾选框提示 + 行级按钮），不重建列表以保留勾选态
function updatePermModeLabels(){
  var perm = propPermOn();
  aiChEl('prop-perm-label').textContent = dlText('🗑 直接删除');
  var items = (propData && propData.items) || [];
  var cbs = document.querySelectorAll('#prop-list .pr-cb');
  for(var c=0;c<cbs.length;c++){
    var i = parseInt(cbs[c].dataset.i,10);
    var it = items[i];
    if(!it || (it.action||'note')!=='cleanup') continue;
    cbs[c].title = perm ? dlText('勾选后随「执行」一并永久删除（不可还原）')
                        : dlText('勾选后随「执行」一并移入回收站');
  }
  var btns = document.querySelectorAll('#prop-list .pr-recycle');
  for(var b=0;b<btns.length;b++){
    btns[b].textContent = perm ? dlText('🗑 直接删除') : dlText('🗑 移入回收站');
    btns[b].title = perm ? dlText('永久删除（不经回收站、不可还原，执行前会二次确认）')
                         : dlText('移入 Windows 系统回收站（可在回收站还原，勿随手清空回收站）');
  }
  updateRunBtn();
}

// 串行执行入口：勾选「直接删除」且本次含清理项时，先弹强制二次确认，确认后才真正开跑
async function runProposal(){
  if(!propData || propRunning || propPreparing || propPickingTarget || propData.status !== 'pending') return;
  if(typeof migRunning!=='undefined' && migRunning){
    propProg(dlText('⛔ 迁移对话框正在执行——请先等它完成或关闭'));
    return;
  }
  var items = propData.items || [];
  var cbs = document.querySelectorAll('#prop-list .pr-cb');
  var selected = [], clnIdxs = [], clnSrcs = [], targets = new Map(), seen = new Set();
  for(var c=0;c<cbs.length;c++){
    if(!cbs[c].checked) continue;
    var it = items[parseInt(cbs[c].dataset.i,10)];
    var index = Number(cbs[c].dataset.i);
    selected.push(index);
    if(it && it.action==='cleanup'){ clnIdxs.push(index); clnSrcs.push(permanentDeleteSource.get(it) ?? it.src); }
    if(it && it.action==='migrate'){
      var root = resolveMigrationTarget(it).root;
      if(!validMigrationRoot(root)){
        prSt(index,'err',dlText('请选择本地盘符下的有效文件夹'));
        return;
      }
      var path = proposalDestination(it, root);
      if(seen.has(path.toLowerCase())){
        prSt(index,'err',dlText('多项迁移使用了同一目标位置，请为其中一项改选文件夹'));
        return;
      }
      seen.add(path.toLowerCase());
      targets.set(index, {root: root, path: path});
    }
  }
  if(!selected.length) return;
  var perm = propPermOn();
  var proposal = propData;
  if(targets.size){
    propPreparing = true;
    updateRunBtn();
    refreshProposalTargets();
    propProg(dlText('预检中'));
    try {
      for(var entry of targets){
        var idx = entry[0], target = entry[1];
        var checked = await new Promise(function(resolve){ feed.migrateCheck(items[idx].src, target.root, resolve); });
        if(!checked || !checked.ok){
          var msg = checked && (checked.blockers||[]).map(dlNativeText).join('；');
          prSt(idx,'err','⛔ '+(msg || dlText('预检失败'))+' · '+dlText('请检查目标后重试，或为此项改选文件夹。'));
          if(items[idx] && resolveMigrationTarget(items[idx]).source === '内置默认') refreshMigrationVolume();
          return;
        }
        target.warnings = checked.warnings || [];
        if(checked.dest_path !== target.path){
          prSt(idx,'err',dlText('预检目标与确认位置不一致，请重新选择目标文件夹'));
          return;
        }
        target.path = checked.dest_path;
        prSt(idx,'','');
      }
      var warnings = new Set([dlText('开始迁移前请关闭正在使用该目录的程序')]);
      targets.forEach(function(target){ target.warnings.map(dlNativeText).forEach(function(warning){ warnings.add(warning); }); });
      if(!window.confirm(dlText('确认迁移到以下位置？')+'\n\n'+
        Array.from(targets, function(entry){ return items[entry[0]].src+' → '+entry[1].path; }).join('\n')+
        '\n\n'+Array.from(warnings).join('\n'))) return;
    } finally {
      propPreparing = false;
      propProg('');
      refreshProposalTargets();
      updateRunBtn();
    }
  }
  function runConfirmed(){ if(propData === proposal) runProposalCore(selected, targets, perm); }
  if(perm && clnIdxs.length){
    askPermDelete(clnIdxs, clnSrcs, runConfirmed);
    return;
  }
  runConfirmed();
}

// 串行执行：预检 → 迁移 → done/error 后下一项（后端 MigrateState 单实例互斥）
function runProposalCore(sel, targets, perm){
  if(!propData || propRunning) return;
  if(typeof migRunning!=='undefined' && migRunning){
    propProg(dlText('⛔ 迁移对话框正在执行——请先等它完成或关闭'));
    return;
  }
  var items = propData.items || [];
  propRunning = true; propAborted = false;
  propRunTotal = sel.length;
  refreshProposalTargets();
  aiChEl('prop-run').disabled = true;
  aiChEl('prop-reject').disabled = true;
  aiChEl('prop-close').disabled = true;
  aiChEl('prop-stop').style.display = '';
  var results = [];
  var doneN = 0, failN = 0, k = 0;

  function finish(status){
    propRunning = false;
    window.__migHandler = null;
    propHeaderStop();
    propDisarmWatchdog();
    aiChEl('prop-stop').style.display = 'none';
    aiChEl('prop-close').disabled = false;
    propProg(dlText('完成：✓ ')+doneN+dlText(' 成功 · ⛔ ')+failN+dlText(' 失败')+(propAborted?dlText(' · 已手动停止'):'')
      +dlText('（结果已回传，AI 可经 /api/proposal 查询）'));
    // 整批执行结果 + 行级操作（回收站/撤销）累积结果一并回传
    var all = results.concat(propResults);
    propResults = all;
    propData.status = status;   // 本地同步终态：悬浮角标随之消失
    refreshProposalTargets();
    propQueue = propQueue.filter(function(q){ return q.id !== propData.id; });
    renderPropTabs();
    updatePropFab();
    if(feed.aiProposalResult) feed.aiProposalResult(propData.id, status, all);
    if(doneN>0) setStatus(dlText('AI 提案执行完毕（成功 ')+doneN+dlText(' 项）'),'done');
  }

  (function next(){
    if(k>=sel.length || propAborted) return finish(propAborted?'aborted':'done');
    var i = sel[k], it = items[i] || {};
    var src = it.src||'', target = targets.get(i);
    window.__migHandler = null;
    // 清理项：按「直接删除」开关决定走永久删除还是移入回收站，都不走迁移事务
    if((it.action||'note')==='cleanup'){
      propHeaderStart(k, perm?dlText('永久删除'):dlText('移入回收站'));
      propProg(dlText('第 ')+(k+1)+'/'+sel.length+dlText(' 项：清理 ')+src);
      if(perm){
        permDeleteProposalItem(i, permanentDeleteSource.get(it) ?? src, function(failed){
          if(failed && failed.length){
            var em = failed[0];
            prSt(i,'err',em);
            results.push({src:src,ok:false,error:em,markHtml:em});
            failN++; k++; return next();
          }
          var om = dlText('✓ 已永久删除（不经回收站，无法还原）');
          prSt(i,'ok',om);
          results.push({src:src,ok:true,action:'permanently_deleted',markHtml:om});
          doneN++; k++; return next();
        });
        return;
      }
      recycleProposalItem(i, src, function(failed){
        if(failed && failed.length){
          var rm = dlText('⛔ 移入回收站失败（文件被占用？）');
          prSt(i,'err',rm);
          results.push({src:src,ok:false,error:'回收站删除失败',markHtml:rm});
          failN++; k++; return next();
        }
        var okm = dlText('🗑 已移入回收站（可在回收站还原）');
        prSt(i,'ok',okm);
        results.push({src:src,ok:true,action:'recycled',markHtml:okm});
        doneN++; k++; return next();
      });
      return;
    }
    propProg(dlText('第 ')+(k+1)+'/'+sel.length+' · '+target.path);
    var dest = target.root;
    propHeaderStart(k, dlText('准备迁移'));
    propItemProgress(i,dlText('准备迁移'),null,src);
    window.__migHandler = function(ev){
      if(ev.stage==='copy'||ev.stage==='verify'||ev.stage==='switch'){
        var ph = ev.stage==='copy'?dlText('复制'):(ev.stage==='verify'?dlText('校验'):dlText('切换')+' junction');
        var pct = ev.stage!=='copy' ? null :
          ev.bytes_total>0 ? Math.min(100,ev.bytes_done/ev.bytes_total*100) :
          ev.files_total>0 ? Math.min(100,ev.files_done/ev.files_total*100) : null;
        var bytes = ev.stage==='copy' && ev.bytes_total>0
          ? ' · '+fmt(ev.bytes_done)+' / '+fmt(ev.bytes_total) : '';
        // 无字节/文件数进度时（小目录）也要让顶部与行级显示阶段名+已用秒数，避免看似无响应
        propRunStage = ph;
        propHeaderTick();
        propItemProgress(i, ph+bytes+(pct===null?dlText(' · 已用 ')+Math.floor((Date.now()-propRunStart)/1000)+dlText(' 秒'):''), pct, ev.current||src);
        return;
      }
      if(ev.stage==='done'){
        propDisarmWatchdog();
        propCompletedMigrations.set(it, dest);
        propMigrationTargets.delete(it);
        prSt(i,'ok',dlText('✓ 迁移完成（原位置已建 junction）· 建议先验证相关软件可用，确认后再决定是否撤销'));
        // 完成行给出撤销入口（验证可用后可一键回迁；数据仍需人工确认才删）
        var stEl = document.getElementById('pr-st-'+i);
        if(stEl) stEl.innerHTML = dlText('✓ 迁移完成 · 建议先验证相关软件可用')+prUndoBtnHtml(i);
        if(stEl && ev.message && ev.message.startsWith('操作完成，请检查残留目录：')){
          stEl.appendChild(document.createTextNode(' · '+dlNativeText(ev.message)));
        }
        results.push({src:src,ok:true,dest:target.path,markHtml: stEl ? stEl.innerHTML : ''});
        // 迁移完成：局部重扫受影响目录（junction/目标两侧数据变化）
        if(feed.scanRefresh){
          feed.scanRefresh(src);
          feed.scanRefresh(target.path);
        }
        doneN++; k++; return next();
      }
      // error / aborted / locked
      propDisarmWatchdog();
      var m = dlNativeText(ev.message || ev.stage);
      if(ev.locked && ev.locked.length) m += '（'+ev.locked.length+dlText(' 个文件被占用）');
      prSt(i,'err',(ev.stage==='aborted'?'⏹ ':'⛔ ')+m);
      results.push({src:src,ok:false,error:m,markHtml:(ev.stage==='aborted'?'⏹ ':'⛔ ')+m});
      failN++; k++; return next();
    };
    // 兜底：后端异常既不发 migrate-update 也不让 invoke 落定时，强制失败并续跑，避免整批卡死
    propArmWatchdog(i, src, function(msg, idx, srcPath){
      prSt(idx,'err','⛔ '+msg);
      results.push({src:srcPath,ok:false,error:msg,markHtml:'⛔ '+msg});
      failN++; k++; next();
    });
    feed.migrateStart(src, dest);
  })();
}

function closeProposal(reject){
  if(propRunning || propPreparing) return;
  if(reject){
    // 显式「全部忽略」才作废：提案回写 rejected，AI 可据此重发
    if(propData && propData.status==='pending' && feed.aiProposalResult){
      feed.aiProposalResult(propData.id, 'rejected', []);
    }
    var rid = propData ? propData.id : null;
    propQueue = propQueue.filter(function(q){ return q.id !== rid; });
    propData = null;
    updatePropFab();
  }
  // 普通关闭（✕/遮罩）只收起面板：提案保持 pending 并落盘，
  // 状态栏出现「📋 AI 提案待确认」，点击随时重开——误关不再前功尽弃
  aiChEl('prop-mask').style.display = 'none';
}

(function initProposalUI(){
  aiChEl('prop-run').addEventListener('click', runProposal);
  // 批量改选目标盘符：统一换盘（如 D→E），行级「本次改选」与已执行目标仍优先
  aiChEl('prop-batch-drive').addEventListener('change', function(){
    if(propRunning || propPreparing || !propData || propData.status !== 'pending') return;
    propBatchDrive = this.value;
    refreshProposalTargets();
  });
  aiChEl('prop-reject').addEventListener('click', function(){ closeProposal(true); });
  aiChEl('prop-close').addEventListener('click', function(){ closeProposal(false); });
  aiChEl('prop-mask').addEventListener('mousedown', function(ev){
    if(ev.target===this) closeProposal(false);
  });
  // 右下角悬浮角标：打开最新的待确认提案（多盘并存时逐个处理）
  document.addEventListener('click', function(ev){
    if(!(ev.target.closest && ev.target.closest('#prop-fab'))) return;
    if(propRunning || propPreparing) return;
    var pend = propQueue.filter(function(q){ return q.status==='pending'; });
    var target = pend.length ? pend[pend.length-1] : propData;
    if(target) showProposal(target);
  });
  // 面板顶部的多提案切换条
  document.addEventListener('click', function(ev){
    var t = ev.target.closest && ev.target.closest('.prop-tab');
    if(!t || propRunning || propPreparing) return;
    var q = propQueue.filter(function(x){ return String(x.id)===t.dataset.id; })[0];
    if(q) showProposal(q);
  });
  aiChEl('prop-stop').addEventListener('click', function(){
    propAborted = true;
    propProg(dlText('正在停止（当前项完成后结束）…'));
    if(window.__migHandler && feed.migrateStop) feed.migrateStop();
  });
  aiChEl('prop-list').addEventListener('change', function(ev){
    if(ev.target && ev.target.classList && ev.target.classList.contains('pr-cb')) updateRunBtn();
  });
  // 「直接删除」开关：切换清理行的动态文案（勾选框提示 + 行级按钮 + 执行按钮）
  aiChEl('prop-perm').addEventListener('change', function(){
    updatePermModeLabels();
  });

  // ===== 清空回收站（独立破坏性工具）：入口 → 强制二次确认 → 调后端 → 状态反馈 =====
  aiChEl('prop-empty-bin').textContent = dlText('🗑 清空回收站');
  aiChEl('prop-empty-bin').title = dlText('清空 Windows 系统回收站（全部盘，不可还原，执行前会二次确认）');
  aiChEl('prop-empty-bin').addEventListener('click', function(){
    aiChEl('empty-bin-msg').textContent = dlText('即将清空 Windows 系统回收站（全部盘）的全部内容。');
    aiChEl('empty-bin-warn').textContent = dlText('⚠ 清空后回收站里的所有文件将被永久删除，无法还原。此操作不可撤销。');
    aiChEl('empty-bin-mask').style.display = 'flex';
  });
  aiChEl('empty-bin-cancel').addEventListener('click', function(){
    aiChEl('empty-bin-mask').style.display = 'none';
  });
  aiChEl('empty-bin-mask').addEventListener('mousedown', function(ev){
    if(ev.target === this) this.style.display = 'none';
  });
  aiChEl('empty-bin-ok').addEventListener('click', function(){
    aiChEl('empty-bin-mask').style.display = 'none';
    var btn = aiChEl('prop-empty-bin');
    btn.disabled = true;
    setStatus(dlText('正在清空回收站…'), 'scanning');
    feed.emptyRecycleBin(function(err){
      btn.disabled = false;
      if(err) setStatus(dlText('清空回收站失败：') + err, 'err');
      else setStatus(dlText('已清空系统回收站'), 'done');
    });
  });
  aiChEl('prop-list').addEventListener('click', function(ev){
    var targetButton = ev.target.closest('.pr-target-pick, .pr-target-reset');
    if(targetButton){
      if(propRunning || propPreparing || propPickingTarget || propData.status !== 'pending') return;
      var proposal = propData;
      var index = Number(targetButton.closest('.pr-target').dataset.i);
      var item = proposal.items[index];
      if(targetButton.classList.contains('pr-target-reset')){
        propMigrationTargets.delete(item);
        refreshProposalTargets();
        if(resolveMigrationTarget(item).source === '内置默认') refreshMigrationVolume();
        prSt(index,'','');
        return;
      }
      propPickingTarget = true;
      updateRunBtn();
      chooseMigrationFolder().then(function(path){
        if(!path || propData !== proposal) return;
        if(!validMigrationRoot(path)) throw dlText('请选择本地盘符下的有效文件夹');
        propMigrationTargets.set(item, path);
        prSt(index,'','');
        refreshProposalTargets();
      }).catch(function(err){
        if(propData === proposal) prSt(index,'err',dlText('无法设置迁移目标：')+String(err));
      }).finally(function(){ propPickingTarget = false; if(propData) updateRunBtn(); });
      return;
    }
    var loc = ev.target.closest('button.pr-loc');
    if(loc && loc.dataset.p){ feed.open(loc.dataset.p, true); return; }
    // 撤销迁移（行级）：验证相关软件没问题后，删 junction 并把数据搬回原位
    var undo = ev.target.closest('button.pr-undo');
    if(undo){
      if(propRunning || propPreparing) return;
      var ui = parseInt(undo.dataset.i, 10);
      var uit = (propData && propData.items) ? propData.items[ui] : null;
      var undoRoot = uit && propCompletedMigrations.get(uit);
      if(!uit || !uit.src || !undoRoot) return;
      var undoProposal = propData;
      propRunning = true;
      aiChEl('prop-close').disabled = true;
      updateRunBtn();
      undo.disabled = true;
      prSt(ui,'run',dlText('⟳ 撤销迁移中…'));
      window.__migHandler = function(ev){
        var pct = ev.bytes_total>0 ? Math.round(ev.bytes_done/ev.bytes_total*100) : 100;
        if(ev.stage==='copy'||ev.stage==='verify'||ev.stage==='switch'){
          var ph = ev.stage==='copy'?dlText('回移'):(ev.stage==='verify'?dlText('校验'):dlText('恢复目录'));
          prSt(ui,'run',dlText('⟳ 撤销·')+ph+'… '+pct+'%'+(ev.current?' · '+ev.current:''));
          return;
        }
        propRunning = false;
        aiChEl('prop-close').disabled = false;
        window.__migHandler = null;
        if(ev.stage==='done'){
          var warning = ev.message && ev.message.startsWith('操作完成，请检查残留目录：');
          prSt(ui,'ok',warning ? dlNativeText(ev.message) : dlText('↩ 撤销完成：数据已回到原位（目标侧已清理）'));
          resultsPush(undoProposal.id, {src:uit.src, ok:true, action:'undo'});
          if(feed.scanRefresh){ feed.scanRefresh(uit.src); feed.scanRefresh(undoRoot); }
          return;
        }
        var m2 = dlNativeText(ev.message || ev.stage);
        if(ev.locked && ev.locked.length) m2 += '（'+ev.locked.length+dlText(' 个文件被占用）');
        prSt(ui,'err',(ev.stage==='aborted'?'⏹ ':'⛔ ')+m2);
        resultsPush(undoProposal.id, {src:uit.src, ok:false, error:'撤销：'+m2});
        undo.disabled = false;
        aiChEl('pr-st-'+ui).appendChild(undo);
      };
      feed.migrateUndo(uit.src, undoRoot);
      return;
    }
    var rc = ev.target.closest('button.pr-recycle');
    if(rc){
      if(propRunning || propPreparing) return;
      // 多选：勾选了几个清理项就一并移入回收站（含被点的这行）；一个都没勾才退回只处理本行。
      // 之前只传被点这一行的 src，多选状态下其余勾选项被静默忽略——这就是「点了没反应」的根因。
      var clicked = parseInt(rc.dataset.i, 10);
      var cbs = document.querySelectorAll('#prop-list .pr-cb');
      var idxs = [], srcs = [], btns = [], seen = {};
      function collect(idx){
        if(idx==null || seen[idx]) return;
        var item = (propData && propData.items) ? propData.items[idx] : null;
        if(!item || !item.src || (item.action||'note')!=='cleanup') return;
        seen[idx] = true; idxs.push(idx);
        srcs.push(propPermOn() ? permanentDeleteSource.get(item) ?? item.src : item.src);
        var b = document.querySelector('.pr-recycle[data-i="'+idx+'"]');
        if(b) b.disabled = true;
        btns.push(b);
      }
      for(var c=0;c<cbs.length;c++){
        if(cbs[c].checked) collect(parseInt(cbs[c].dataset.i,10));
      }
      collect(clicked);
      if(!idxs.length) return;
      // 「直接删除」开关打开：这些勾选项改为永久删除，且必须先过二次确认
      if(propPermOn()){
        askPermDelete(idxs, srcs, function(){ runPermDeleteBatch(idxs, srcs, btns); });
        return;
      }
      runRecycleBatch(idxs, srcs, btns);
    }
  });
})();

// 轻量结果追加：行级操作（回收站/撤销）即时回写——前端累积，整包发送（Rust 侧整包替换）
var propResults = [];
function resultsPush(id, item){
  propResults.push(item);
  if(feed.aiProposalResult) feed.aiProposalResult(id, propData.status, propResults);
}

// 浏览器模式 / 调试入口：模拟一条 AI 提案（与 POST /api/proposal 的 payload 同构）
window.__testProposal = function(p){ if(!p.status) p.status = 'pending'; showProposal(p); };
