# DiskLens v1.4.3 双语候选发布与验证报告（task_46c28f3aee6e）

- 候选：`e7c6b2a970ffc45b6ee616d34faf122b7af603b3`（第一阶段中英覆盖补齐，前置审计见 `docs/audit-i18n-phase1-zh-en.md`）
- 发布：`v1.4.3`（tag 对象 `af0e9295788a3c08458a9f5de3a885fc20a14676` → commit `84aa04515b24feb869c1d7f04d9d7f342f1a4f1d` = 快进后的 main）
- 执行：GLM-5.3-Flash（account:bigmodel-individual-coding-plan），单 worker；2026-12-04 06:56–07:30 CST（2026-12-03T22:56–23:30Z），全程约 34 分钟
- 结论：**发布成功；全链路 SHA/MIME/版本三方一致；en/zh 类型筛选、search、CSV 口径 29/29 通过；zh CSV 与 v1.4.2 基线字节一致；九语言入口全 200；v1.4.2 回滚包完好。遗留：官网（aliyun 仓库）两处手动同步未做（按任务边界禁止跨仓库写入）。**

## 1. 发布前只读核实（无漂移）

| 检查 | 结果 |
|---|---|
| 远端 main | `e610813` = tag `v1.4.2^{}`，与基线一致 |
| 快进可行性 | merge-base(origin/main, e7c6b2a) = `e610813`，纯快进 |
| GitHub Releases | Latest = v1.4.2（2026-12-01），4 个资产在位 |
| latest.json（GitHub 与 ikanp.top） | 均为 1.4.2，指向 v1.4.2 setup |
| 九语言入口 ikanp.top | `/disklens/` 及 zh-tw/en/es/pt-br/fr/de/ja/ko 全部 200 |
| v1.4.2 原包回滚能力 | 下载实测 SHA256：setup `f8e730933c3333753094a86139df074e91ef2472a4f6cf1bcb097569a81795ca`、免安装 `70d36449882e0fb043bb4e90af097404b6f3c7d5acbf2c5154beb80e6e8453ff`，与官网下载页标注一致；服务器 v1.4.2 直链 200 |
| 分支保护 | 关闭（历史上全部直推 + tag，无 PR），但本次仍走 PR 跑了候选多平台 CI |
| 生产交付形态（README/.github/workflows 核实） | 三层：① GitHub Release 二进制（自动）② ikanp.top 服务器 `/downloads/disklens/` 清单+版本化安装包（CI 经 SSH 自动同步）③ 官网页面更新日志与下载页（aliyun 仓库，手动） |

## 2. 候选验证（合并前）

- 本地全量 e2e：**22/22 通过**（56.8s，浏览器演示模式合成数据）。
- PR #1（`AriesYB/disklens-i18n` → main）多平台 CI 全绿：e2e(windows) 1m54s、rust-test(ubuntu) 2m43s、rust-test(windows) 3m13s（run 47223060284）。
- 失败恢复步骤预先核实：仅快进推送（无强推）；Release 流水线测试先于构建，测试失败则不产生 Release；tag 可删重打，`gh release upload --clobber` 保证 exe/.sig/latest.json 同构建。

## 3. 合并与发布（全部经既有 CI，无手工资产替换）

1. PR #1 合并（GitHub 标记 MERGED，2026-12-03T23:03:56Z）；main 快进 `e610813 → 84aa045`（候选 SHA 保持不变）。
2. 发布提交 `84aa045`：仅升版本号 1.4.2→1.4.3（package.json / package-lock.json / src-tauri/Cargo.toml / src-tauri/Cargo.lock / src-tauri/tauri.conf.json，5 文件 ±6 行，与 v1.4.2 发布提交同构）。
3. 推 tag `v1.4.3`（附注说明=双语更新文案），Release workflow **run 47223786167 成功**（23:04:00→23:16:10Z，12m10s）：Rust 测试 ✓ → e2e 冒烟 ✓ → 签名构建 ✓ → 创建 Release+上传 ✓ → 同步 ikanp.top ✓；Authenticode 步骤未配置 PFX 跳过（与历代发布一致，更新签名走 tauri .sig）。main CI（run 47223778461）亦绿（3m1s）。
4. Release 由 `github-actions[bot]` 创建，非手工；`/releases/latest` → v1.4.3。

## 4. 分发产物核对（发布后）

| 项目 | setup 安装版 | 免安装版 |
|---|---|---|
| GitHub 资产 | `DiskLens_1.4.3_x64-setup.exe` 2,628,320 B，`application/x-msdownload` | `disklens-v1.4.3.exe` 7,399,936 B，`application/x-msdownload` |
| CI 计算 SHA256 | `378c9d201eb59ce37fecbc9aa5b99630e75fea2a22e5f805e7c431cf32965616` | `004de98af0d77ab4a9e8b5fe268b2ab9df06ae83b9163a3f5a462caeec571d01` |
| GitHub 下载实测 | 一致 | 一致 |
| ikanp.top 直链 | 200，`application/octet-stream`，长度一致，下载实测一致 | 200，长度一致 |
| FileVersion/ProductVersion | 1.4.3 / DiskLens | 1.4.3 / DiskLens |

- `.sig`（436 B）与 `latest.json`（906 B）在 Release 在位；latest.json：version 1.4.3、notes=tag 双语说明、tauri 签名指向 `DiskLens_1.4.3_x64-setup.exe`、版本 1.4.3；GitHub 与 ikanp.top 服务器两份一致 → 三方（CI/GitHub/服务器）字节一致，签名必然匹配。
- 免安装版与 v1.4.2 尺寸相同（7,399,936 B）属构建巧合，SHA 不同（`70d36449…` → `004de98a…`）。

## 5. 功能验证（合成数据，29/29 通过；脚本 `D:/Temp/disklens-release-verify/verify-frontend.mjs`）

方法：浏览器运行时分别服务 v1.4.3 前端（= 发布 tag 的 src，与 exe 内嵌前端同源同构建）与 v1.4.2 基线 src（`git archive e610813`），zh-CN 与 en 双语言遍历，注入与 e2e 同款合成事件（50MB 无扩展名文件等，纯内存，未触碰真实文件）。

- **类型筛选联动**：en 模式点击 `(No extension)` 行 → 切大文件榜且搜索框清空（本次核心回归，v1.4.3 通过）；v1.4.2 基线复现生产缺陷（拼出 `*.(No extension)`），证实修复真实有效；zh 模式行为不变。
- **search**：zh「匹配 N 项」/ en `Matched N items` 双语正常，命中数一致。
- **CSV 口径**：zh types/files CSV 与 v1.4.2 基线**字节一致**（457 B / 108 B，含 BOM）；en CSV 表头与展示词正确翻译、数据行数值列与 zh 完全一致（聚合 key 稳定）；发布前端全程零页面错误。
- 九语言入口发布后复测：全部 200。

## 6. 回滚能力（发布后复验）

- GitHub Release v1.4.2 四资产完好，`latest.json`（version 1.4.2）仍挂 Release；服务器 `/downloads/disklens/v1.4.2/` 两包直链 200；早前实测 SHA 与官网页标注一致。
- 回滚步骤（未执行，仅备案）：`gh release edit v1.4.2 --latest && gh release edit v1.4.3 --latest=false` → 用 v1.4.2 Release 上的 latest.json 覆盖服务器 `/downloads/disklens/latest.json` →（官网下载页本就停在 v1.4.2，见 §7，无需改动）。官网下载页在 aliyun 手动同步前保持 v1.4.2 不动，即是天然回滚位。

## 7. 遗留事项（任务边界内未做，需另行处理）

官网（aliyun 仓库，另一仓库）两处手动同步未执行——按任务规则"要求改动 aliyun 主页/另一仓库即停止外部写入"：

1. `ikanp-home/ik-changelog/data.js`：disklens 分组最前加「DiskLens v1.4.3 上线」，文案用 tag 说明（CI 日志 23:15:58 已打印可照抄内容）。
2. `ikanp-home/disklens/index.html`：三处链接改 `/downloads/disklens/v1.4.3/`，SHA256 替换为 §4 表中两值；改后按其 DEPLOY.md 发布主页（`node tools/protect/run.mjs home`）。
   未同步期间官网下载页停留在 v1.4.2（当前实测如此，页面可用、不破损）；更新通道（latest.json）已指向 v1.4.3，客户端会正常收到更新提示。

## 8. 边界遵守

未扫描/打开/上传/修改任何真实用户文件（功能验证全部走浏览器演示模式合成数据）；未调用生产写 API（服务器文件由 CI 同步，非手工上传/替换）；未改 aliyun 仓库；版本号沿用既有发布流程惯例（patch 递增），未手工替换任何外部资产。
