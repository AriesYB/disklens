# DiskLens 第一阶段中英覆盖审计报告（zh-CN / en）

- 基线 SHA：`e6108130d85ca0e36239a08e19da8c847204ebb6`（= origin/main，v1.4.2）
- 候选 SHA：本提交（见 git log，基线之上仅含本报告与 i18n 修复）
- 审计时间：2026-12-04，模型 GLM-5.3-Flash（单 worker，约 25 分钟）
- 结论：**九语公开入口完好；zh-CN 为源语言天然 100%；英文关键流程存在 15 处未翻译缺口与 1 个非中文模式下的功能缺陷，已按现有架构最小补齐；全量 e2e 通过；未推送/未合并/未部署。**

## 1. 只读证据盘点

### 生产入口（ikanp.top，只读 HEAD 探测）
| 入口 | HTTP |
|---|---|
| `/disklens/`（zh-CN）、`/zh-tw/disklens/`、`/en/disklens/`、`/es/disklens/`、`/pt-br/disklens/`、`/fr/disklens/`、`/de/disklens/`、`/ja/disklens/`、`/ko/disklens/` | 全部 200 |

- 生产下载链接为 v1.4.2，与基线 HEAD 一致；站点页面自身为混淆发布产物（含版权声明），仅盘点公开入口、未做逆向分析。
- GitHub（只读）：远端仅有 `refs/heads/main` = `e610813`；仓库 public；gh 登录账号 AriesYB，API 权限 push/maintain/admin=true（有推送能力，按任务要求未使用）。

### locale 架构（实测，不依据旧站点记录）
- zh-CN 为消息源（key 即中文原文）；`src/i18n.js` 内 `diskLensEnglish` 词典 + `diskLensLanguages` 九语清单与 slug；`src/i18n-extra.js` 提供其余 7 语词典。
- 回退链：`dlTextAt(lang,msg)` = 其他语言词典 → 英文词典 → 原文；静态 HTML 由 TreeWalker 首扫捕获、切语言即时重写；持久化 `localStorage['disklens.locale']`，非法/旧值回退浏览器语言；切语言派发 `disklens-language-change`，状态栏反查重译 + 视图重渲染。
- 日期/数字：沿用现有 `fmt()`/`toLocaleString()`/相对时间 `dlText(' 分钟')` 等既有 formatter，未改动。

## 2. 缺口与修复（全部走现有 dlText + 词典架构；zh-CN 输出逐字节不变）

| # | 位置 | 问题 | 修复 |
|---|---|---|---|
| 1 | `listview.js` 列表视图"占用"列 | 动态 title 硬编码中文，英文模式残留中文 tooltip | 包 `dlText` + 词典 |
| 2 | `about.js` `diagStateText` 异常退出分支 | 关于/反馈面板状态文案未翻译 | 分段包 `dlText` + 2 词条 |
| 3 | `aiassist.js` 通道接入信息复制文本 | 端点/令牌/示例标签未翻译（curl 命令保持原样） | 4 词条 |
| 4 | `aiassist.js` 提案标签页 `（N项）` | 未翻译 | `（`/`项）` 词条 |
| 5 | `aiassist.js` 待确认角标 `、` 连接符 | 未翻译 | `、`→`, ` 词条 |
| 6 | `aiassist.js` 执行进度 `第 N 项：清理/预检` | 未翻译 | 3 词条 |
| 7 | `aiassist.js` 迁移阶段 `切换 junction` | 漏包（同分支"复制/校验"已译） | 复用 `切换` 词条 |
| 8 | `aiassist.js` 撤销阶段 `回移`/`恢复目录` | 漏包 | 2 词条 |
| 9 | `listview.js` 类型统计 `（无扩展名）` | **功能缺陷**：聚合键/DOM 值取了译文，点击比对用中文原文 → 非中文模式下点击"(No extension)"行误搜 `*.(No extension)` | 聚合/DOM 用稳定中文 key，展示/CSV/AI 快照边界再 `dlText`（API 与 CSV 内容与基线一致） |

英文词典 472 → 487 词条；修复后 `dlText` 全部调用点与静态 HTML（除语言选择器自名标签"简体中文/繁體中文/日本語"，属有意的原生语言自标识）100% 覆盖。

## 3. 验证（仅本地合成数据，未触碰真实文件/生产数据）

- e2e 全量 22/22 通过：既有 `e2e.spec`（13，中文全流程：扫描/视图/搜索/提案回收站+撤销/denied/重扫回归/范围切换）+ `language.spec`（1）+ `feedback.spec`（2）+ 新增 `language-en.spec`（6）。
- 新增覆盖：英文扫描摘要/视图/搜索/CSV 口径、中↔英切换与刷新持久、非法旧偏好回退（`zh_CN`→浏览器语言，零报错）、合法旧偏好生效、未翻译回退（es 缺词条→英文、已译词条保持西语、zh-CN 源词不变）、320px 窄窗切换可用、类型行联动回归、英文提案标签。
- 本地环境限制：`cargo test` 无法在本机编译（Rust gnu 工具链落到 Dev-Cpp MinGW 4.9.2 的 ld 不支持 `--high-entropy-va`；msvc 工具链缺 Windows SDK，link.exe 报 LNK1181 kernel32.lib）——**预存环境问题，与本次差异无关**（本次仅改前端 JS，未触 Rust）；发版 CI 在 windows-latest 跑同一测试。已尝试 gnu/msvc/独立 target dir 三条路径并记录。

## 4. 剩余覆盖（不属第一阶段最小范围，如实记录）

- 非目标 7 语词典缺口（回退英文，为既有设计）：es 143 / pt-BR 131 / fr 128 / de 134 / ja 128 / ko 131 / zh-TW 0（472/472 全覆盖；新增词条未译时各语回退英文，与现有回退行为一致）。
- `aiassist.js` 中复制给 AI 助手的提示词正文保持中文：与 `/api/*` 合约描述强耦合（任务禁止改 API 合约），翻译属第二阶段专项。
- `about.js` 诊断报告正文（版本/系统/日志等）按仓库既有约定保持原文（i18n.js 头注："Keep paths, filenames, and diagnostic data as provided"）。
- 320px 窄窗顶栏不换行、页面横向溢出：**基线即如此**（基线 zh 646px / 候选 zh 646px 不变；英文 698px，系英文文案更长），非本次引入，未动 CSS 布局。
- `dlText('')` 空串调用 2 处（`VIEW_HINTS[m]||''` 习惯写法），无可见影响，未改。

## 5. 边界遵守

未改：服务器/API 合约（AI 快照 `types[].ext` 内容保持基线口径）、文件扫描权限、数据内容、缓存/持久化结构、安全边界；九语公开入口与非目标语言全部保留；仅本地合成目录/文件验证；**未 push / 未 merge / 未 deploy**。
