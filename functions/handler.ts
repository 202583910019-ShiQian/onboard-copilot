import {
  mockDocuments, mockChunks, mockGapQuestions, mockStats,
  mockDailyActivity, mockTopicFrequency,
} from './shared/data.ts'
import {
  retrieve, detectConflicts, computeConfidence, buildContext, chunkText,
  computeCoverageHeatmap, CHECKLIST_TEMPLATE, computeChecklistState,
  getJourneyState, recordJourneyQuestion, hydrateJourney,
  buildClusterPrompt, type DraftFAQ, type RetrievedChunk,
} from './shared/logic.ts'

const DEEPSEEK_URL = 'https://api.deepseek.com/v1/chat/completions'
const MODEL = 'deepseek-chat'

const SYSTEM_PROMPT = `你是「小入」——一个专业的职场新人入职助手。

核心规则：
1. 只基于提供的文档内容回答，禁止编造信息
2. 如果文档中有多处相关信息，请综合并指出来源差异
3. 如果检索到的内容无法回答问题，明确说"我在现有文档中没有找到这个问题的答案，建议你直接联系 HR 确认"
4. 回答要简洁、结构清晰，用自然语言表达，不要机械引用原文
5. 关键事实（金额、天数、流程步骤）必须准确还原，不要改写

语气：亲切专业，像熟悉公司情况的老员工在帮新同事。`

const drafts: DraftFAQ[] = []
const checklistStore: Map<string, Set<string>> = new Map()

function readEnv(key: string): string {
  const g = globalThis as unknown as { Deno?: { env: { get(k: string): string | undefined } } }
  if (g.Deno?.env) return g.Deno.env.get(key) ?? ''
  return (globalThis as unknown as { process?: { env: Record<string, string | undefined> } }).process?.env?.[key] ?? ''
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

function routeOf(url: URL): string {
  const segs = url.pathname.split('/').filter(Boolean)
  const last = segs[segs.length - 1] ?? ''
  return last === 'app' ? '' : last
}

async function deepseekStream(
  messages: { role: string; content: string }[],
  maxTokens: number,
  temperature: number,
  key: string,
): Promise<ReadableStream<Uint8Array>> {
  const upstream = await fetch(DEEPSEEK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: MODEL, messages, max_tokens: maxTokens, temperature, stream: true }),
  })
  if (!upstream.ok || !upstream.body) {
    throw new Error(`deepseek_${upstream.status}`)
  }
  const decoder = new TextDecoder()
  const encoder = new TextEncoder()
  let buffer = ''
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = upstream.body!.getReader()
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''
        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed.startsWith('data:')) continue
          const payload = trimmed.slice(5).trim()
          if (payload === '[DONE]') continue
          try {
            const parsed = JSON.parse(payload) as { choices?: { delta?: { content?: string } }[] }
            const text = parsed.choices?.[0]?.delta?.content ?? ''
            if (text) controller.enqueue(encoder.encode(text))
          } catch {
            // ignore keep-alive or partial frames
          }
        }
      }
      controller.close()
    },
  })
}

function fallbackAnswer(chunks: RetrievedChunk[], question: string): string {
  if (chunks.length === 0) {
    return `（演示模式：未填写 DeepSeek Key）\n\n我在现有文档中没有找到这个问题的答案，建议你直接联系 HR 确认。\n\n问题：${question}`
  }
  const top = chunks.slice(0, 3)
  const body = top.map((c, i) => `${i + 1}. ${c.document_name}：${c.content.slice(0, 80)}…`).join('\n')
  return `（演示模式：未填写 DeepSeek Key）\n\n根据知识库检索到的内容，与你问题最相关的信息如下：\n${body}\n\n在右上角「Key」填入你自己的 DeepSeek API Key（仅保存在本机浏览器），即可获得完整的生成式回答。`
}

async function handleChat(req: Request): Promise<Response> {
  const body = await req.json() as {
    question?: string
    history?: { role: 'user' | 'assistant'; content: string }[]
  }
  const question = body.question?.trim() ?? ''
  if (!question) return json({ error: '问题不能为空' }, 400)

  // BYOK: the visitor's own key comes from the browser, never stored server-side.
  const clientKey = (req.headers.get('x-deepseek-key') ?? '').trim()
  const demo = !clientKey

  const chunks = retrieve(question)
  const conflicts = detectConflicts(chunks)
  const confidence = computeConfidence(chunks, question, conflicts.length > 0)
  const hasContext = chunks.length > 0

  const conflictHint = conflicts.length > 0
    ? `\n\n⚠ 注意：检测到以下文档间可能存在冲突信息，请在答复中同时说明两种情况和来源：\n${conflicts.map((c) => `- ${c.topic}（来源：${c.sources.join(' / ')}）`).join('\n')}`
    : ''
  const contextSection = hasContext
    ? `\n\n以下是检索到的相关文档内容，请基于此回答：\n\n${buildContext(chunks)}${conflictHint}`
    : '\n\n（当前知识库中暂无相关文档内容）'

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...(body.history ?? []).slice(-6),
    { role: 'user', content: question + contextSection },
  ]

  const sources = chunks.map((c) => ({
    id: c.id,
    name: c.document_name,
    snippet: c.content.slice(0, 120),
    score: Math.round(c.score * 10) / 10,
  }))

  const encoder = new TextEncoder()
  const isGap = !hasContext || confidence.score < 40
  const meta = JSON.stringify({ sources, confidence, conflicts, gap: isGap })

  const steps = [
    { type: 'analyzing', message: '分析问题意图...' },
    { type: 'retrieving', message: hasContext ? `已检索 ${chunks.length} 个相关片段` : '未找到相关文档' },
  ]
  if (conflicts.length > 0) {
    steps.push({ type: 'conflict', message: `⚠ 检测到 ${conflicts.length} 处文档冲突` })
  }
  steps.push({ type: 'generating', message: '基于证据链生成答复...' })

  const readable = new ReadableStream<Uint8Array>({
    async start(controller) {
      for (const step of steps) {
        controller.enqueue(encoder.encode(`[[STEP]]${JSON.stringify(step)}[[/STEP]]`))
        await new Promise((r) => setTimeout(r, 120))
      }
      controller.enqueue(encoder.encode(`[[META]]${meta}[[/META]]`))
      controller.enqueue(encoder.encode('[[ANSWER_START]]'))

      let fullResponse = ''
      try {
        if (demo) {
          fullResponse = fallbackAnswer(chunks, question)
          for (const piece of fullResponse.match(/[\s\S]{1,24}/g) ?? []) {
            controller.enqueue(encoder.encode(piece))
            await new Promise((r) => setTimeout(r, 30))
          }
        } else {
          const stream = await deepseekStream(messages, 1024, 0.3, clientKey)
          const reader = stream.getReader()
          while (true) {
            const { done, value } = await reader.read()
            if (done) break
            const text = new TextDecoder().decode(value)
            fullResponse += text
            controller.enqueue(value)
          }
        }
      } catch {
        const msg = demo
          ? '抱歉，模型服务暂时不可用，请稍后重试。'
          : '你的 DeepSeek Key 调用失败（可能无效、余额不足或网络异常）。请检查右上角「Key」里的配置；清空 Key 可回到演示模式。'
        controller.enqueue(encoder.encode(msg))
        fullResponse = msg
      }

      if (isGap && !mockGapQuestions.some((g) => !g.resolved && g.question === question)) {
        mockGapQuestions.push({
          id: `gap-${Date.now()}`,
          question,
          asked_at: new Date().toISOString(),
          resolved: false,
        })
        mockStats.gap_count = mockGapQuestions.filter((g) => !g.resolved).length
      }
      mockStats.conversation_count++
      controller.close()
    },
  })

  return new Response(readable, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache',
    },
  })
}

async function handleCluster(req: Request, method: string): Promise<Response> {
  if (method === 'GET') return json({ drafts })

  if (method === 'PATCH') {
    const body = await req.json() as { id: string; action: 'approve' | 'reject'; answer?: string }
    const draft = drafts.find((d) => d.id === body.id)
    if (!draft) return json({ error: '草稿不存在' }, 404)
    draft.status = body.action === 'approve' ? 'approved' : 'rejected'
    if (body.answer) draft.answer = body.answer

    if (body.action === 'approve') {
      const docId = `faq-${Date.now()}`
      const faqContent = `Q: ${draft.representative_question}\nA: ${draft.answer}`
      const docName = `FAQ · ${draft.topic} · ${draft.representative_question.slice(0, 20)}`
      mockDocuments.unshift({
        id: docId,
        name: docName,
        content: faqContent,
        chunk_count: 1,
        created_at: new Date().toISOString(),
      })
      mockChunks.push(...chunkText(faqContent, docId, docName).map((c) => ({ ...c, document_name: docName })))
      mockStats.document_count++
      mockStats.chunk_count++

      for (const q of draft.source_questions) {
        const gap = mockGapQuestions.find((g) => g.question === q)
        if (gap) { gap.resolved = true; gap.resolved_at = new Date().toISOString() }
      }
      mockStats.gap_count = mockGapQuestions.filter((g) => !g.resolved).length
      mockStats.gap_resolved_count = mockGapQuestions.filter((g) => g.resolved).length
    }
    return json({ success: true, draft })
  }

  const openQuestions = mockGapQuestions.filter((g) => !g.resolved).map((g) => g.question)
  if (openQuestions.length === 0) return json({ message: '没有待处理的 Gap 问题', drafts: [] })

  if (!readEnv('DEEPSEEK_API_KEY')) {
    const ts = Date.now()
    const mockDrafts: DraftFAQ[] = [
      {
        id: `draft-${ts}-1`,
        representative_question: '公司有哪些运动健身福利？',
        answer: '公司提供以下运动福利：每月 200 元健身补贴（OA 报销"员工福利"类型）；每季度团建含户外运动；部分园区有篮球场免费使用。',
        priority: 'medium',
        topic: '薪资与福利',
        source_questions: openQuestions.filter((q) => q.includes('健身') || q.includes('运动')),
        created_at: new Date().toISOString(),
        status: 'pending',
      },
      {
        id: `draft-${ts}-2`,
        representative_question: '远程办公如何申请？每月上限多少天？',
        answer: '流程：在企业微信向直属 Leader 申请 → Leader 审批后抄送 HR。每人每月远程不超过 4 天，远程期间需参加所有必要会议并保持在线。远程开发环境请先提交 IT 工单，由 IT 开通内网访问与开发服务器账号。',
        priority: 'high',
        topic: '工作时间与考勤',
        source_questions: openQuestions.filter((q) => q.includes('远程')),
        created_at: new Date().toISOString(),
        status: 'pending',
      },
      {
        id: `draft-${ts}-3`,
        representative_question: '股票期权 / RSU 的归属规则是什么？',
        answer: '公司向 P6 及以上级别员工授予 RSU，4 年归属期（第一年 25%，之后每季度 6.25%）。授予价格以签订日前 30 个交易日均价为准，具体额度见入职 offer 附件。',
        priority: 'high',
        topic: '薪资与福利',
        source_questions: openQuestions.filter((q) => q.includes('期权') || q.includes('RSU') || q.includes('股票')),
        created_at: new Date().toISOString(),
        status: 'pending',
      },
      {
        id: `draft-${ts}-4`,
        representative_question: '跨部门调岗流程是什么？',
        answer: '1. 与目标部门 Leader 沟通意向；2. 现部门 Leader 同意后联合提交调岗申请至 HR；3. 双方部门总监会签；4. HR 办理异动手续，转岗生效日起薪资调整。全流程约 2-4 周。',
        priority: 'medium',
        topic: '绩效与晋升',
        source_questions: openQuestions.filter((q) => q.includes('调岗') || q.includes('转岗')),
        created_at: new Date().toISOString(),
        status: 'pending',
      },
    ]
    for (const d of mockDrafts) {
      if (!drafts.find((e) => e.id === d.id)) drafts.push(d)
    }
    return json({ drafts: drafts.filter((d) => d.status === 'pending') })
  }

  try {
    const upstream = await fetch(DEEPSEEK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${readEnv('DEEPSEEK_API_KEY')}` },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: 'system', content: '你是企业知识管理专家，擅长整理归类问题。只输出合法 JSON，不要 markdown 代码块，不要其他内容。' },
          { role: 'user', content: buildClusterPrompt(openQuestions) },
        ],
        max_tokens: 2048,
        temperature: 0.2,
      }),
    })
    const payload = await upstream.json() as { choices?: { message?: { content?: string } }[] }
    const raw = payload.choices?.[0]?.message?.content ?? '[]'
    const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
    const clusters = JSON.parse(cleaned) as Omit<DraftFAQ, 'id' | 'created_at' | 'status'>[]
    const created = clusters.map((c, i) => ({
      id: `draft-${Date.now()}-${i}`,
      ...c,
      created_at: new Date().toISOString(),
      status: 'pending' as const,
    }))
    drafts.push(...created)
    return json({ drafts: drafts.filter((d) => d.status === 'pending') })
  } catch {
    return json({ error: 'AI 聚类失败，请稍后重试' }, 502)
  }
}

function handleGaps(url: URL, method: string, req: Request): Response | Promise<Response> {
  if (method === 'PATCH') {
    return (async () => {
      const body = await req.json() as { id?: string; ids?: string[]; resolved: boolean }
      const ids = body.ids ?? (body.id ? [body.id] : [])
      if (!ids.length) return json({ error: '缺少 id' }, 400)
      for (const id of ids) {
        const gap = mockGapQuestions.find((g) => g.id === id)
        if (gap) {
          gap.resolved = body.resolved
          gap.resolved_at = body.resolved ? new Date().toISOString() : undefined
        }
      }
      mockStats.gap_count = mockGapQuestions.filter((g) => !g.resolved).length
      mockStats.gap_resolved_count = mockGapQuestions.filter((g) => g.resolved).length
      return json({ success: true })
    })()
  }

  const filter = url.searchParams.get('filter') ?? 'all'
  const search = url.searchParams.get('q') ?? ''
  let gaps = [...mockGapQuestions]
  if (filter === 'open') gaps = gaps.filter((g) => !g.resolved)
  if (filter === 'resolved') gaps = gaps.filter((g) => g.resolved)
  if (search) gaps = gaps.filter((g) => g.question.includes(search))
  gaps.sort((a, b) => new Date(b.asked_at).getTime() - new Date(a.asked_at).getTime())
  return json({ gaps })
}

function handleChecklist(url: URL, method: string, req: Request): Response | Promise<Response> {
  if (method === 'GET') {
    const sessionId = url.searchParams.get('session') ?? 'default'
    const dayOffset = parseInt(url.searchParams.get('day') ?? '1', 10)
    const completed = Array.from(checklistStore.get(sessionId) ?? [])
    return json({ checklist: CHECKLIST_TEMPLATE, state: computeChecklistState(completed, dayOffset) })
  }
  return (async () => {
    const body = await req.json() as {
      session_id: string
      task_id?: string
      completed?: boolean
      hydrate?: string[]
    }
    if (!checklistStore.has(body.session_id)) checklistStore.set(body.session_id, new Set())
    const set = checklistStore.get(body.session_id)!
    if (body.hydrate) for (const id of body.hydrate) set.add(id)
    if (body.task_id != null && body.completed != null) {
      if (body.completed) set.add(body.task_id)
      else set.delete(body.task_id)
    }
    return json({ checklist: CHECKLIST_TEMPLATE, state: computeChecklistState(Array.from(set), 1) })
  })()
}

function handleJourney(url: URL, method: string, req: Request): Response | Promise<Response> {
  if (method === 'GET') {
    return json({ journey: getJourneyState(url.searchParams.get('session') ?? 'default') })
  }
  return (async () => {
    const body = await req.json() as {
      session_id: string
      question?: string
      hydrate?: { topic_counts: Record<string, number>; created_at: string }
    }
    if (body.hydrate) hydrateJourney(body.session_id, body.hydrate.topic_counts, body.hydrate.created_at)
    if (body.question) recordJourneyQuestion(body.session_id, body.question)
    return json({ journey: getJourneyState(body.session_id) })
  })()
}

async function handleUpload(req: Request, method: string): Promise<Response> {
  if (method === 'GET') {
    return json({
      documents: mockDocuments.map((d) => ({
        id: d.id, name: d.name, chunk_count: d.chunk_count, created_at: d.created_at,
      })),
    })
  }
  if (method === 'DELETE') {
    const { id } = await req.json() as { id: string }
    const idx = mockDocuments.findIndex((d) => d.id === id)
    if (idx !== -1) {
      mockStats.chunk_count -= mockDocuments[idx].chunk_count
      mockDocuments.splice(idx, 1)
      mockStats.document_count--
    }
    return json({ success: true })
  }

  const form = await req.formData()
  const file = form.get('file') as File | null
  if (!file) return json({ error: '未收到文件' }, 400)
  if (file.size > 20 * 1024 * 1024) return json({ error: '文件不能超过 20MB' }, 400)

  const isText = file.type.startsWith('text/') || /\.(txt|md|csv)$/i.test(file.name)
  if (!isText) {
    return json({
      error: '线上环境暂不支持解析 PDF/DOCX。请上传 .txt / .md 文本文件，或使用内置的 4 份示例文档演示。',
    }, 415)
  }

  const text = (await file.text()).trim()
  if (!text) return json({ error: '文档内容为空，请检查文件' }, 400)

  const docId = `doc-${Date.now()}`
  const chunks = chunkText(text, docId, file.name)
  mockDocuments.unshift({
    id: docId, name: file.name, content: text,
    chunk_count: chunks.length, created_at: new Date().toISOString(),
  })
  mockChunks.push(...chunks.map((c) => ({ ...c, document_name: file.name })))
  mockStats.document_count++
  mockStats.chunk_count += chunks.length
  return json({ success: true, name: file.name, chunk_count: chunks.length })
}

export async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url)
  const method = req.method.toUpperCase()
  const route = routeOf(url)

  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-Deepseek-Key',
      },
    })
  }

  try {
    switch (route) {
      case 'chat':
        if (method !== 'POST') return json({ error: 'method_not_allowed' }, 405)
        return await handleChat(req)
      case 'cluster':
        return await handleCluster(req, method)
      case 'gaps':
        return await handleGaps(url, method, req)
      case 'stats':
        return json({
          stats: mockStats,
          daily_activity: mockDailyActivity,
          topic_frequency: mockTopicFrequency,
        })
      case 'heatmap':
        return json({ heatmap: computeCoverageHeatmap() })
      case 'checklist':
        return await handleChecklist(url, method, req)
      case 'journey':
        return await handleJourney(url, method, req)
      case 'upload':
        return await handleUpload(req, method)
      case '':
        return json({ ok: true, service: 'onboarding-copilot', routes: ['chat', 'cluster', 'gaps', 'stats', 'heatmap', 'checklist', 'journey', 'upload'] })
      default:
        return json({ error: 'not_found', route }, 404)
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'unknown_error'
    return json({ error: 'internal_error', message }, 500)
  }
}
