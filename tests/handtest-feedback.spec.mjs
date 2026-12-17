import { test, expect } from '@playwright/test';

const items = [
  { action: 'migrate', src: 'C:\\Caches\\one' },
  { action: 'migrate', src: 'C:\\Caches\\two' },
];

async function mockNative(page) {
  await page.evaluate(() => {
    window.volumes = [
      { mount: 'D:\\', fs: 'NTFS' },
      { mount: 'E:\\', fs: 'NTFS' },
    ];
    window.calls = [];
    window.childDirs = {
      path: 'E:\\',
      dirs: [
        { name: 'Games', path: 'E:\\Games' },
        { name: 'Caches', path: 'E:\\Caches' },
        { name: 'CursorExtensions', path: 'E:\\CursorExtensions' },
      ],
      truncated: false,
    };
    window.__TAURI__ = {
      dialog: { open: async () => window.selectedFolder },
      core: { invoke: async (command, args) => {
        if (command === 'list_volumes') return window.volumes;
        if (command === 'list_child_dirs') return window.childDirs;
        window.calls.push({ command, ...args });
        if (command === 'migrate_check') {
          return { ok: true, dest_path: args.destRoot.replace(/\\+$/, '') + '\\' + args.src.split('\\').pop(), blockers: [] };
        }
        if (command === 'migrate_start' || command === 'migrate_undo') {
          setTimeout(() => window.__migHandler({ stage: 'done' }), 0);
        }
        return null;
      } },
    };
    for (const method of ['listVolumes', 'listChildDirs', 'migrateCheck', 'migrateStart', 'migrateUndo']) {
      feed[method] = TauriFeed.prototype[method];
    }
  });
}

test('诊断预览可关闭：关闭按钮与 Esc 均收起并保持可再次打开', async ({ page }) => {
  await page.addInitScript(() => {
    window.__TAURI__ = {
      app: { getVersion: async () => '1.4.3' },
      event: { listen: async () => () => {} },
      core: { invoke: async (command) => {
        if (command === 'diag_report') return {
          version: '1.4.3', os: 'windows x86_64',
          previous: { status: 'missing' },
          current: { status: 'ok', events: ['INFO Scan started'] },
        };
        return null;
      } },
    };
  });
  await page.goto('/');
  await page.locator('#settings-open').click();
  await page.locator('#feedback-details > summary').click();
  const preview = page.locator('#diagnostics-preview');
  await expect(preview).toBeHidden();
  await page.locator('#diagnostics-read').click();
  await expect(preview).toBeVisible();
  await page.locator('#diagnostics-close').click();
  await expect(preview).toBeHidden();
  // 可再次打开，再用 Esc 收起
  await page.locator('#diagnostics-read').click();
  await expect(preview).toBeVisible();
  await page.locator('#diagnostics-text').press('Escape');
  await expect(preview).toBeHidden();
});

test('设置「浏览子目录」下拉列出子目录并支持模糊匹配选中', async ({ page }) => {
  await page.goto('/');
  await mockNative(page);
  await page.locator('#settings-open').click();
  await page.locator('#migration-default-drive').selectOption('E');
  await page.locator('#migration-default-browse').click();
  await expect(page.locator('#dir-dropdown')).toBeVisible();
  await expect(page.locator('#dir-dd-list .dir-dd-item')).toHaveCount(3);
  await page.locator('#dir-dd-filter').click();
  await page.locator('#dir-dd-filter').pressSequentially('cur');
  await expect(page.locator('#dir-dd-list .dir-dd-item')).toHaveCount(1);
  await page.locator('#dir-dd-list .dir-dd-item').first().click();
  await expect(page.locator('#dir-dropdown')).toBeHidden();
  await expect(page.locator('#migration-default-path')).toHaveText('E:\\CursorExtensions');
  await expect(page.locator('#migration-default-source')).toHaveText('用户设置');
});

test('提案弹窗批量改选盘符使全部迁移项默认指向新盘', async ({ page }) => {
  await page.goto('/');
  await mockNative(page);
  await page.evaluate((data) => window.__testProposal(data), { id: 'p1', scope: 'C:\\', status: 'pending', items });
  await page.locator('#prop-fab').click();
  const batch = page.locator('#prop-batch-drive');
  await expect(batch).toBeVisible();
  await expect(batch).toHaveValue('D');
  await expect(page.locator('#prop-list .pr-target .dest').first()).toContainText('D:');
  await batch.selectOption('E');
  await expect(batch).toHaveValue('E');
  await expect(page.locator('#prop-list .pr-target .dest').first()).toContainText('E:');
  await expect(page.locator('#prop-list .pr-target .pr-target-label').first()).toHaveText('批量改选盘符');
});

// 反馈一：提案批量执行——第一项成功、第二项失败；验证顶部常驻进度、失败后续跑、逐项成败标记保留
const mixedItems = [
  { action: 'migrate', src: 'C:\\Caches\\good' },
  { action: 'migrate', src: 'C:\\Caches\\bad' },
];

async function mockMixedNative(page) {
  await page.evaluate(() => {
    window.volumes = [{ mount: 'D:\\', fs: 'NTFS' }, { mount: 'E:\\', fs: 'NTFS' }];
    window.childDirs = { path: 'D:\\', dirs: [], truncated: false };
    window.__TAURI__ = {
      dialog: { open: async () => null },
      core: { invoke: async (command, args) => {
        if (command === 'list_volumes') return window.volumes;
        if (command === 'list_child_dirs') return window.childDirs;
        if (command === 'migrate_check') {
          return { ok: true, dest_path: args.destRoot.replace(/\\+$/, '') + '\\' + args.src.split('\\').pop(), blockers: [] };
        }
        if (command === 'migrate_start') {
          const src = args.src;
          setTimeout(() => {
            if (!window.__migHandler) return;
            if (src.endsWith('good')) {
              // 小目录：copy 阶段无字节推进（bytes_total=0），考验「阶段名+已用秒数」的可见性；
              // 停在 copy 阶段便于断言顶部常驻进度，之后由测试显式放行到 done
              window.__migHandler({ stage: 'copy', bytes_done: 0, bytes_total: 0, files_done: 0, files_total: 0, current: src });
              window.__goodRelease = () => window.__migHandler && window.__migHandler({ stage: 'done', message: '' });
            } else {
              window.__migHandler({ stage: 'error', message: '目标被占用', locked: ['a.dll'], bytes_done: 0, bytes_total: 0, files_done: 0, files_total: 0, current: '' });
            }
          }, 30);
        }
        return null;
      } },
    };
    for (const method of ['listVolumes', 'listChildDirs', 'migrateCheck', 'migrateStart', 'migrateUndo']) {
      feed[method] = TauriFeed.prototype[method];
    }
    window.confirm = () => true;
  });
}

test('提案批量执行：顶部常驻进度、失败后续跑、逐项成败标记与结束摘要一致且重开面板不丢', async ({ page }) => {
  await page.goto('/');
  await mockMixedNative(page);
  await page.evaluate((data) => window.__testProposal(data), { id: 'pm', scope: 'C:\\', status: 'pending', items: mixedItems });
  await page.locator('#prop-fab').click();
  await page.locator('#prop-run').click();

  // 执行期间顶部常驻进度：第 1/2 项 · 复制（小目录 copy 无字节推进时仍显示阶段名+已用秒数，不像卡住）
  const goodRow = page.locator('#pr-st-0');
  await expect(goodRow).toContainText('复制');
  await expect(page.locator('#prop-progress')).toContainText('第 1/2 项');
  await expect(page.locator('#prop-progress')).toContainText('已用');
  // 放行第一项到 done，整批继续
  await page.evaluate(() => window.__goodRelease && window.__goodRelease());

  // 失败项行级显示失败原因（含被占用提示）
  const badRow = page.locator('#pr-st-1');
  await expect(badRow).toContainText('目标被占用');
  await expect(badRow).toContainText('被占用');
  // 失败后继续处理后续项：成功项标记 ✓
  await expect(goodRow).toContainText('迁移完成');
  await expect(goodRow).toContainText('撤销迁移');
  // 结束摘要与行级标记一致：1 成功 · 1 失败
  await expect(page.locator('#prop-progress')).toContainText('1 成功');
  await expect(page.locator('#prop-progress')).toContainText('1 失败');

  // 重开面板（重渲染）后逐项成败标记不被清掉：重新以 pending 注入同一提案，
  // 触发 showProposal→renderProposal（重建 #prop-list）→restoreProposalMarks 回填标记
  await page.evaluate((data) => window.__testProposal(data), { id: 'pm', scope: 'C:\\', status: 'pending', items: mixedItems });
  await page.locator('#prop-fab').click();
  await expect(page.locator('#pr-st-0')).toContainText('迁移完成');
  await expect(page.locator('#pr-st-1')).toContainText('目标被占用');
  // 成功项重开面板后仍保留撤销入口
  await expect(page.locator('#pr-st-0 .pr-undo')).toBeVisible();
});

// 反馈二：目标盘符下拉与设置页既有 select 视觉一致（配色/边框/圆角/焦点态），且可正常改选
test('提案面板目标盘符下拉沿用设置页 select 视觉并支持改选', async ({ page }) => {
  await page.goto('/');
  await mockNative(page);
  await page.evaluate((data) => window.__testProposal(data), { id: 'pd', scope: 'C:\\', status: 'pending', items });
  await page.locator('#prop-fab').click();
  const batch = page.locator('#prop-batch-drive');
  await expect(batch).toBeVisible();

  // 视觉对齐设置页 #settings select：底色 / 边框随主题联动（默认浅色；深色偏好下同样一致）
  const styles = await page.evaluate(() => {
    const batch = getComputedStyle(document.getElementById('prop-batch-drive'));
    const settingsSel = getComputedStyle(document.getElementById('app-language'));
    return {
      bgMatch: batch.backgroundColor === settingsSel.backgroundColor,
      borderMatch: batch.borderColor === settingsSel.borderColor,
      radius: batch.borderRadius,
      schemeMatch: batch.colorScheme === getComputedStyle(document.documentElement).colorScheme,
    };
  });
  expect(styles.bgMatch).toBe(true);
  expect(styles.borderMatch).toBe(true);
  expect(styles.radius).toBe('10px');
  expect(styles.schemeMatch).toBe(true);

  // 焦点态：边框高亮为主色（随主题取 --accent；有 .15s 过渡，用自动重试断言）
  const accentColor = await page.evaluate(() => {
    const probe = document.createElement('span');
    probe.style.borderColor = 'var(--accent)';
    document.body.appendChild(probe);
    const color = getComputedStyle(probe).borderColor;
    probe.remove();
    return color;
  });
  await batch.focus();
  await expect(batch).toHaveCSS('border-color', accentColor);

  // 改选盘符仍生效：默认 D，改选 E 后目标路径跟随
  await expect(batch).toHaveValue('D');
  await batch.selectOption('E');
  await expect(batch).toHaveValue('E');
  await expect(page.locator('#prop-list .pr-target .dest').first()).toContainText('E:');
});

// 反馈：盘符下拉曾凭空出现不存在的 F 盘、且真实盘标「未检测到」。根因是卷信息未加载时兜底补 C/D/E/F。
test('盘符下拉不显示不存在的盘，真实卷不标未检测到', async ({ page }) => {
  await page.goto('/');
  await mockNative(page);   // volumes 只有 C/D/E，没有 F
  // 设置页：内置默认盘下拉（先等卷信息异步加载完成，出现 NTFS 标签）
  await page.locator('#settings-open').click();
  const settingSel = page.locator('#migration-default-drive');
  await expect(settingSel).toContainText('NTFS');
  const settingDrives = await settingSel.locator('option').allTextContents();
  const settingValues = await settingSel.locator('option').evaluateAll(os => os.map(o => o.value));
  expect(settingValues).not.toContain('F');
  for (const label of settingDrives) expect(label).not.toContain('未检测到');
  await page.locator('#settings-close').click();
  await page.waitForTimeout(150);
  // 提案面板：批量改选盘符下拉
  await page.evaluate(() => window.__testProposal({ id: 'drv', scope: 'C:\\', status: 'pending', items: [{ action: 'migrate', src: 'C:\\Caches\\one' }] }));
  await page.locator('#prop-fab').click();
  const batchSel = page.locator('#prop-batch-drive');
  await expect(batchSel).toContainText('NTFS');
  const batchValues = await batchSel.locator('option').evaluateAll(os => os.map(o => o.value));
  const batchLabels = await batchSel.locator('option').allTextContents();
  expect(batchValues).not.toContain('F');
  for (const label of batchLabels) expect(label).not.toContain('未检测到');
});
