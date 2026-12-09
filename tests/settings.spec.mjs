import { test, expect } from '@playwright/test';

test('settings preserves scan state and contains a long directory in a compact viewport', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 480 });
  const destination = 'D:\\' + 'LongDirectory'.repeat(13) + '\\Archive';
  await page.addInitScript(path => {
    localStorage.setItem('disklens.migration.defaultRoot', path);
  }, destination);
  await page.goto('/');
  await page.evaluate(() => {
    const message = '扫描完成，用时 1.0s，增量复用 12 个目录';
    setStatus(dlNativeText(message), 'done', message);
  });
  await page.locator('#settings-open').click();
  await expect(page.locator('#settings-close')).toBeFocused();
  const path = page.locator('#migration-default-path');
  await expect(path).toHaveText(destination);
  expect(await path.evaluate(el => el.scrollWidth)).toBe(await path.evaluate(el => el.clientWidth));
  await page.locator('#app-language').selectOption('en');
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  await expect(page.locator('#settings-update-status')).toHaveText('Update checks are unavailable in browser mode');
  await page.keyboard.press('Escape');
  await expect(page.locator('#settings-open')).toBeFocused();
  await expect(page.locator('#status')).toHaveText('Scan complete · Elapsed 1.0s · Reused 12 folders');
  await expect(page.locator('#foot-hint')).toContainText('Click to expand or collapse');
  await page.locator('#settings-open').click();
  await page.locator('#app-language').selectOption('zh-CN');
  await page.locator('#settings-close').click();
  await expect(page.locator('#status')).toHaveText('扫描完成，用时 1.0s，增量复用 12 个目录');
  await page.locator('[data-view="list"]').click();
  await expect(page.locator('body')).toHaveAttribute('data-view', 'list');
});

test('settings reports updater results and opens release details above settings', async ({ page }) => {
  await page.route('**/update.js?*', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `
      window.__TAURI__ = {
        app: { getVersion: async () => '1.4.3' },
        updater: { check: () => new Promise((resolve, reject) => {
          window.resolveUpdate = resolve;
          window.rejectUpdate = reject;
        }) }
      };
    ` + await response.text() });
  });
  await page.goto('/');
  await page.locator('#settings-open').click();
  await expect(page.locator('#settings-version')).toHaveText('v1.4.3');
  const status = page.locator('#settings-update-status');
  const check = page.locator('#upd-btn');
  await expect(status).toHaveText('尚未检查更新');
  await check.click();
  await expect(status).toHaveText('正在检查更新…');
  await page.evaluate(() => window.resolveUpdate(null));
  await expect(status).toHaveText('已是最新版本');
  await check.click();
  await page.evaluate(() => window.rejectUpdate('offline'));
  await expect(status).toHaveText('检查更新失败：offline');
  await page.locator('#app-language').selectOption('en');
  await expect(status).toHaveText('Update check failed: offline');
  await check.click();
  await page.evaluate(() => window.resolveUpdate({ version: '1.5.0', body: 'Release notes' }));
  await expect(page.locator('#upd-notes')).toHaveText('Release notes');
  await expect(page.locator('#upd-close')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(check).toBeFocused();
  await expect(status).toHaveText('Update available v1.5.0');
  await page.locator('#upd-details').click();
  await expect(page.locator('#upd')).toBeVisible();
  await page.locator('#upd-later').click();
  await expect(page.locator('#upd-details')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#settings-open')).toBeFocused();
});
