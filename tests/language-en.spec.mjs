// DiskLens 第一阶段中英覆盖 e2e：浏览器演示模式（合成数据）。
// 覆盖：英文关键流程 + 刷新持久、旧偏好兼容、未翻译回退、320px 窄窗、类型行联动修复。
import { test, expect } from '@playwright/test';

test.use({ locale: 'en-US' });

// 等模拟扫描完成（合成 DFS 全程 ~19s）
async function waitScanDone(page, marker) {
  await expect(page.locator('#summary')).toContainText(marker, { timeout: 30000 });
}

// 注入一个无扩展名大文件（走 applyEvent 同款事件流，入 fileIndex；
// 运行时入树阈值 BIG_FILE_MIN=10MB，故用 50MB）
async function injectExtensionlessFile(page) {
  await page.evaluate(() => {
    applyEvent({
      path: 'C:\\Users\\Demo\\Downloads\\Makefile',
      parent: 'C:\\Users\\Demo\\Downloads',
      name: 'Makefile', size: 50 * 1024 * 1024, done: true, file: true,
    });
    render();
  });
}

test.describe('DiskLens 中英覆盖（第一阶段）', () => {

  test('英文关键流程：扫描摘要/视图/搜索/类型联动 + 刷新持久', async ({ page }) => {
    await page.goto('/');
    await waitScanDone(page, 'Root total');

    // 列表视图：占用列 tooltip 已译
    await page.locator('[data-view="list"]').click();
    await expect(page.locator('.l-al').first()).toHaveAttribute(
      'title', /On-disk size: actual space after cluster alignment/);

    // 类型统计：无扩展名行展示为英文，且单击联动到大文件榜并清空搜索（回归：曾按中文原文比对失效）
    await injectExtensionlessFile(page);
    await page.locator('[data-view="types"]').click();
    const noExtRow = page.locator('.t-row', { hasText: '(No extension)' });
    await expect(noExtRow).toBeVisible();
    await noExtRow.click();
    await expect(page.locator('#file-search')).toHaveValue('');

    // 大文件榜搜索（英文状态栏）
    await page.locator('#file-search').fill('downloads');
    await expect(page.locator('#file-search-count')).toContainText('Matched', { timeout: 5000 });

    // 语言切换写入偏好：中↔英来回切，再刷新验证持久化
    await page.locator('#settings-open').click();
    await page.locator('#app-language').selectOption('zh-CN');
    await expect(page.locator('#scan-btn')).toHaveText('开始扫描');
    await page.locator('#app-language').selectOption('en');
    await expect(page.locator('#scan-btn')).toHaveText('Start scan');
    await expect(page.evaluate(() => localStorage.getItem('disklens.locale'))).resolves.toBe('en');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('#scan-btn')).toHaveText('Start scan');
  });

  test('旧偏好兼容：非法/过时的 locale 值回退浏览器语言，不报错', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('disklens.locale', 'zh_CN');   // 旧格式（下划线），不在九语清单
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('/');
    // en-US 浏览器语言 → 回退 en，而非崩溃或残留未知值
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('#scan-btn')).toHaveText('Start scan');
    expect(errors).toEqual([]);
  });

  test('旧偏好兼容：合法旧值照常生效', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('disklens.locale', 'zh-CN');
    });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
    await expect(page.locator('#scan-btn')).toHaveText('开始扫描');
  });

  test('未翻译回退：es 缺失词条回退英文词典，已译词条保持西语', async ({ page }) => {
    await page.goto('/');
    await page.locator('#settings-open').click();
    await page.locator('#app-language').selectOption('es');
    await page.locator('#settings-close').click();
    // es 已译场景入口保持西语；缺失的 skill 入口回退英文（词典 fallback 链），不残留中文
    await page.locator('#ai-bar-btn').click();
    await expect(page.locator('.ai-mode[data-mode="scan"]')).toContainText('Análisis de la escaneamiento');
    await expect(page.locator('.ai-mode[data-mode="skill"]')).toContainText('Inspect this folder in depth');
    // 词典级直验：缺词条 → 英文；es 已译词条 → 西语；中文源词不受影响
    const checks = await page.evaluate(() => ({
      missingFallsBackToEn: dlTextAt('es', '🔧 深度处理此目录') === '🔧 Inspect this folder in depth',
      translatedKept: dlTextAt('es', '开始扫描') === 'Iniciar análisis',
      zhSourceIntact: dlTextAt('zh-CN', '第 ') === '第 ',
    }));
    expect(checks).toEqual({ missingFallsBackToEn: true, translatedKept: true, zhSourceIntact: true });
    await page.locator('#ai-close').click();
  });

  // 已知现状（基线一致，非 i18n 引入）：320px 下顶栏不换行，页面横向溢出
  // （中文基线 scrollWidth≈646，英文≈698）。窄窗断言只验证 i18n 关键点：
  // 语言选择器可用、切换生效、无脚本错误。
  test('320px 窄窗：语言选择器可用且切换生效', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('/');
    await expect(page.locator('#scan-btn')).toBeVisible();
    await page.locator('#settings-open').click();
    await expect(page.locator('#app-language')).toBeVisible();
    await page.locator('#app-language').selectOption('en');
    await expect(page.locator('#scan-btn')).toHaveText('Start scan');
    expect(errors).toEqual([]);
  });

  test('提案面板：英文模式下标签计数为英文（（N项） → (N items)）', async ({ page }) => {
    await page.goto('/');
    await waitScanDone(page, 'Root total');
    await page.locator('#settings-open').click();
    await page.locator('#app-language').selectOption('en');
    await page.locator('#settings-close').click();
    // 标签条仅在队列 ≥2 个 pending 提案时出现：入队两个不同范围的提案
    await page.evaluate(() => {
      window.__testProposal({
        id: 'en-e2e-1', status: 'pending', summary: 'demo one',
        items: [{ action: 'cleanup', src: 'C:\\Users\\Demo\\AppData\\Local\\Temp', reason: 'r' }],
      });
    });
    await page.evaluate(() => {
      window.__testProposal({
        id: 'en-e2e-2', status: 'pending', summary: 'demo two',
        items: [
          { action: 'cleanup', src: 'C:\\Users\\Demo\\AppData\\Local\\Temp', reason: 'r' },
          { action: 'cleanup', src: 'C:\\Users\\Demo\\Downloads', reason: 'r' },
        ],
      });
    });
    const twoTab = page.locator('.prop-tab', { hasText: '(2 items)' });
    await expect(twoTab).toBeVisible();
    await expect(twoTab).not.toContainText('项');
    await page.locator('#prop-close').click();
  });
});
