// bug 1 回归测试：多选清理项后点行级「移入回收站」，应把所有勾选的清理项一并移入回收站。
// 修复前：只移动被点的那一行（多选状态没传到执行层），其余勾选项不动。
import { test, expect } from '@playwright/test';

async function waitScanDone(page) {
  await page.waitForTimeout(21000);
}

async function openMultiCleanupProposal(page) {
  await page.goto('/');
  await waitScanDone(page);
  await page.evaluate(`window.__testProposal({
    id: 'multi-recycle', summary: '多选回收站回归',
    items: [
      { action: 'cleanup', src: 'C:\\\\Temp\\\\Alpha', reason: 'r' },
      { action: 'cleanup', src: 'C:\\\\Temp\\\\Beta', reason: 'r' },
      { action: 'cleanup', src: 'C:\\\\Temp\\\\Gamma', reason: 'r' },
      { action: 'migrate', src: 'C:\\\\Apps\\\\Docker', dest_root: 'D:\\\\', reason: 'r' }
    ]
  })`);
  // 勾选全部三个 cleanup 项（迁移项默认已勾）
  await page.evaluate(() => {
    document.querySelectorAll('#prop-list .pr-cb').forEach(cb => { cb.checked = true; });
  });
}

test('多选后点行级「移入回收站」：所有勾选的清理项都进回收站', async ({ page }) => {
  await openMultiCleanupProposal(page);

  // 拦截 recycle_delete：记录每次调用的 paths，异步回调成功（空 failed）
  await page.evaluate(() => {
    window.__recycled = [];
    feed.recycleDelete = (paths, cb, onProg) => {
      window.__recycled.push(...paths);
      setTimeout(() => cb([]), 50);
    };
  });

  // 点第一行的「移入回收站」
  await page.evaluate(() => document.querySelector('button.pr-recycle[data-i="0"]').click());
  await page.waitForTimeout(400);

  const moved = await page.evaluate(() => window.__recycled.slice().sort());
  // 三个勾选的清理项都应被移入回收站，且不含迁移项
  expect(moved).toEqual(['C:\\Temp\\Alpha', 'C:\\Temp\\Beta', 'C:\\Temp\\Gamma']);

  // 成功后各清理行置为已完成，勾选框清空并禁用
  for (const i of [0, 1, 2]) {
    await expect(page.locator(`#pr-st-${i}`)).toContainText('已移入回收站');
    await expect(page.locator(`.pr-cb[data-i="${i}"]`)).toBeDisabled();
    await expect(page.locator(`.pr-cb[data-i="${i}"]`)).not.toBeChecked();
  }
  // 迁移项不受影响
  expect(await page.evaluate(() => document.querySelector('.pr-cb[data-i="3"]').checked)).toBe(true);
});

test('多选后点行级「移入回收站」：失败的项保持可重试', async ({ page }) => {
  await openMultiCleanupProposal(page);

  // Alpha 成功、Beta 失败（被占用）、Gamma 成功
  await page.evaluate(() => {
    window.__recycled = [];
    feed.recycleDelete = (paths, cb, onProg) => {
      window.__recycled.push(...paths);
      setTimeout(() => cb(paths.filter(p => p.includes('Beta'))), 50);
    };
  });

  await page.evaluate(() => document.querySelector('button.pr-recycle[data-i="0"]').click());
  await page.waitForTimeout(400);

  const moved = await page.evaluate(() => window.__recycled.slice().sort());
  expect(moved).toEqual(['C:\\Temp\\Alpha', 'C:\\Temp\\Beta', 'C:\\Temp\\Gamma']);

  // 失败项标错且仍可重试（回收按钮重新可用、勾选框保留）
  await expect(page.locator('#pr-st-1')).toContainText('移入回收站失败');
  expect(await page.evaluate(() => document.querySelector('.pr-cb[data-i="1"]').checked)).toBe(true);
  expect(await page.evaluate(() => document.querySelector('.pr-cb[data-i="1"]').disabled)).toBe(false);
  // 成功项禁用
  expect(await page.evaluate(() => document.querySelector('.pr-cb[data-i="0"]').disabled)).toBe(true);
  expect(await page.evaluate(() => document.querySelector('.pr-cb[data-i="2"]').disabled)).toBe(true);
});
