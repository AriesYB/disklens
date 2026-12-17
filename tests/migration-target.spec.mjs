import { test, expect } from '@playwright/test';

const defaultRoot = 'D:\\DiskLens Moves';
const overrideRoot = 'E:\\Special Moves';
const builtInRoot = 'D:\\';
const items = [
  { action: 'migrate', src: 'C:\\Caches\\one', dest_root: 'F:\\old' },
  { action: 'migrate', src: 'C:\\Caches\\two' },
];

async function mockNative(page) {
  await page.evaluate(() => {
    window.calls = [];
    window.volumes = [{ mount: 'D:\\', fs: 'NTFS' }];
    window.__TAURI__ = {
      dialog: { open: async () => window.selectedFolder },
      core: { invoke: async (command, args) => {
        if (command === 'list_volumes') return window.volumes;
        if (command === 'list_child_dirs') {
          const listing = window.__mockChildDirs ? window.__mockChildDirs(args.path) : { dirs: [] };
          return { path: args.path, dirs: listing.dirs || [], truncated: false, error: listing.error || null };
        }
        if (command === 'create_dir') {
          return window.__createDirOk
            ? args.parent.replace(/\\+$/, '') + '\\' + args.name
            : Promise.reject(window.__createDirError || 'denied');
        }
        window.calls.push({ command, ...args });
        if (command === 'migrate_check') {
          return {
            ok: !window.blockMove,
            dest_path: window.checkedPath || args.destRoot.replace(/\\+$/, '') + '\\' + args.src.split('\\').pop(),
            blockers: window.blockMove ? [window.blockMove] : [],
          };
        }
        if (command === 'migrate_start' || command === 'migrate_undo') {
          setTimeout(() => window.__migHandler({ stage: 'done' }), 0);
        }
      } },
    };
    for (const method of ['listVolumes', 'migrateCheck', 'migrateStart', 'migrateUndo', 'listChildDirs', 'createDir']) {
      feed[method] = TauriFeed.prototype[method];
    }
  });
}

test('default destination persists, one-off replacement uses exact confirmed IPC paths and undo', async ({ page }) => {
  await page.goto('/');
  await mockNative(page);
  await page.evaluate(folder => { window.selectedFolder = folder; }, defaultRoot);
  await page.locator('#settings-open').click();
  await page.locator('#migration-default-pick').click();
  await expect(page.locator('#migration-default-path')).toHaveText(defaultRoot);

  await page.reload();
  await mockNative(page);
  await page.locator('#settings-open').click();
  await expect(page.locator('#migration-default-path')).toHaveText(defaultRoot);
  await page.locator('#settings-close').click();
  await page.evaluate(items => window.__testProposal({ id: 'batch', items }), items);
  await expect(page.locator('.pr-target .dest')).toHaveText([defaultRoot + '\\one', defaultRoot + '\\two']);

  await page.evaluate(folder => { window.selectedFolder = folder; }, overrideRoot);
  await page.locator('.pr-target-pick').first().click();
  await expect(page.locator('.pr-target .dest')).toHaveText([overrideRoot + '\\one', defaultRoot + '\\two']);
  expect(await page.evaluate(() => localStorage.getItem('disklens.migration.defaultRoot'))).toBe(defaultRoot);
  let confirmation;
  page.once('dialog', async dialog => { confirmation = dialog.message(); await dialog.accept(); });
  await page.locator('#prop-run').click();
  await expect(page.locator('.pr-undo')).toHaveCount(2);
  await expect(page.locator('.pr-target-label')).toHaveText(['已执行目标', '已执行目标']);
  expect(confirmation).toContain(overrideRoot + '\\one');
  expect(confirmation).toContain(defaultRoot + '\\two');
  await page.locator('.pr-undo').first().click();
  await expect(page.locator('#pr-st-0')).toContainText('撤销完成');
  expect(await page.evaluate(() => window.calls)).toEqual([
    { command: 'migrate_check', src: items[0].src, destRoot: overrideRoot },
    { command: 'migrate_check', src: items[1].src, destRoot: defaultRoot },
    { command: 'migrate_start', src: items[0].src, destRoot: overrideRoot },
    { command: 'migrate_start', src: items[1].src, destRoot: defaultRoot },
    { command: 'migrate_undo', src: items[0].src, destRoot: overrideRoot },
  ]);
});

test('built-in root is shown in both languages and used for native preflight and confirmation', async ({ page }) => {
  await page.goto('/');
  await mockNative(page);
  await page.locator('#settings-open').click();
  await expect(page.locator('#migration-default-path')).toHaveText(builtInRoot);
  await expect(page.locator('#migration-default-source')).toHaveText('内置默认');
  await expect(page.locator('#migration-default-clear')).toBeDisabled();
  await page.locator('#app-language').selectOption('en');
  await expect(page.locator('#migration-default-source')).toHaveText('Built-in default');
  await page.keyboard.press('Escape');
  await page.evaluate(item => window.__testProposal({ id: 'built-in', items: [item] }), items[1]);
  await expect(page.locator('.pr-target-label')).toHaveText('Built-in default');
  await expect(page.locator('.pr-target .dest')).toHaveText(builtInRoot + 'two');
  expect(await page.evaluate(() => window.calls)).toEqual([]);

  await page.evaluate(() => { window.checkedPath = 'E:\\unexpected\\two'; });
  await page.locator('#prop-run').click();
  await expect(page.locator('#pr-st-0')).toContainText('checked destination differs');
  await page.evaluate(() => { window.checkedPath = ''; });
  let confirmation;
  page.once('dialog', async dialog => { confirmation = dialog.message(); await dialog.accept(); });
  await page.locator('#prop-run').click();
  await expect(page.locator('.pr-undo')).toHaveCount(1);
  expect(confirmation).toContain(builtInRoot + 'two');
  expect(await page.evaluate(() => window.calls)).toEqual([
    { command: 'migrate_check', src: items[1].src, destRoot: builtInRoot },
    { command: 'migrate_check', src: items[1].src, destRoot: builtInRoot },
    { command: 'migrate_start', src: items[1].src, destRoot: builtInRoot },
  ]);
});

test('built-in drive selector retargets proposals and persists', async ({ page }) => {
  await page.goto('/');
  await mockNative(page);
  await page.evaluate(() => {
    window.volumes = [{ mount: 'D:\\', fs: 'NTFS', free_bytes: 1 }, { mount: 'E:\\', fs: 'NTFS', free_bytes: 2 }];
  });
  await page.locator('#settings-open').click();
  const drive = page.locator('#migration-default-drive');
  await expect(drive).toHaveValue('D');
  await expect(drive.locator('option')).toHaveText(['D:\\  NTFS  剩余 1 B', 'E:\\  NTFS  剩余 2 B']);
  await drive.selectOption('E');
  await expect(page.locator('#migration-default-path')).toHaveText('E:\\');
  await expect(page.locator('#migration-default-source')).toHaveText('内置默认');
  await page.keyboard.press('Escape');
  await page.evaluate(item => window.__testProposal({ id: 'drive', items: [item] }), items[1]);
  await expect(page.locator('.pr-target .dest')).toHaveText('E:\\two');
  await page.locator('#prop-close').click();
  await page.reload();
  await mockNative(page);
  await page.evaluate(() => {
    window.volumes = [{ mount: 'D:\\', fs: 'NTFS', free_bytes: 1 }, { mount: 'E:\\', fs: 'NTFS', free_bytes: 2 }];
  });
  await page.locator('#settings-open').click();
  await expect(page.locator('#migration-default-drive')).toHaveValue('E');
  await expect(page.locator('#migration-default-path')).toHaveText('E:\\');
  await page.locator('#migration-default-drive').selectOption('D');
  await expect(page.locator('#migration-default-path')).toHaveText('D:\\');
  expect(await page.evaluate(() => localStorage.getItem('disklens.migration.builtInDrive'))).toBe('D');
  // 用户自定义完整路径仍优先于内置默认盘
  await page.evaluate(folder => { window.selectedFolder = folder; }, defaultRoot);
  await page.locator('#migration-default-pick').click();
  await expect(page.locator('#migration-default-source')).toHaveText('用户设置');
  await expect(page.locator('#migration-default-path')).toHaveText(defaultRoot);
  await page.locator('#migration-default-clear').click();
  await expect(page.locator('#migration-default-path')).toHaveText('D:\\');
});

test('missing or unsupported built-in drive is shown and a failed preflight keeps the target editable', async ({ page }) => {
  await page.goto('/');
  await mockNative(page);
  await page.evaluate(() => {
    window.volumes = [{ mount: 'C:\\', fs: 'NTFS' }];
    window.blockMove = '无法访问目录 D:\\：test';
  });
  await page.locator('#settings-open').click();
  await expect(page.locator('#migration-default-availability')).toContainText('未检测到内置目标卷');
  await page.keyboard.press('Escape');
  await page.evaluate(item => window.__testProposal({ id: 'single', items: [item] }), items[1]);
  await expect(page.locator('.pr-target-availability')).toContainText('未检测到内置目标卷');
  await expect(page.locator('.pr-target .dest')).toHaveText(builtInRoot + 'two');
  await page.locator('#prop-run').click();
  await expect(page.locator('#pr-st-0')).toContainText('无法访问目录');
  expect(await page.evaluate(() => window.calls)).toEqual([
    { command: 'migrate_check', src: items[1].src, destRoot: builtInRoot },
  ]);
  await page.evaluate(folder => {
    window.selectedFolder = folder;
    window.blockMove = '目标位置已存在：test';
  }, overrideRoot);
  await page.locator('.pr-target-pick').click();
  await expect(page.locator('.pr-target .dest')).toHaveText(overrideRoot + '\\two');
  await expect(page.locator('.pr-target-availability')).toBeEmpty();
  await page.locator('#prop-run').click();
  await expect(page.locator('#pr-st-0')).toContainText('目标位置已存在');
  await page.evaluate(() => { window.blockMove = false; });
  page.once('dialog', dialog => dialog.dismiss());
  await page.locator('#prop-run').click();
  await expect(page.locator('#prop-run')).toBeEnabled();
  expect(await page.evaluate(() => window.calls.map(call => call.command))).toEqual(['migrate_check', 'migrate_check', 'migrate_check']);
  await page.evaluate(() => { window.volumes = [{ mount: 'D:\\', fs: 'exFAT' }]; });
  await page.locator('.pr-target-reset').click();
  await expect(page.locator('.pr-target .dest')).toHaveText(builtInRoot + 'two');
  await expect(page.locator('.pr-target-availability')).toContainText('不是 NTFS');
});

test('legacy proposal fallback is shown and used after clearing the global default', async ({ page }) => {
  await page.goto('/');
  await mockNative(page);
  await page.evaluate(() => localStorage.setItem('disklens.migration.defaultRoot', 'D:\\Chosen'));
  await page.evaluate(item => {
    window.__testProposal({ id: 'legacy', items: [{ ...item, dest_root: ' F:/old ' }] });
  }, items[0]);
  await expect(page.locator('.pr-target-label')).toHaveText('用户设置');
  await page.locator('#prop-close').click();
  await page.locator('#settings-open').click();
  await expect(page.locator('#migration-default-source')).toHaveText('用户设置');
  await page.locator('#migration-default-clear').click();
  await expect(page.locator('#migration-default-path')).toHaveText(builtInRoot);
  await expect(page.locator('#migration-default-source')).toHaveText('内置默认');
  await page.keyboard.press('Escape');
  await page.locator('#prop-fab').click();
  await expect(page.locator('.pr-target-label')).toHaveText('提案提供的回退目标');
  await expect(page.locator('.pr-target .dest')).toHaveText('F:\\old\\one');
  let confirmation;
  page.once('dialog', async dialog => { confirmation = dialog.message(); await dialog.accept(); });
  await page.locator('#prop-run').click();
  await expect(page.locator('.pr-undo')).toHaveCount(1);
  expect(confirmation).toContain('F:\\old\\one');
  expect(await page.evaluate(() => window.calls.map(call => call.destRoot))).toEqual(['F:\\old', 'F:\\old']);
});

test('settings browse dropdown sets the target with visible feedback and can create a folder', async ({ page }) => {
  await page.goto('/');
  await mockNative(page);
  await page.evaluate(() => {
    window.volumes = [{ mount: 'D:\\', fs: 'NTFS' }];
    window.__createDirOk = true;
    window.__mockChildDirs = () => ({ dirs: [{ name: 'Moves', path: 'D:\\Moves' }, { name: 'Games', path: 'D:\\Games' }] });
  });
  await page.locator('#settings-open').click();
  await page.locator('#migration-default-browse').click();
  await expect(page.locator('#dir-dropdown')).toBeVisible();
  await expect(page.locator('#dir-dd-list .dir-dd-item')).toHaveText(['📁 Moves', '📁 Games']);
  // 选中下拉子目录 → 设为默认目标 + 可见成功回显
  await page.locator('#dir-dd-list .dir-dd-item', { hasText: 'Moves' }).click();
  await expect(page.locator('#dir-dropdown')).toBeHidden();
  await expect(page.locator('#migration-default-path')).toHaveText('D:\\Moves');
  await expect(page.locator('#migration-default-source')).toHaveText('用户设置');
  await expect(page.locator('#migration-settings-status')).toHaveText('已设为默认目标：D:\\Moves');
  // 新建文件夹 → 创建后选中，成功回显
  await page.locator('#migration-default-browse').click();
  await expect(page.locator('#dir-dropdown')).toBeVisible();
  await page.locator('#dir-dd-create-open').click();
  await page.locator('#dir-dd-create-name').fill('NewMove');
  await page.locator('#dir-dd-create-confirm').click();
  await expect(page.locator('#migration-default-path')).toHaveText('D:\\Moves\\NewMove');
  await expect(page.locator('#migration-settings-status')).toHaveText('已设为默认目标：D:\\Moves\\NewMove');
  // 非法字符：在输入行内就地报错，不创建、不关闭下拉
  await page.locator('#migration-default-browse').click();
  await page.locator('#dir-dd-create-open').click();
  await page.locator('#dir-dd-create-name').fill('bad<name');
  await page.locator('#dir-dd-create-confirm').click();
  await expect(page.locator('#dir-dd-status')).toContainText('非法字符');
  await expect(page.locator('#dir-dropdown')).toBeVisible();
  // 后端拒绝（重名/无权限）→ 下拉内可见错误
  await page.evaluate(() => { window.__createDirOk = false; window.__createDirError = '同名文件夹已存在'; });
  await page.locator('#dir-dd-create-name').fill('NewMove');
  await page.locator('#dir-dd-create-confirm').click();
  await expect(page.locator('#dir-dd-status')).toContainText('同名文件夹已存在');
  await expect(page.locator('#migration-default-path')).toHaveText('D:\\Moves\\NewMove');
  await page.locator('#dir-dd-create-cancel').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('#dir-dropdown')).toBeHidden();
  // 失败的默认目标设置（非本地盘路径）→ 明确失败回显
  await page.evaluate(() => { window.selectedFolder = 'not-a-drive'; });
  await page.locator('#migration-default-pick').click();
  await expect(page.locator('#migration-settings-status')).toContainText('无法设置迁移目标');
  await expect(page.locator('#migration-default-path')).toHaveText('D:\\Moves\\NewMove');
});
