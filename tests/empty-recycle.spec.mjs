// 「清空回收站」e2e：底部工具区入口 → 点击弹二次确认（警示不可还原）→ 确认才走
// feed.emptyRecycleBin（mock 层验证调用链，不会真清空系统回收站）；取消则不动。
import { test, expect } from '@playwright/test';

async function waitScanDone(page) {
  await page.waitForTimeout(21000);
}

test('点底部「清空回收站」弹确认框，取消不调用后端', async ({ page }) => {
  await page.goto('/');
  await waitScanDone(page);

  // 拦截清空通道：记录调用次数
  await page.evaluate(() => {
    window.__emptied = 0;
    feed.emptyRecycleBin = (cb) => { window.__emptied++; setTimeout(() => cb(true), 30); };
  });

  // 入口存在且可见
  await expect(page.locator('#foot-empty-recycle')).toBeVisible();

  // 点击 → 应弹确认框（警示永久清空、不可还原）
  await page.locator('#foot-empty-recycle').click();
  await page.waitForTimeout(200);
  await expect(page.locator('#empty-recycle-mask')).toHaveCSS('display', 'flex');
  await expect(page.locator('#empty-recycle-msg')).toContainText('永久删除');

  // 取消：不调用后端，弹窗关闭
  await page.locator('#empty-recycle-cancel').click();
  await page.waitForTimeout(150);
  await expect(page.locator('#empty-recycle-mask')).toHaveCSS('display', 'none');
  expect(await page.evaluate(() => window.__emptied)).toBe(0);
});

test('确认后调用 emptyRecycleBin 并显示「已清空回收站」', async ({ page }) => {
  await page.goto('/');
  await waitScanDone(page);

  await page.evaluate(() => {
    window.__emptied = 0;
    feed.emptyRecycleBin = (cb) => { window.__emptied++; setTimeout(() => cb(true), 30); };
  });

  await page.locator('#foot-empty-recycle').click();
  await page.waitForTimeout(200);
  await page.locator('#empty-recycle-ok').click();
  await page.waitForTimeout(400);

  // 确认后走了一次清空通道，弹窗关闭，状态栏反馈成功
  expect(await page.evaluate(() => window.__emptied)).toBe(1);
  await expect(page.locator('#empty-recycle-mask')).toHaveCSS('display', 'none');
  await expect(page.locator('#status')).toContainText('已清空回收站');
});

test('清空失败时显示失败反馈', async ({ page }) => {
  await page.goto('/');
  await waitScanDone(page);

  await page.evaluate(() => {
    window.__emptied = 0;
    feed.emptyRecycleBin = (cb) => { window.__emptied++; setTimeout(() => cb(false, '模拟失败'), 30); };
  });

  await page.locator('#foot-empty-recycle').click();
  await page.waitForTimeout(200);
  await page.locator('#empty-recycle-ok').click();
  await page.waitForTimeout(400);

  expect(await page.evaluate(() => window.__emptied)).toBe(1);
  await expect(page.locator('#status')).toContainText('清空回收站失败');
});
