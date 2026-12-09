import { test, expect } from '@playwright/test';

// 示例：提案路径包含重复分隔符 C://Users//Example//tools-cache//extensions。
// 展示与传给原生执行前都应折叠为单斜杠，且不破坏盘根、UNC 等必要斜杠。

test('proposal paths with repeated separators are collapsed before display and preflight', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    window.calls = [];
    window.volumes = [{ mount: 'D:\\', fs: 'NTFS' }];
    window.__TAURI__ = {
      dialog: { open: async () => null },
      core: { invoke: async (command, args) => {
        if (command === 'list_volumes') return window.volumes;
        window.calls.push({ command, ...args });
        if (command === 'migrate_check') {
          return {
            ok: true,
            dest_path: args.destRoot.replace(/\\+$/, '') + '\\' + args.src.split('\\').pop(),
            blockers: [],
          };
        }
        if (command === 'migrate_start') {
          setTimeout(() => window.__migHandler({ stage: 'done' }), 0);
        }
      } },
    };
    for (const method of ['listVolumes', 'migrateCheck', 'migrateStart', 'migrateUndo']) {
      feed[method] = TauriFeed.prototype[method];
    }
  });
  await page.evaluate(() => window.__testProposal({
    id: 'slashes',
    items: [{ action: 'migrate', src: 'C://Users//Example//tools-cache//extensions' }],
  }));
  await expect(page.locator('.pr-path')).toHaveText('C:\\Users\\Example\\tools-cache\\extensions');
  await expect(page.locator('.pr-target .dest')).toHaveText('D:\\extensions');
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#prop-run').click();
  await expect(page.locator('.pr-undo')).toHaveCount(1);
  expect(await page.evaluate(() => window.calls)).toEqual([
    {
      command: 'migrate_check',
      src: 'C:\\Users\\Example\\tools-cache\\extensions',
      destRoot: 'D:\\',
    },
    {
      command: 'migrate_start',
      src: 'C:\\Users\\Example\\tools-cache\\extensions',
      destRoot: 'D:\\',
    },
  ]);
});

test('normalizeProposalPath keeps drive roots, UNC prefixes and verbatim markers', async ({ page }) => {
  await page.goto('/');
  const cases = await page.evaluate(() => {
    const b = '\\';                                        // 一根反斜杠
    const unc = b + b + 'server' + b + 'share';            // \\server\share
    const verbatim = unc + b + '?' + b + 'C:' + b + 'a' + b + 'b'; // \\?\C:\a\b
    const device = b + b + '?' + b + 'C:' + b + 'a' + b + 'b';     // \??\C:\a\b
    return [
      ['C://Users//Example//tools-cache//extensions', 'C:' + b + 'Users' + b + 'Example' + b + 'tools-cache' + b + 'extensions'],
      ['  D:/Caches//one/  ', 'D:' + b + 'Caches' + b + 'one'],
      ['D:' + b, 'D:' + b],
      ['d:', 'd:' + b],
      ['E:' + b + 'Mixed//slashes' + b + b + 'here' + b, 'E:' + b + 'Mixed' + b + 'slashes' + b + 'here'],
      [b + b + b + 'server' + b + 'share', unc],   // 三根开头归一为 UNC 两根
      [unc + b + '?' + b + 'C:' + b + 'a//b' + b, verbatim],
      [b + b + '?' + b + 'C:' + b + 'a//b', device],
      ['', ''],
      [null, ''],
    ].map(([input, expected]) => [input, normalizeProposalPath(input), expected]);
  });
  for (const [input, actual, expected] of cases) {
    expect(actual, String(input)).toBe(expected);
  }
});
