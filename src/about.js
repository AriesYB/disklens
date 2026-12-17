(function () {
  var TAURI = !!window.__TAURI__;
  var URLS = {
    github: 'https://github.com/AriesYB/disklens',
    issues: 'https://github.com/AriesYB/disklens/issues',
    feedback: 'https://ikanp.top/api/feedback/disklens',
    site:   'https://ikanp.top'
  };

  function $(id) { return document.getElementById(id); }
  function localizedSite() {
    var slug = diskLensLanguages[diskLensLanguage].slug;
    return URLS.site + (slug ? '/' + slug : '') + '/';
  }
  function openUrl(url) {
    try {
      if (TAURI && window.__TAURI__.opener && window.__TAURI__.opener.openUrl) {
        window.__TAURI__.opener.openUrl(url);
        return;
      }
    } catch (e) {}
    window.open(url, '_blank', 'noopener');
  }
  var report = null;
  var statusMessage = '';
  function diagnosticStatus(message) {
    statusMessage = message || '';
    $('diagnostics-status').textContent = dlText(statusMessage);
  }

  var diagnosticEventZh = {
    "INFO  Desktop session started": "信息  桌面会话启动",
    "INFO  Desktop session exited normally": "信息  桌面会话正常退出",
    "INFO  Scan started": "信息  开始扫描",
    "INFO  Scan completed": "信息  扫描完成",
    "ERROR Scan failed or stopped": "错误  扫描失败或停止",
    "INFO  Scan data evicted at memory limit": "信息  达到内存上限，已清除旧扫描数据",
    "INFO  AI proposal received": "信息  收到 AI 提案",
    "INFO  AI proposal reopened": "信息  重新打开 AI 提案",
    "ERROR Migration preflight blocked the move": "错误  迁移预检未通过",
    "INFO  Migration started": "信息  开始迁移",
    "INFO  Migration completed": "信息  迁移完成",
    "ERROR Migration failed": "错误  迁移失败",
    "INFO  Migration or undo stopped": "信息  迁移或撤销已停止",
    "INFO  Migration undo started": "信息  开始撤销迁移",
    "INFO  Migration undo completed": "信息  撤销迁移完成",
    "ERROR Migration undo failed": "错误  撤销迁移失败",
    "ERROR Application operation reported an error": "错误  应用操作失败",
    "ERROR Uncaught JavaScript error": "错误  未捕获的 JavaScript 异常",
    "ERROR Unhandled promise rejection": "错误  未处理的 Promise 拒绝",
    "WARN  Previous session ended unexpectedly": "警告  上次会话异常退出",
    "ERROR Rust panic": "错误  Rust panic"
  };
  function eventLabel(event) {
    return diskLensLanguage.startsWith("zh") ? diagnosticEventZh[event] || event : event;
  }

  function formatSession(title, session) {
    var statuses = {
      missing: '日志文件缺失',
      unreadable: '日志文件无法读取',
      empty: '没有可分享的事件',
    };
    var lines = [dlText(title)];
    if (session.status === 'ok') {
      if (session.truncated) lines.push(dlText('仅显示最近的日志'));
      lines.push(...session.events.map(event => {
        var end = event.indexOf('] ');
        return end < 0 ? eventLabel(event) : event.slice(0, end + 2) + eventLabel(event.slice(end + 2));
      }));
    } else {
      lines.push(dlText(statuses[session.status] || statuses.unreadable));
    }
    return lines.join('\n');
  }

  function renderReport() {
    var d = report;
    $('diagnostics-text').value = d ? [
      dlText('DiskLens 诊断报告') + ' · v' + d.version + ' · ' + d.os,
      formatSession('当前会话', d.current),
      formatSession(d.lastAbnormal ? '上次会话（异常退出）' : '上次会话', d.previous),
    ].join('\n\n') : '';
    $('diagnostics-copy').disabled = !d;
    $('diagnostics-save').disabled = !d;
    diagnosticStatus(statusMessage);
  }

  function readDiagnostics() {
    var button = $('diagnostics-read');
    $('diagnostics-preview').hidden = false;
    button.disabled = true;
    report = null;
    diagnosticStatus('正在读取日志…');
    renderReport();
    feed.diagReport(function (value) {
      report = value && value.current && value.previous ? value : null;
      button.disabled = false;
      diagnosticStatus(report ? '' : '无法读取本机诊断');
      renderReport();
      if ($('settings').open && document.activeElement === document.body) button.focus();
    });
  }

  // 收起诊断预览并回到「查看诊断」入口，保证键盘可达（Esc 同效）
  function closeDiagnostics() {
    var preview = $('diagnostics-preview');
    if (preview.hidden) return false;
    preview.hidden = true;
    var opener = $('diagnostics-read');
    if ($('settings').open) opener.focus();
    return true;
  }

  async function exportDiagnostics() {
    var button = $('diagnostics-save');
    button.disabled = true;
    var contents = $('diagnostics-text').value;
    try {
      var path = await window.__TAURI__.dialog.save({
        defaultPath: 'DiskLens-diagnostics.txt',
        filters: [{ name: 'Text', extensions: ['txt'] }],
      });
      if (!path) return;
      await window.__TAURI__.core.invoke('save_text_file', { path: path, contents: contents });
      diagnosticStatus('已导出诊断报告');
    } catch (_) {
      diagnosticStatus('无法导出诊断报告');
    } finally {
      button.disabled = !report;
      if ($('settings').open && document.activeElement === document.body) button.focus();
    }
  }

  async function submitFeedback(event) {
    event.preventDefault();
    var form = $('feedback-form');
    var fields = $('feedback-fields');
    var submit = $('feedback-submit');
    var status = $('feedback-status');
    if (submit.disabled) return;
    var text = $('feedback-text').value.trim();
    if (!text) {
      status.textContent = dlText('请填写反馈内容。');
      $('feedback-text').focus();
      return;
    }
    var payload = {
      type: $('feedback-type').value,
      text: text,
      contact: $('feedback-contact').value.trim(),
      version: $('settings-version').textContent.replace(/^v|^—$/g, ''),
    };
    fields.disabled = submit.disabled = true;
    $('feedback-copy-preview').hidden = true;
    $('feedback-copy-text').value = '';
    status.textContent = dlText('正在提交…');
    var controller = new AbortController();
    var timeout = setTimeout(function () { controller.abort(); }, 10000);
    try {
      var response = await fetch(URLS.feedback, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
        redirect: 'error',
      });
      if (!response.ok) throw new Error(response.status === 429 ? 'rate-limit' : 'server');
      var result = await response.json();
      if (result.ok !== true || typeof result.id !== 'string') throw new Error('server');
      form.reset();
      status.textContent = dlText('反馈已提交。编号 ') + result.id;
    } catch (error) {
      clearTimeout(timeout);
      var kind = { bug: dlText('问题'), suggest: dlText('建议'), other: dlText('其他') }[payload.type];
      var copy = ['DiskLens v' + payload.version + ' · ' + kind, payload.text];
      if (payload.contact) copy.push(dlText('联系方式：') + payload.contact);
      var copyText = copy.join('\n\n');
      var copied = await copyPath(copyText, null);
      status.textContent = (error.message === 'rate-limit' ? dlText('提交太频繁，请稍后再试。') : dlText('未收到提交确认。')) +
        (copied ? dlText('已复制反馈内容。') : dlText('可手动复制下方内容。'));
      if (!copied) {
        $('feedback-copy-text').value = copyText;
        $('feedback-copy-preview').hidden = false;
      }
    } finally {
      clearTimeout(timeout);
      fields.disabled = submit.disabled = false;
    }
  }

  window.addEventListener('DOMContentLoaded', function () {
    $('about-home').addEventListener('click', () => openUrl(localizedSite() + 'disklens/'));
    $('about-github').addEventListener('click', () => openUrl(URLS.github));
    $('about-issues').addEventListener('click', () => openUrl(URLS.issues));
    $('feedback-form').addEventListener('submit', submitFeedback);
    $('diagnostics-read').addEventListener('click', readDiagnostics);
    $('diagnostics-close').addEventListener('click', closeDiagnostics);
    // Esc 收起诊断预览（焦点在预览内时优先），否则交给设置弹窗自身关闭
    $('settings').addEventListener('keydown', function (event) {
      if (event.key !== 'Escape' || $('diagnostics-preview').hidden) return;
      var box = $('diagnostics-preview');
      if (!(event.target === box || box.contains(event.target))) return;
      event.stopPropagation();
      event.preventDefault();
      closeDiagnostics();
    });
    $('diagnostics-save').addEventListener('click', exportDiagnostics);
    $('diagnostics-copy').addEventListener('click', async function () {
      var copied = await copyPath($('diagnostics-text').value, null);
      diagnosticStatus(copied ? '已复制诊断报告' : '复制诊断报告失败');
    });
    document.addEventListener('disklens-language-change', renderReport);
  });
})();
