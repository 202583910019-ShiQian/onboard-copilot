# AGENTS.md — Onboard Copilot

## 项目定位
给小团队的入职问答 Copilot：检索公司文档回答新人问题，答案必须带来源与置信度；检测文档间的说法冲突；答不上来的问题进入 Gap 池，聚类起草后由 HR 审批补回知识库。

## 技术栈
- 框架：Next.js 14 App Router，`output: 'export'` 纯静态导出（`trailingSlash: true`）
- 样式：Tailwind CSS + Radix
- 后端：单个同域 Edge Function `functions/handler.ts`，按路径分发 8 条路由
- 数据：`functions/shared/data.ts` 内存演示数据（无真实数据库）
- LLM：DeepSeek Chat（`https://api.deepseek.com/v1/chat/completions`，流式）
- 部署：Qoder Sites；本地预览用 `dev/preview-server.mjs`

## 目录
```
app/                   页面：/ /chat /hr/{dashboard,gaps,cluster,upload,heatmap} /journey/demo
components/            布局与视图组件
functions/
  handler.ts           Function 入口、路由、CORS、流式响应帧
  shared/logic.ts      检索、冲突检测、置信度、Gap、话题、清单、热力图
  shared/data.ts       文档、Gap、统计等演示数据
lib/                   前端请求封装与路径工具
dev/preview-server.mjs 静态预览 + /functions/v1/app 代理到 handler
docs/submission/       参赛材料与截图
```

## 关键约定
- 答案只基于检索片段；无来源不编造，冲突两边都讲，最多同时报 2 处
- 置信度 <40 或检索为空 → 记 Gap；≥70 高，≥40 中
- 访客 BYOK：DeepSeek Key 存 `localStorage` 的 `oc_deepseek_key`，以 `X-DeepSeek-Key` 头发给同域接口，服务端不落库
- `DEEPSEEK_API_KEY` 只允许服务端使用，禁止出现在 `"use client"` 文件或 `NEXT_PUBLIC_*` 变量
- `.env.local.example` 只放占位符
- 子页面深链使用 `/x/index.html`（静态导出每个目录仅有该文件）
- 上传仅支持 `txt/md/csv`，≤20MB；PDF/DOCX 返回 415
- 新增路由需同时更新 `handler.ts` 路由表与 README 接口表
