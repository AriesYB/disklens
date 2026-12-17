// 「直接删除」功能 e2e：勾选直接删除开关 → 行级/批量永久删除前弹二次确认 → 确认后走
// feed.permanentDelete（不是 recycleDelete），结果状态显示「已永久删除」；取消则不删。
import { test, expect } from '@playwright/test';

async function waitScanDone(page) {
  await page.waitForTimeout(21000);
}

async function openCleanupProposal(page) {
  await page.goto('/');
  await waitScanDone(page);
  await page.evaluate(`window.__testProposal({
    id: 'perm-delete', summary: '直接删除',
    items: [
      { action: 'cleanup', src: 'C:\\\\Temp\\\\Alpha', reason: 'r' },
      { action: 'cleanup', src: 'C:\\\\Temp\\\\Beta', reason: 'r' },
      { action: 'cleanup', src: 'C:\\\\Temp\\\\Gamma', reason: 'r' },
      { action: 'migrate', src: 'C:\\\\Apps\\\\Docker', dest_root: 'D:\\\\', reason: 'r' }
    ]
  })`);
}

// 打开「直接删除」开关（触发 change，让行级按钮文案刷新为「直接删除」）
async function enablePermMode(page) {
  await page.evaluate(() => {
    const t = document.getElementById('prop-perm');
    t.checked = true;
    t.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

test('勾选直接删除后行级按钮变文案，点行级按钮弹确认框，取消不删', async ({ page }) => {
  await openCleanupProposal(page);
  await enablePermMode(page);

  // 行级按钮文案切换为「直接删除」
  await expect(page.locator('#prop-list .pr-recycle[data-i="0"]')).toHaveText('🗑 直接删除');

  // 拦截两个删除通道：记录调用
  await page.evaluate(() => {
    window.__perm = [];
    window.__recycled = [];
    feed.permanentDelete = (paths, cb) => { window.__perm.push(...paths); setTimeout(() => cb([]), 30); };
    feed.recycleDelete = (paths, cb) => { window.__recycled.push(...paths); setTimeout(() => cb([]), 30); };
  });

  // 点第一行「直接删除」→ 应弹确认框
  await page.evaluate(() => document.querySelector('button.pr-recycle[data-i="0"]').click());
  await page.waitForTimeout(200);
  await expect(page.locator('#perm-confirm-mask')).toHaveCSS('display', 'flex');
  await expect(page.locator('#perm-confirm-msg')).toContainText('即将永久删除');
  await expect(page.locator('#perm-confirm-list')).toContainText('C:\\Temp\\Alpha');

  // 取消：不删，通道都没被调用
  await page.locator('#perm-confirm-cancel').click();
  await page.waitForTimeout(150);
  await expect(page.locator('#perm-confirm-mask')).toHaveCSS('display', 'none');
  expect(await page.evaluate(() => window.__perm.length)).toBe(0);
  expect(await page.evaluate(() => window.__recycled.length)).toBe(0);
  await expect(page.locator('#pr-st-0')).not.toContainText('已永久删除');
});

test('确认后走 permanentDelete（不是回收站），状态显示「已永久删除」并多选一并删除', async ({ page }) => {
  await openCleanupProposal(page);
  // 勾选全部三个 cleanup 项再打开直接删除
  await page.evaluate(() => {
    document.querySelectorAll('#prop-list .pr-cb').forEach(cb => { cb.checked = true; });
  });
  await enablePermMode(page);

  await page.evaluate(() => {
    window.__perm = [];
    window.__recycled = [];
    feed.permanentDelete = (paths, cb) => { window.__perm.push(...paths); setTimeout(() => cb([]), 30); };
    feed.recycleDelete = (paths, cb) => { window.__recycled.push(...paths); setTimeout(() => cb([]), 30); };
  });

  // 多选状态下点行级「直接删除」→ 确认 → 三个勾选项一并永久删除
  await page.evaluate(() => document.querySelector('button.pr-recycle[data-i="0"]').click());
  await page.waitForTimeout(200);
  await page.locator('#perm-confirm-ok').click();
  await page.waitForTimeout(400);

  const perm = await page.evaluate(() => window.__perm.slice().sort());
  expect(perm).toEqual(['C:\\Temp\\Alpha', 'C:\\Temp\\Beta', 'C:\\Temp\\Gamma']);
  // 没有走回收站
  expect(await page.evaluate(() => window.__recycled.length)).toBe(0);

  // 成功行置「已永久删除」，勾选框清空禁用
  for (const i of [0, 1, 2]) {
    await expect(page.locator(`#pr-st-${i}`)).toContainText('已永久删除');
    await expect(page.locator(`.pr-cb[data-i="${i}"]`)).toBeDisabled();
  }
});

test('「执行」按钮在直接删除模式下对清理项走永久删除并先确认', async ({ page }) => {
  await openCleanupProposal(page);
  // 只勾选三个 cleanup 项（不勾迁移项，聚焦直接删除路径）
  await page.evaluate(() => {
    document.querySelectorAll('#prop-list .pr-cb').forEach(cb => {
      const it = (window.propData && window.propData.items) ? window.propData.items[parseInt(cb.dataset.i,10)] : null;
      cb.checked = !!(it && it.action === 'cleanup');
    });
  });
  await enablePermMode(page);

  await page.evaluate(() => {
    window.__perm = [];
    window.__recycled = [];
    feed.permanentDelete = (paths, cb) => { window.__perm.push(...paths); setTimeout(() => cb([]), 30); };
    feed.recycleDelete = (paths, cb) => { window.__recycled.push(...paths); setTimeout(() => cb([]), 30); };
  });

  // 执行选中项 → 应先弹确认框（因为含清理项 + 直接删除开启）
  await page.locator('#prop-run').click();
  await page.waitForTimeout(200);
  await expect(page.locator('#perm-confirm-mask')).toHaveCSS('display', 'flex');

  // 确认 → 清理项永久删除
  await page.locator('#perm-confirm-ok').click();
  await page.waitForTimeout(500);
  const perm = await page.evaluate(() => window.__perm.slice().sort());
  expect(perm).toEqual(['C:\\Temp\\Alpha', 'C:\\Temp\\Beta', 'C:\\Temp\\Gamma']);
  expect(await page.evaluate(() => window.__recycled.length)).toBe(0);
});

for (const [language, action, reasonText] of [
  ['zh-CN', 'row', '已拒绝永久删除盘根或受保护的系统位置'],
  ['en', 'batch', 'Cannot permanently delete a drive root or protected system location'],
]) {
  test(`permanent deletion shows the native refusal in ${language} via ${action}`, async ({ page }) => {
    await page.addInitScript(lang => localStorage.setItem('disklens.locale', lang), language);
    await openCleanupProposal(page);
    await enablePermMode(page);
    await page.evaluate(() => {
      feed.permanentDelete = (_paths, cb) => cb([{ index: 0, reason: 'protected_path' }]);
      document.querySelectorAll('#prop-list .pr-cb').forEach(box => {
        box.checked = box.dataset.i === '0';
      });
      updateRunBtn();
    });
    await page.locator(action === 'row' ? '.pr-recycle[data-i="0"]' : '#prop-run').click();
    await page.locator('#perm-confirm-ok').click();
    await expect(page.locator('#pr-st-0')).toContainText(reasonText);
    await expect(page.locator('.pr-cb[data-i="0"]')).toBeEnabled();
  });
}
