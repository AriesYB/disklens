import { expect, test } from '@playwright/test';

const endpoint = 'https://ikanp.top/api/feedback/disklens';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.reads = 0;
    window.writes = [];
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async text => { window.copiedFeedback = text; } },
    });
    window.__TAURI__ = {
      app: { getVersion: async () => '1.4.3' },
      event: { listen: async () => () => {} },
      dialog: { save: async () => 'test.txt' },
      core: {
        invoke: async (command, args) => {
          if (command === 'save_text_file') window.writes.push(args);
          if (command === 'diag_report') return {
            version: '1.4.3', os: 'windows x86_64',
            previous: { status: 'missing' },
            current: { status: 'ok', events: ['INFO  Scan started', 'ERROR Uncaught JavaScript error'] },
            ...(++window.reads >= 3 && { previous: { status: 'unreadable' } }),
          };
          return null;
        },
      },
    };
  });
});

async function openFeedback(page, text) {
  await page.goto('/');
  await page.locator('#settings-open').click();
  await page.locator('#feedback-details > summary').click();
  await page.getByLabel('反馈内容', { exact: true }).fill(text);
}

test('诊断可刷新、复制和导出，提交文字反馈时不附诊断', async ({ page }) => {
  const submissions = [];
  await page.route(endpoint, async (route) => {
    submissions.push(route.request().postDataJSON());
    await route.fulfill({ status: 201, json: { ok: true, id: 'test-id' } });
  });
  await openFeedback(page, '扫描完成后列表为空');
  const read = page.getByRole('button', { name: '查看诊断' });
  await read.focus();
  await page.keyboard.press('Enter');
  const preview = page.locator('#diagnostics-text');
  await expect(preview).toHaveValue(/开始扫描[\s\S]+日志文件缺失/);
  await read.click();
  await expect(preview).toHaveValue(/日志文件无法读取/);
  await page.locator('#app-language').selectOption('en');
  await expect(preview).toHaveValue(/Scan started[\s\S]+could not be read/);
  await page.getByRole('button', { name: 'Copy report' }).click();
  const report = await preview.inputValue();
  expect(await page.evaluate(() => window.copiedFeedback)).toBe(report);
  await page.getByRole('button', { name: 'Export TXT' }).click();
  expect(await page.evaluate(() => window.writes)).toEqual([{ path: 'test.txt', contents: report }]);
  expect(submissions).toHaveLength(0);
  await page.locator('#app-language').selectOption('zh-CN');
  await page.getByRole('button', { name: '提交反馈' }).click();
  await expect(page.locator('#feedback-status')).toHaveText('反馈已提交。编号 test-id');
  expect(submissions).toEqual([{ text: '扫描完成后列表为空', type: 'bug', contact: '', version: '1.4.3' }]);
});

test('提交失败时保留草稿并复制可补交的内容', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (text) => { window.copiedFeedback = text; } },
    });
  });
  await page.route(endpoint, (route) => route.abort());
  await openFeedback(page, '建议增加列表筛选');
  await page.getByLabel('类型').selectOption('suggest');
  await page.getByRole('button', { name: '提交反馈' }).click();
  await expect(page.locator('#feedback-status')).toHaveText('未收到提交确认。已复制反馈内容。');
  await expect(page.getByLabel('反馈内容', { exact: true })).toHaveValue('建议增加列表筛选');
  expect(await page.evaluate(() => window.copiedFeedback)).toBe('DiskLens v1.4.3 · 建议\n\n建议增加列表筛选');
});
