/* DiskLens 应用内更新 —— tauri-plugin-updater 封装。
   双源检查（服务器 latest.json 优先，GitHub Releases 回退，endpoints 见 tauri.conf.json）：
   - 启动后静默检查一次，失败/无更新完全不打扰
   - 设置内手动检查，结果留在更新分组
   - 发现新版本 → 对话框展示版本号与更新说明 → 下载进度 → 完成重启
   仅启用更新的桌面构建连接更新源。 */

(function () {
  var tauri = window.__TAURI__;
  var unavailable = document.querySelector('meta[name="disklens-handtest"]')
    ? '此手测版本已停用正式更新'
    : !tauri?.updater?.check ? '浏览器模式无法检查更新' : '';
  var checking = false;
  var installing = false;
  var status = unavailable || '尚未检查更新';
  var checkError = '';
  var available = null;
  var announcedVersion = '';
  var stage = '';
  var installError = '';

  function $(id) { return document.getElementById(id); }

  function renderStatus() {
    var text = checking ? dlText('正在检查更新…') : dlText(status) + checkError;
    if (!checking && status === '可更新至') text += ' v' + available.version;
    $('settings-update-status').textContent = text;
    $('settings-update-status').classList.toggle('has-error', !checking && !!checkError);
    $('upd-btn').setAttribute('aria-disabled', String(checking));
    $('upd-details').hidden = !available;
  }

  async function checkForUpdate(manual) {
    if (unavailable || checking || installing || $('upd').open) return;
    checking = true;
    renderStatus();
    try {
      var update = await tauri.updater.check({ timeout: 15000 });
      // Release the previous updater resource when it is superseded.
      var previous = available;
      available = update;
      if (previous?.close) previous.close().catch(function () {});
      checkError = '';
      status = update ? '可更新至' : '已是最新版本';
      if (update && (manual ? $('settings').open : !$('settings').open && announcedVersion !== update.version)) {
        diagLog('info', '发现新版本 v' + update.version + '（current=' + update.currentVersion + '）');
        showUpdate(update);
      }
    } catch (e) {
      status = '检查更新失败：';
      checkError = String(e).slice(0, 120);
    } finally {
      checking = false;
      renderStatus();
    }
  }

  function setStage(value) {
    stage = value;
    $('upd-stage').textContent = dlText(stage);
  }

  function showUpdate(update) {
    announcedVersion = update.version;
    $('upd-ver').textContent = 'v' + update.version;
    var notes = (update.body || '').trim();
    $('upd-notes').textContent = notes || dlText('性能优化与问题修复。');
    $('upd-prog').style.display = 'none';
    $('upd-actions').style.display = 'flex';
    $('upd-later').style.display = '';
    $('upd-err').style.display = 'none';
    $('upd').showModal();

    $('upd-go').onclick = function () {
      if (installing) return;
      installing = true;
      $('upd-actions').style.display = 'none';
      $('upd-prog').style.display = '';
      setStage('下载中…');
      $('upd-fill').style.width = '0';
      delete $('upd-fill').dataset.total;
      update.downloadAndInstall(function (ev) {
        if (ev.event === 'Started' && ev.data.contentLength) {
          $('upd-fill').dataset.total = ev.data.contentLength;
        } else if (ev.event === 'Progress') {
          var total = Number($('upd-fill').dataset.total || 0);
          var cur = parseFloat($('upd-fill').style.width || '0');
          // Progress 只给增量，用「本次会话已收字节占比」近似推进（无总量时按次数步进）
          var next = total > 0 ? Math.min(99, cur + 100 * ev.data.chunkLength / total) : Math.min(99, cur + 1.5);
          $('upd-fill').style.width = next.toFixed(1) + '%';
        } else if (ev.event === 'Finished') {
          setStage('安装中…（完成后自动重启）');
          $('upd-fill').style.width = '100%';
        }
      }).then(function () {
        setStage('更新完成，正在重启…');
        diagLog('info', '更新下载完成，重启安装');
        // 自定义重启：新进程带 --no-focus，窗口回来时不抢用户正在用的前台应用
        window.__TAURI__.core.invoke('relaunch_no_focus').catch(function () {
          window.__TAURI__.process.relaunch().catch(function () {});
        });
      }).catch(function (e) {
        installing = false;
        setStage('');
        $('upd-prog').style.display = 'none';
        $('upd-actions').style.display = 'flex';
        installError = String(e).slice(0, 120);
        $('upd-err').textContent = dlText('更新失败：') + installError;
        $('upd-err').style.display = '';
        diagLog('error', '更新安装失败: ' + String(e).slice(0, 300));
      });
    };
  }

  /* ===== 启动 ===== */
  window.addEventListener('DOMContentLoaded', function () {
    if (tauri?.app?.getVersion) {
      tauri.app.getVersion().then(function (version) {
        if (version) $('settings-version').textContent = 'v' + version;
      }).catch(function () {});
    }
    $('upd-btn').disabled = !!unavailable;
    renderStatus();
    document.addEventListener('disklens-language-change', function () {
      renderStatus();
      if (!$('upd').open) return;
      $('upd-notes').textContent = (available.body || '').trim() || dlText('性能优化与问题修复。');
      setStage(stage);
      $('upd-err').textContent = dlText('更新失败：') + installError;
    });
    if (unavailable) return;

    $('upd-btn').addEventListener('click', function () { checkForUpdate(true); });
    $('upd-details').addEventListener('click', function () {
      if (available && !checking) showUpdate(available);
    });
    function closeDialog() { if (!installing) $('upd').close(); }
    $('upd-close').addEventListener('click', closeDialog);
    $('upd-later').addEventListener('click', closeDialog);
    $('upd').addEventListener('cancel', function (event) {
      if (installing) event.preventDefault();
    });

    // 启动静默检查：等首屏与扫描界面就绪后再查，失败静默
    setTimeout(function () { checkForUpdate(false); }, 5000);
    // 周期静默检查：每 4 小时一次，长开挂机的会话也能收到新版提醒（只弹窗提示，绝不静默安装）
    setInterval(function () { checkForUpdate(false); }, 4 * 60 * 60 * 1000);
  });
})();
