import { mockChunks, mockGapQuestions, type MockChunk } from './data.ts'

export interface RetrievedChunk {
  id: string
  document_id: string
  document_name: string
  content: string
  score: number
}

// CJK text has no spaces, so single-token matching misses natural questions.
// Character bigrams give a usable keyword proxy for the demo knowledge base.
export function tokenize(query: string): string[] {
  const cleaned = query.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  const terms: string[] = []
  for (const seg of cleaned.split(/\s+/).filter(Boolean)) {
    if (/[\u4e00-\u9fff]/.test(seg)) {
      if (seg.length >= 2) {
        for (let i = 0; i < seg.length - 1; i++) terms.push(seg.slice(i, i + 2))
      } else {
        terms.push(seg)
      }
    } else {
      terms.push(seg)
    }
  }
  return Array.from(new Set(terms))
}

function scoreChunk(terms: string[], text: string): number {
  const lower = text.toLowerCase()
  let score = 0
  for (const term of terms) {
    let idx = lower.indexOf(term)
    while (idx !== -1) {
      score += 1
      idx = lower.indexOf(term, idx + term.length)
    }
  }
  return score
}

export function retrieve(query: string, topK = 5): RetrievedChunk[] {
  const terms = tokenize(query)
  if (terms.length === 0) return []
  return mockChunks
    .map((c: MockChunk) => ({ ...c, score: scoreChunk(terms, c.content) }))
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
}

export interface Conflict { topic: string; sources: string[] }

const NUMERIC_RE = /(\d+)\s*(天|个月|小时|元|%|次|年|周)/g
const WEEKDAY_RE = /(周[一二三四五六日])/g

function extractContext(text: string, target: string): string {
  const idx = text.indexOf(target)
  if (idx < 0) return ''
  const start = Math.max(0, idx - 10)
  const end = Math.min(text.length, idx + target.length + 10)
  return text.slice(start, end).replace(/[，。；：、\s]/g, '')
}

function bigrams(text: string): string[] {
  const out: string[] = []
  for (let i = 0; i < text.length - 1; i++) out.push(text.slice(i, i + 2))
  return out
}

const UNIT_WORDS = new Set(['小时', '个月', '天', '元', '年', '周', '次'])

function contextMatchScore(ctxA: string, ctxB: string): number {
  const setB = new Set(bigrams(ctxB))
  const seen = new Set<string>()
  let score = 0
  for (const bg of bigrams(ctxA)) {
    if (seen.has(bg) || setB.has(bg) === false) continue
    seen.add(bg)
    if (UNIT_WORDS.has(bg)) continue
    if (/^\d+$/.test(bg)) continue
    score++
  }
  return score
}

export function detectConflicts(chunks: RetrievedChunk[]): Conflict[] {
  if (chunks.length < 2) return []

  const tokens = chunks.map((c) => {
    const nums = Array.from(c.content.matchAll(NUMERIC_RE))
      .map((m) => ({ full: m[0], unit: m[2], value: m[1] }))
    const days = Array.from(c.content.matchAll(WEEKDAY_RE))
      .map((m) => ({ full: m[0], unit: '周', value: m[0] }))
    return { chunk: c, numbers: [...nums, ...days] }
  })

  const scored: { conflict: Conflict; score: number; pairKey: string }[] = []
  for (let i = 0; i < tokens.length; i++) {
    for (let j = i + 1; j < tokens.length; j++) {
      const a = tokens[i], b = tokens[j]
      if (a.chunk.document_name === b.chunk.document_name) continue
      for (const na of a.numbers) {
        for (const nb of b.numbers) {
          if (na.unit !== nb.unit || na.value === nb.value) continue
          const ctxA = extractContext(a.chunk.content, na.full)
          const ctxB = extractContext(b.chunk.content, nb.full)
          // Require the two numbers to sit in a genuinely similar context;
          // a single shared unit word is not enough.
          const match = contextMatchScore(ctxA, ctxB)
          if (match < 3) continue
          const pairKey = [a.chunk.document_name, b.chunk.document_name].sort().join('|')
          scored.push({
            pairKey,
            score: match,
            conflict: {
              topic: `${na.full} vs ${nb.full}`,
              sources: [a.chunk.document_name, b.chunk.document_name],
            },
          })
        }
      }
    }
  }

  const bestByPair = new Map<string, { conflict: Conflict; score: number }>()
  for (const item of scored) {
    const current = bestByPair.get(item.pairKey)
    if (!current || item.score > current.score) bestByPair.set(item.pairKey, item)
  }

  return Array.from(bestByPair.values())
    .sort((x, y) => y.score - x.score)
    .slice(0, 2)
    .map((s) => s.conflict)
}

export interface ConfidenceScore {
  score: number
  factors: string[]
  level: 'high' | 'medium' | 'low'
}

export function computeConfidence(
  chunks: RetrievedChunk[],
  question: string,
  hasConflict: boolean,
): ConfidenceScore {
  const factors: string[] = []
  let score = 0

  score += Math.min(chunks.length * 10, 30)
  if (chunks.length >= 3) factors.push(`检索到 ${chunks.length} 个相关片段`)
  else if (chunks.length > 0) factors.push(`仅 ${chunks.length} 个相关片段，覆盖有限`)
  else factors.push('未找到相关文档片段')

  const topScore = chunks[0]?.score ?? 0
  score += Math.min(topScore * 8, 40)
  if (topScore >= 3) factors.push('最佳匹配片段高度相关')
  else if (topScore >= 1) factors.push('最佳匹配片段中度相关')

  const uniqueDocs = new Set(chunks.map((c) => c.document_name)).size
  score += Math.min(uniqueDocs * 10, 20)
  if (uniqueDocs >= 2) factors.push(`来自 ${uniqueDocs} 个独立文档，交叉验证`)

  if (question.length >= 10) {
    score += 10
    factors.push('问题表述具体清晰')
  }

  if (hasConflict) {
    score = Math.max(score - 15, 20)
    factors.push('⚠ 检测到文档间信息冲突')
  }

  score = Math.round(score)
  const level: 'high' | 'medium' | 'low' =
    score >= 70 ? 'high' : score >= 40 ? 'medium' : 'low'
  return { score, factors, level }
}

export function buildContext(chunks: RetrievedChunk[]): string {
  return chunks
    .map((c, i) => `【文档片段 ${i + 1}】来源：${c.document_name}\n${c.content}`)
    .join('\n\n---\n\n')
}

export function chunkText(
  text: string,
  documentId: string,
  documentName: string,
  chunkSize = 500,
  overlap = 100,
): Omit<RetrievedChunk, 'score'>[] {
  const chunks: Omit<RetrievedChunk, 'score'>[] = []
  let start = 0
  let idx = 0
  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length)
    chunks.push({
      id: `${documentId}-chunk-${idx++}`,
      document_id: documentId,
      document_name: documentName,
      content: text.slice(start, end),
    })
    if (end === text.length) break
    start += chunkSize - overlap
  }
  return chunks
}

export interface Topic {
  id: string
  label: string
  icon: string
  milestone_day: number
  keywords: string[]
  description: string
}

export const TOPIC_TAXONOMY: Topic[] = [
  { id: 'onboarding',   label: '入职手续',     icon: '🏢', milestone_day: 1,  keywords: ['入职', '材料', '证件', '工位', '停车', '餐厅', '前台', '登记', '工牌'],          description: '入职第一天需要的证件、工位、设备等' },
  { id: 'it',           label: 'IT 设备与系统', icon: '💻', milestone_day: 1,  keywords: ['电脑', '设备', '账号', '邮箱', '企业微信', 'vpn', 'it', '工单', '系统'],        description: '账号开通、设备领取、IT 工单' },
  { id: 'salary',       label: '薪资与福利',    icon: '💰', milestone_day: 1,  keywords: ['工资', '薪资', '发薪', '补贴', '福利', '保险', '公积金', '商业险', '体检'],    description: '薪资结构、五险一金、节日福利' },
  { id: 'schedule',     label: '工作时间与考勤', icon: '🕘', milestone_day: 1,  keywords: ['上班', '工作时间', '打卡', '考勤', '弹性', '午休', '加班', '核心时段', '组会'], description: '上班时间、弹性制度、加班规定' },
  { id: 'leave',        label: '假期制度',      icon: '🏖️', milestone_day: 3,  keywords: ['年假', '请假', '病假', '婚假', '产假', '陪产', '假期', '休假', '哺乳假'],     description: '年假天数、各类假期申请流程' },
  { id: 'expense',      label: '报销与财务',    icon: '🧾', milestone_day: 3,  keywords: ['报销', '发票', '审批', '差旅', '备用金', '打款', 'oa', '财务', '额度'],       description: '报销流程、差旅标准、审批权限' },
  { id: 'performance',  label: '绩效与晋升',    icon: '📈', milestone_day: 7,  keywords: ['绩效', '晋升', 'okr', '评级', '年终奖', '调薪', '转正', '答辩', 's级', 'a级'], description: '绩效周期、晋升通道、年终奖规则' },
  { id: 'culture',      label: '团队文化',      icon: '🤝', milestone_day: 7,  keywords: ['文化', '团队', '活动', '规范', '沟通', '协作', '会议', '下午茶'],              description: '公司文化、团队活动、协作规范' },
]

export function detectTopic(text: string): string {
  const lower = text.toLowerCase()
  for (const topic of TOPIC_TAXONOMY) {
    if (topic.keywords.some((kw) => lower.includes(kw))) return topic.id
  }
  return 'other'
}

export function detectTopics(text: string): string[] {
  const lower = text.toLowerCase()
  return TOPIC_TAXONOMY
    .filter((t) => t.keywords.some((kw) => lower.includes(kw)))
    .map((t) => t.id)
}

export interface TopicCoverage {
  topic_id: string
  label: string
  icon: string
  questions_asked: number
  gap_count: number
  chunk_count: number
  coverage_score: number
  risk_level: 'safe' | 'watch' | 'danger'
}

export function computeRisk(score: number, gaps: number): 'safe' | 'watch' | 'danger' {
  if (score >= 70 && gaps <= 1) return 'safe'
  if (score < 30 || gaps >= 3) return 'danger'
  return 'watch'
}

export function computeCoverageHeatmap(): TopicCoverage[] {
  return TOPIC_TAXONOMY.map((topic) => {
    const chunks = mockChunks.filter((c) =>
      topic.keywords.some((kw) => c.content.toLowerCase().includes(kw)),
    ).length
    const gaps = mockGapQuestions.filter(
      (g) => !g.resolved && detectTopic(g.question) === topic.id,
    ).length
    const rawScore = Math.min(chunks * 15, 70)
    const gapPenalty = Math.min(gaps * 15, 40)
    const score = Math.max(0, rawScore - gapPenalty)
    return {
      topic_id: topic.id,
      label: topic.label,
      icon: topic.icon,
      questions_asked: 0,
      gap_count: gaps,
      chunk_count: chunks,
      coverage_score: score,
      risk_level: computeRisk(score, gaps),
    }
  })
}

export interface ChecklistTask {
  id: string
  title: string
  description: string
  day: number
  topic_id: string
  category: 'onboarding' | 'it' | 'hr' | 'training'
  priority: 'must' | 'should' | 'nice'
}

export const CHECKLIST_TEMPLATE: ChecklistTask[] = [
  { id: 't-1',  day: 1, topic_id: 'onboarding', category: 'onboarding', priority: 'must',   title: '携带入职材料报到',   description: '身份证、学历证书、离职证明、1寸照片2张、银行卡' },
  { id: 't-2',  day: 1, topic_id: 'it',         category: 'it',         priority: 'must',   title: '领取 IT 设备',       description: '前台领取电脑及配件，签资产登记表' },
  { id: 't-3',  day: 1, topic_id: 'it',         category: 'it',         priority: 'must',   title: '开通企业微信账号',   description: 'HR 会在当天 9:00 拉入企业微信' },
  { id: 't-4',  day: 1, topic_id: 'it',         category: 'it',         priority: 'must',   title: '开通邮箱',           description: 'IT 在 2 小时内发送账号到私人邮箱' },
  { id: 't-5',  day: 1, topic_id: 'onboarding', category: 'hr',         priority: 'must',   title: '签订劳动合同',       description: '与 HR 完成合同签署流程' },
  { id: 't-6',  day: 2, topic_id: 'it',         category: 'it',         priority: 'should', title: '申请 VPN 访问权限',  description: '提交 IT 工单，1-2 个工作日完成' },
  { id: 't-7',  day: 3, topic_id: 'schedule',   category: 'training',   priority: 'must',   title: '阅读员工手册',       description: '了解工作时间、考勤、弹性制度' },
  { id: 't-8',  day: 3, topic_id: 'expense',    category: 'training',   priority: 'should', title: '熟悉报销流程',       description: '阅读报销文档，了解 OA 系统提交流程' },
  { id: 't-9',  day: 3, topic_id: 'leave',      category: 'training',   priority: 'should', title: '了解假期制度',       description: '年假、病假、各类带薪假规则' },
  { id: 't-10', day: 7, topic_id: 'salary',     category: 'hr',         priority: 'must',   title: '确认薪资与福利',     description: '与 HR 确认发薪日、社保基数、商业险' },
  { id: 't-11', day: 7, topic_id: 'performance',category: 'training',   priority: 'should', title: '理解绩效评估体系',   description: '季度 OKR、年度评定、S/A/B/C/D 分级' },
  { id: 't-12', day: 14,topic_id: 'culture',    category: 'training',   priority: 'nice',   title: '参加入职培训',       description: '新员工集中培训，了解公司文化与业务' },
]

export interface ChecklistState {
  completed_ids: string[]
  completion_pct: number
  by_day: Record<number, { total: number; done: number }>
  next_task: ChecklistTask | null
  overdue: ChecklistTask[]
}

export function computeChecklistState(completedIds: string[], dayOffset: number): ChecklistState {
  const completion_pct = Math.round((completedIds.length / CHECKLIST_TEMPLATE.length) * 100)
  const by_day: Record<number, { total: number; done: number }> = {}
  for (const t of CHECKLIST_TEMPLATE) {
    by_day[t.day] ??= { total: 0, done: 0 }
    by_day[t.day].total++
    if (completedIds.includes(t.id)) by_day[t.day].done++
  }
  const uncompleted = CHECKLIST_TEMPLATE.filter((t) => !completedIds.includes(t.id))
  const next_task = uncompleted.sort((a, b) => a.day - b.day)[0] ?? null
  const overdue = uncompleted.filter((t) => t.day < dayOffset && t.priority === 'must')
  return { completed_ids: completedIds, completion_pct, by_day, next_task, overdue }
}

export interface TopicProgress {
  topic_id: string
  label: string
  icon: string
  milestone_day: number
  explored: boolean
  question_count: number
  description: string
}

export interface JourneyState {
  session_id: string
  day_offset: number
  topic_progress: TopicProgress[]
  completion_pct: number
  suggested_next: TopicProgress | null
  total_questions: number
}

export const journeyStore: Map<string, { topics: Map<string, number>; created_at: string }> = new Map()

export function recordJourneyQuestion(sessionId: string, question: string, createdAt?: string): void {
  if (!journeyStore.has(sessionId)) {
    journeyStore.set(sessionId, { topics: new Map(), created_at: createdAt ?? new Date().toISOString() })
  }
  const entry = journeyStore.get(sessionId)!
  for (const t of detectTopics(question)) {
    entry.topics.set(t, (entry.topics.get(t) ?? 0) + 1)
  }
}

export function hydrateJourney(sessionId: string, topicCounts: Record<string, number>, createdAt: string): void {
  journeyStore.set(sessionId, { topics: new Map(Object.entries(topicCounts)), created_at: createdAt })
}

export function getJourneyState(sessionId: string): JourneyState {
  const entry = journeyStore.get(sessionId) ?? { topics: new Map<string, number>(), created_at: new Date().toISOString() }
  const dayOffset = Math.max(
    1,
    Math.floor((Date.now() - new Date(entry.created_at).getTime()) / (1000 * 60 * 60 * 24)) + 1,
  )
  const topicProgress: TopicProgress[] = TOPIC_TAXONOMY.map((topic) => {
    const count = entry.topics.get(topic.id) ?? 0
    return {
      topic_id: topic.id,
      label: topic.label,
      icon: topic.icon,
      milestone_day: topic.milestone_day,
      explored: count > 0,
      question_count: count,
      description: topic.description,
    }
  })
  const explored = topicProgress.filter((t) => t.explored).length
  const completion_pct = Math.round((explored / TOPIC_TAXONOMY.length) * 100)
  const unexplored = topicProgress
    .filter((t) => !t.explored)
    .sort((a, b) => a.milestone_day - b.milestone_day)
  return {
    session_id: sessionId,
    day_offset: dayOffset,
    topic_progress: topicProgress,
    completion_pct,
    suggested_next: unexplored[0] ?? null,
    total_questions: Array.from(entry.topics.values()).reduce((a, b) => a + b, 0),
  }
}

export interface ClusterResult {
  representative_question: string
  answer: string
  priority: 'high' | 'medium' | 'low'
  topic: string
  source_questions: string[]
}

export interface DraftFAQ extends ClusterResult {
  id: string
  created_at: string
  status: 'pending' | 'approved' | 'rejected'
}

export function buildClusterPrompt(questions: string[]): string {
  const list = questions.map((q, i) => `${i + 1}. ${q}`).join('\n')
  return `以下是员工在入职助手中提出的、当前知识库无法回答的问题：

${list}

请完成：
1. 将语义相似的问题归为同一组（至少 1 个问题即可成组）
2. 为每组生成：
   a. 标准化代表问题（简洁、通用）
   b. 详细参考答案草稿（150字以内，友好、实用）
   c. 优先级：high（影响日常工作，需立刻补充）/ medium（影响入职体验）/ low（可选了解）
   d. 话题分类（从以下选一个：入职手续、IT设备与系统、薪资与福利、工作时间与考勤、假期制度、报销与财务、绩效与晋升、团队文化）

只输出 JSON 数组，格式如下，不要其他任何文字：
[
  {
    "representative_question": "...",
    "answer": "...",
    "priority": "high|medium|low",
    "topic": "...",
    "source_questions": ["原始问题1", "原始问题2"]
  }
]`
}
