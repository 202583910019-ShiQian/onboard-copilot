# Onboard Copilot · 新人入职问答 Copilot

> 给没有专职 HR 的小团队，一个「每个回答都带出处」的入职问答 Copilot。

新员工问制度、报销、IT 配置时，它先公开检索了哪些文档片段、哪两处说法互相矛盾、置信度怎么算出来的，再给结论；答不上来的问题自动进入 HR 的待补清单，核实后补回知识库。

在线演示（免登录）：<https://lab-onboard-ukt5rbfmjsq.qoder.website>

![首页](docs/submission/shots/01-home.png)

## 它解决的问题

入职第一个月，答案散落在员工手册、报销流程、IT 配置说明里；同一件事两份文档还可能互相打架（示例数据里「组会周三还是周四」就是典型情况）。模型把矛盾含糊过去，错误就会被当成制度执行。缺少专职 HR 的组织更吃亏：既没有知识库，也没有预算上客服系统。

这个项目把「可信」放在第一位：

- **答必有据**：没有来源，就不下结论；
- **冲突不糊弄**：把两种说法都摊开，而不是替公司统一口径；
- **未知要留痕**：答不上来的问题进入 Gap 池，形成「提问 → 补文档 → 可检索」的闭环。

## 核心能力

| 能力 | 用户看到什么 | 实现位置 |
| --- | --- | --- |
| 证据链 | 推理步骤、Top 5 来源片段与相关度 | `functions/handler.ts` → `handleChat` |
| 冲突检测 | 「周三 vs 周四」并按文档分组提示 | `functions/shared/logic.ts` → `detectConflicts` |
| 置信度 | 0–100 分、加减分原因、高/中/低 | `computeConfidence` |
| Gap 自愈 | 待补问题 → 聚类起草 → 审批入库 | `handleCluster` / `handleGaps` |
| 覆盖热力图 | 8 个话题的文档缺口与风险等级 | `computeCoverageHeatmap` |
| 入职地图 | 第 1 / 3 / 7 / 14 天话题进度 | `getJourneyState` |

![对话](docs/submission/shots/02-chat.png)

## 技术架构

- 前端：Next.js 14 App Router + Tailwind CSS，`output: 'export'` 纯静态导出（12 个页面）
- 后端：1 个同域 Edge Function，按路径分发：

  `chat` · `gaps` · `cluster` · `stats` · `heatmap` · `checklist` · `journey` · `upload`

- 检索：中文二元切词 + 词频打分，取 Top 5 片段（演示规模下零依赖、可解释）
- 冲突判定：同一话题出现不同数字/星期，且上下文相似度达标才判冲突，最多同时报 2 处
- 生成：DeepSeek Chat 流式输出，提示词强制「只基于检索内容回答、冲突两边都讲」
- BYOK：访客可填自己的 DeepSeek Key，只存 `localStorage`，随 `X-DeepSeek-Key` 请求头发给同域接口，服务端不落库

```
app/                页面（首页 / 对话 / HR 后台 / 入职地图）
components/         布局、入职地图视图
functions/
  handler.ts        Edge Function 入口与 8 条路由
  shared/logic.ts   检索、冲突、置信度、热力图、Gap 聚类提示词
  shared/data.ts    示例文档、Gap、统计等演示数据
lib/                前端请求封装与路径工具
dev/preview-server 本地静态预览 + Function 同端口代理
docs/submission/    参赛材料与截图
```

## 本地运行

需要 Node.js 20+（预览脚本使用原生 TypeScript 类型擦除，建议 22+）。

```bash
npm install
npm run build      # 静态导出到 out/
npm run preview    # http://127.0.0.1:4173 ，接口与页面同端口
```

只想看界面也可以 `npm run dev`，但 `/chat`、`/gaps` 等接口只在预览脚本或部署环境中可用。

### 环境变量

复制 `.env.local.example` 为 `.env.local`。全部可选：

- `DEEPSEEK_API_KEY`：服务端 Key，仅用于 `/cluster` 在无人填 Key 时调用（不填则返回内置草稿）
- 访客无需任何配置即可体验检索、来源、置信度、冲突检测

## 接口一览

| 路由 | 方法 | 说明 |
| --- | --- | --- |
| `/chat` | POST | 问答流式响应：步骤帧 → 元信息 → 正文 |
| `/gaps` | GET / PATCH | 待补问题列表与解决状态 |
| `/cluster` | GET / POST / PATCH | 聚类起草、审批入库 |
| `/upload` | GET / POST / DELETE | 文本文档上传、切片入索引 |
| `/heatmap` | GET | 话题覆盖与风险 |
| `/stats` | GET | 运营统计与 14 天活跃度 |
| `/checklist` | GET / POST | 入职任务清单 |
| `/journey` | GET / POST | 话题进度与下一站 |

![HR 数据中心](docs/submission/shots/03-dashboard.png)

## 已知边界

- 演示数据保存在实例内存中，冷启动会回到初始状态；真实业务请替换为持久化存储
- 检索是轻量关键词方案，适合千级文档以下；更大规模建议接入向量检索
- 线上仅解析 `txt / md / csv`（≤20MB），PDF/DOCX 解析未上线
- 静态站按目录导出：独立打开子页面时请在路径后保留 `index.html`

## 部署

项目使用 [Qoder Sites](https://qoder.com) 部署：静态产物 + 同域 Edge Function，一条命令发布。也可以用任意静态托管 + 自行部署 `functions/handler.ts`。

## License

MIT
