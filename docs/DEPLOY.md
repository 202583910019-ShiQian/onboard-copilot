# 部署到 Qoder Sites

## 1. 准备环境变量

复制 `.env.local.example` 为 `.env.local`，填入真实值：

```
DEEPSEEK_API_KEY=sk-xxxxxxxx
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_KEY=eyJ...
```

**不填 Supabase 变量也能跑**：系统自动切换 mock 模式，用内置假数据演示全流程。

## 2. 本地验证

```bash
npm install
npm run dev
# 访问 http://localhost:3000
```

## 3. Supabase 初始化（可选）

在 Supabase Dashboard → SQL Editor 执行 `docs/supabase-schema.sql`。

## 4. 部署到 Qoder Sites

按照 Qoder 文档说明操作（以下基于你提供的流程）：

**方式 A：在 Qoder 对话里说**
> "部署到 Sites"

**方式 B：CLI**
```bash
qoder sites deploy
```

**方式 C：发布面板**
点击侧边栏 Sites 入口 → 发布。

## 5. 在 Qoder Sites 填写环境变量

部署成功前，在 Sites 配置面板里填入上面的 4 个环境变量，否则会白屏。

## 6. 上线检查

- [ ] 首页两个角色入口都能点开
- [ ] HR 上传页可以拖拽文件（mock 模式下文件不会真正解析）
- [ ] 新人对话页能收到流式回复
- [ ] Gap 页面能看到未覆盖问题列表
- [ ] 刷新 `/chat` 不 404
- [ ] 手机打开首页布局正常

## 演示剧本（3 分钟）

1. **痛点**（30s）：HR 每天重复回答相同问题，新人不知道找谁问
2. **HR 视角**（60s）：拖入员工手册 → 系统解析 → 知识库建好
3. **新人视角**（60s）：输入"年假怎么申请" → 流式回答 + 引用来源
4. **闭环**（30s）：问一个文档里没有的问题 → 自动记录 → HR Gap 页面可见
