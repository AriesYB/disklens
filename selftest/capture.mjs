// 永久删除功能截图脚本：浏览器演示模式（MockFeed），打开 AI 提案面板走「直接删除」全流程。
// 产出三张截图到 selftest/screenshots/：①面板含直接删除选项 ②确认弹窗 ③删除后结果状态。
import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:5180';
const OUT = 'selftest/screenshots';

async function waitScanDone(page) { await page.waitForTimeout(21000); }

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, locale: 'zh-CN' });
await page.goto(BASE);
await waitScanDone(page);

// 注入一条含清理项的提案（与 /api/proposal payload 同构）
await page.evaluate(`window.__testProposal({
  id: 'shot', summary: '可清理 3 项 · 演示',
  items: [
    { action: 'cleanup', src: 'C:\\\\Users\\\\HetFrame\\\\AppData\\\\Local\\\\Temp\\\\cache-old', reason: '30 天未访问的临时缓存' },
    { action: 'cleanup', src: 'C:\\\\Windows\\\\SoftwareDistribution\\\\Download', reason: 'Windows 更新残留下载' },
    { action: 'cleanup', src: 'C:\\\\Users\\\\HetFrame\\\\AppData\\\\Roaming\\\\npm-cache', reason: 'npm 下载缓存，可再生' },
    { action: 'migrate', src: 'C:\\\\Apps\\\\Docker', dest_root: 'D:\\\\', reason: '占用大，建议迁移到 D 盘' }
  ]
})`);
await page.waitForTimeout(400);

// 拦截永久删除：记录调用（演示模式下 MockFeed 本身也不真删）
await page.evaluate(() => {
  window.__perm = [];
  feed.permanentDelete = (paths, cb) => { window.__perm.push(...paths); setTimeout(() => cb([]), 40); };
});

// 勾选全部清理项 + 打开「直接删除」开关
await page.evaluate(() => {
  document.querySelectorAll('#prop-list .pr-cb').forEach(cb => { cb.checked = true; });
  const t = document.getElementById('prop-perm');
  t.checked = true;
  t.dispatchEvent(new Event('change', { bubbles: true }));
});
await page.waitForTimeout(300);

// ① 提案面板含「直接删除」选项（开关已勾选，行级按钮变「直接删除」）
const s1 = await page.evaluate(() => ({
  toggleLabel: document.getElementById('prop-perm-label').textContent,
  toggleChecked: document.getElementById('prop-perm').checked,
  rowBtn0: document.querySelector('#prop-list .pr-recycle[data-i="0"]').textContent,
  modalHidden: document.getElementById('perm-confirm-mask').style.display,
}));
console.log('VERIFY s1:', JSON.stringify(s1));
await page.screenshot({ path: `${OUT}/1-proposal-panel-direct-delete.png`, fullPage: false });
console.log('shot 1 done');

// 点第一行「直接删除」→ 确认弹窗
await page.evaluate(() => document.querySelector('button.pr-recycle[data-i="0"]').click());
await page.waitForTimeout(350);
// ② 确认弹窗（列清条目 + 不可还原警示）
const s2 = await page.evaluate(() => ({
  modalShown: document.getElementById('perm-confirm-mask').style.display,
  msg: document.getElementById('perm-confirm-msg').textContent,
  firstItem: document.querySelector('#perm-confirm-list li').textContent,
  warn: document.getElementById('perm-confirm-warn').textContent,
}));
console.log('VERIFY s2:', JSON.stringify(s2));
await page.screenshot({ path: `${OUT}/2-confirm-modal.png`, fullPage: false });
console.log('shot 2 done');

// 确认 → 三个勾选项一并永久删除 → 结果状态
await page.locator('#perm-confirm-ok').click();
await page.waitForTimeout(600);
// ③ 删除后结果状态（行状态「已永久删除」）
const s3 = await page.evaluate(() => ({
  st0: document.getElementById('pr-st-0').textContent,
  st1: document.getElementById('pr-st-1').textContent,
  st2: document.getElementById('pr-st-2').textContent,
}));
console.log('VERIFY s3:', JSON.stringify(s3));
await page.screenshot({ path: `${OUT}/3-result-permanently-deleted.png`, fullPage: false });
console.log('shot 3 done');

const perm = await page.evaluate(() => window.__perm.slice().sort());
console.log('permanentDelete called with:', JSON.stringify(perm));

// ===== 清空回收站：入口 + 确认弹窗（第 4 张截图）=====
// 先关掉可能残留的状态，回到面板，点「清空回收站」入口
await page.evaluate(() => {
  document.getElementById('perm-confirm-mask').style.display = 'none';
});
await page.waitForTimeout(200);
const entry = await page.evaluate(() => ({
  entryLabel: document.getElementById('prop-empty-bin').textContent,
  entryVisible: !!document.getElementById('prop-empty-bin'),
}));
console.log('VERIFY entry:', JSON.stringify(entry));
await page.locator('#prop-empty-bin').click();
await page.waitForTimeout(350);
const ebModal = await page.evaluate(() => ({
  shown: document.getElementById('empty-bin-mask').style.display,
  title: document.getElementById('empty-bin-title').textContent,
  msg: document.getElementById('empty-bin-msg').textContent,
  warn: document.getElementById('empty-bin-warn').textContent,
}));
console.log('VERIFY empty-bin modal:', JSON.stringify(ebModal));
// 第 4 张：清空回收站入口 + 确认弹窗（弹窗浮于面板之上，入口按钮在遮罩后可见）
await page.screenshot({ path: `${OUT}/4-empty-recycle-bin-confirm.png`, fullPage: false });
console.log('shot 4 done');

await browser.close();
