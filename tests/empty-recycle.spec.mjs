// 「清空回收站」e2e：点入口 → 强制二次确认弹窗 → 确认后调用 feed.emptyRecycleBin；
// 取消则不调用。mock 层验证调用链即可（不真清空系统回收站）。
import { test, expect } from '@playwright/test';

async function waitScanDone(page) {
  await page.waitForTimeout(21000);
}

async function openProposalPanel(page) {
  await page.goto('/');
  await waitScanDone(page);
  await page.evaluate(`window.__testProposal({
    id: 'empty-bin', summary: '含清理建议',
    items: [{ action: 'cleanup', src: 'C:\\\\Temp\\\\Alpha', reason: 'r' }]
  })`);
  await page.waitForTimeout(300);
}

test('点「清空回收站」弹确认框，取消则不调用后端', async ({ page }) => {
  await openProposalPanel(page);

  await page.evaluate(() => {
    window.__emptied = 0;
    feed.emptyRecycleBin = (cb) => { window.__emptied++; setTimeout(() => cb(null), 20); };
  });

  await page.locator('#prop-empty-bin').click();
  await page.waitForTimeout(200);
  // 确认弹窗出现，含警示文案
  await expect(page.locator('#empty-bin-mask')).toHaveCSS('display', 'flex');
  await expect(page.locator('#empty-bin-msg')).toContainText('清空');
  await expect(page.locator('#empty-bin-warn')).toContainText('无法还原');

  // 取消：不调用后端
  await page.locator('#empty-bin-cancel').click();
  await page.waitForTimeout(150);
  await expect(page.locator('#empty-bin-mask')).toHaveCSS('display', 'none');
  expect(await page.evaluate(() => window.__emptied)).toBe(0);
});

test('确认后调用 feed.emptyRecycleBin 并给出成功反馈', async ({ page }) => {
  await openProposalPanel(page);

  await page.evaluate(() => {
    window.__emptied = 0;
    feed.emptyRecycleBin = (cb) => { window.__emptied++; setTimeout(() => cb(null), 20); };
  });

  await page.locator('#prop-empty-bin').click();
  await page.waitForTimeout(200);
  await page.locator('#empty-bin-ok').click();
  await page.waitForTimeout(300);

  expect(await page.evaluate(() => window.__emptied)).toBe(1);
  // 成功状态文案
  await expect(page.locator('#status')).toContainText('已清空系统回收站');
  // 按钮恢复可用
  expect(await page.evaluate(() => document.getElementById('prop-empty-bin').disabled)).toBe(false);
});

test('后端返回失败时给出失败反馈', async ({ page }) => {
  await openProposalPanel(page);

  await page.evaluate(() => {
    feed.emptyRecycleBin = (cb) => { setTimeout(() => cb('mock error'), 20); };
  });

  await page.locator('#prop-empty-bin').click();
  await page.waitForTimeout(200);
  await page.locator('#empty-bin-ok').click();
  await page.waitForTimeout(300);

  await expect(page.locator('#status')).toContainText('清空回收站失败');
});
