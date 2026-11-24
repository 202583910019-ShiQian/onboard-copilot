'use client'

import { useState, useRef, useEffect, useCallback, Suspense } from 'react'
import {
  Send, Loader2, FileText, AlertCircle, Sparkles, RefreshCw,
  MapPin, ChevronRight, X, Search, Brain, Zap, AlertTriangle, CheckCircle2,
  ListChecks, Circle, KeyRound, ArrowUpRight,
} from 'lucide-react'
import { SUGGESTED_QUESTIONS } from '@/lib/questions'
import { api } from '@/lib/api'
import { JourneyState, TopicProgress } from '@/lib/journey'
import { ChecklistTask, ChecklistState } from '@/lib/checklist'
import { pageHref } from '@/lib/paths'
import { useSearchParams } from 'next/navigation'
import SiteHeader from '@/components/SiteHeader'

interface Source {
  id: string
  name: string
  snippet: string
  score: number
}

interface Conflict { topic: string; sources: string[] }

interface Confidence {
  score: number
  factors: string[]
  level: 'high' | 'medium' | 'low'
}

interface ReasoningStep {
  type: 'analyzing' | 'retrieving' | 'conflict' | 'generating'
  message: string
}

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  sources?: Source[]
  confidence?: Confidence
  conflicts?: Conflict[]
  reasoning?: ReasoningStep[]
  isGap?: boolean
  timestamp: Date
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) as T : fallback
  } catch {
    return fallback
  }
}

const STEP_COLOR: Record<ReasoningStep['type'], string> = {
  analyzing: 'text-ochre',
  retrieving: 'text-forest',
  conflict: 'text-vermilion',
  generating: 'text-forest',
}

function Trace({ steps }: { steps: ReasoningStep[] }): React.ReactElement | null {
  if (steps.length === 0) return null
  return (
    <div className="w-full border border-line bg-wash sm:max-w-xl">
      <div className="flex items-center justify-between border-b border-line px-3 py-1.5">
        <span className="mono text-[9px] uppercase tracking-[0.22em] text-mutedink">Trace</span>
        <span className="mono text-[9px] uppercase tracking-[0.16em] text-mutedink">{steps.length} steps</span>
      </div>
      <ol className="px-3 py-2">
        {steps.map((step, i) => {
          const Icon = step.type === 'analyzing' ? Brain
            : step.type === 'retrieving' ? Search
            : step.type === 'conflict' ? AlertTriangle
            : Zap
          return (
            <li key={`${step.type}-${i}`} className="grid grid-cols-[1.5rem_1fr] items-start gap-2 border-b border-line py-1.5 last:border-b-0">
              <span className="mono pt-0.5 text-[9px] text-mutedink">{String(i + 1).padStart(2, '0')}</span>
              <span className="flex items-center gap-1.5 text-[11.5px] leading-5 text-ink">
                <Icon className={`h-3 w-3 shrink-0 ${STEP_COLOR[step.type]}`} />
                {step.message}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function ConfidenceCard({ conf }: { conf: Confidence }): React.ReactElement {
  const tone = conf.level === 'high'
    ? { text: 'text-forest', fill: 'bg-forest', label: '高置信度' }
    : conf.level === 'medium'
    ? { text: 'text-ochre', fill: 'bg-ochre', label: '中等置信度' }
    : { text: 'text-vermilion', fill: 'bg-vermilion', label: '低置信度' }
  const filled = Math.max(0, Math.min(10, Math.round(conf.score / 10)))

  return (
    <div className="w-full border border-line bg-surface px-3.5 py-3 sm:max-w-xl">
      <div className="flex items-baseline justify-between">
        <span className="eyebrow">Confidence</span>
        <span className={`mono text-[9px] uppercase tracking-[0.16em] ${tone.text}`}>{tone.label}</span>
      </div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <span className={`num text-3xl leading-none ${tone.text}`}>{conf.score}</span>
        <span className="mono text-[10px] text-mutedink">/ 100</span>
      </div>
      <div className="mt-2.5 flex gap-[3px]" aria-hidden="true">
        {Array.from({ length: 10 }).map((_, i) => (
          <span key={i} className={`h-1.5 flex-1 ${i < filled ? tone.fill : 'bg-wash'}`} />
        ))}
      </div>
      <details className="mt-2 text-[11px]">
        <summary className={`mono cursor-pointer text-[9px] uppercase tracking-[0.14em] ${tone.text}`}>
          查看依据
        </summary>
        <ul className="mt-1.5 space-y-0.5 text-mutedink">
          {conf.factors.map((f, i) => (
            <li key={i} className="leading-5">— {f}</li>
          ))}
        </ul>
      </details>
    </div>
  )
}

function ConflictCard({ conflicts }: { conflicts: Conflict[] }): React.ReactElement {
  return (
    <div className="w-full border border-vermilion bg-blush px-3.5 py-3 sm:max-w-xl">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold text-vermilion">
        <AlertTriangle className="h-3.5 w-3.5" />
        检测到文档冲突 · {conflicts.length} 处
      </p>
      {conflicts.map((c, i) => (
        <div key={i} className="mt-2 border-t border-line pt-2 first:border-t-0 first:pt-0">
          <p className="text-[12px] font-semibold text-ink">{c.topic}</p>
          <p className="mono mt-0.5 text-[9px] uppercase tracking-[0.1em] text-mutedink">
            {c.sources.join(' ↔ ')}
          </p>
        </div>
      ))}
      <p className="mt-2 border-t border-line pt-1.5 text-[10px] text-vermilion">建议 HR 核实后更新文档</p>
    </div>
  )
}

function SourceList({ sources }: { sources: Source[] }): React.ReactElement {
  return (
    <div className="w-full">
      <p className="eyebrow mb-1.5">Evidence · {sources.length} 片段</p>
      <div className="grid gap-1.5 sm:grid-cols-2">
        {sources.map((s, i) => (
          <div key={s.id} className="border border-line bg-surface px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="mono text-[9px] text-mutedink">{String(i + 1).padStart(2, '0')}</span>
              <span className="stamp text-mutedink">rel {s.score}</span>
            </div>
            <p className="mt-1.5 truncate text-[11.5px] font-semibold text-ink">{s.name}</p>
            <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-mutedink">{s.snippet}…</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function ChecklistPanel({
  sessionId,
  onAskTopic,
  onClose,
}: {
  sessionId: string
  onAskTopic: (topicId: string) => void
  onClose: () => void
}): React.ReactElement {
  const [tasks, setTasks] = useState<ChecklistTask[]>([])
  const [state, setState] = useState<ChecklistState | null>(null)

  const load = useCallback(async () => {
    const stored = readJson<string[]>('oc_checklist', [])
    const res = await fetch(api('/checklist'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ session_id: sessionId, hydrate: stored }),
    })
    const data = await res.json() as { checklist: ChecklistTask[]; state: ChecklistState }
    setTasks(data.checklist)
    setState(data.state)
  }, [sessionId])

  useEffect(() => { load() }, [load])

  const toggle = async (id: string) => {
    const current = state?.completed_ids ?? []
    const isCompleted = current.includes(id)
    const next = isCompleted ? current.filter((x) => x !== id) : [...current, id]
    localStorage.setItem('oc_checklist', JSON.stringify(next))

    const res = await fetch(api('/checklist'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ session_id: sessionId, task_id: id, completed: !isCompleted }),
    })
    const data = await res.json() as { state: ChecklistState }
    setState(data.state)
  }

  if (!state) return (
    <div className="flex w-72 max-w-full items-center justify-center border-l border-line bg-surface">
      <Loader2 className="h-5 w-5 animate-spin text-mutedink" />
    </div>
  )

  return (
    <div className="flex w-72 max-w-full flex-col border-l border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <div>
          <p className="eyebrow">Checklist</p>
          <p className="mt-0.5 text-sm font-semibold text-ink">入职任务</p>
        </div>
        <button onClick={onClose} className="p-1.5 text-mutedink hover:text-ink" aria-label="关闭任务清单">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="border-b border-line px-4 py-4">
        <div className="flex items-end justify-between">
          <p className="num text-4xl leading-none text-ink">
            {state.completion_pct}<span className="text-sm text-mutedink">%</span>
          </p>
          <p className="mono text-[9px] uppercase tracking-[0.14em] text-mutedink">
            {state.completed_ids.length} / {tasks.length} 项
          </p>
        </div>
        <div className="mt-2.5 h-1.5 w-full bg-wash">
          <div className="h-full bg-forest transition-all duration-700" style={{ width: `${state.completion_pct}%` }} />
        </div>
        {state.overdue.length > 0 && (
          <p className="mt-3 border border-vermilion px-2 py-1.5 text-[10px] text-vermilion">
            {state.overdue.length} 项必做任务已过期
          </p>
        )}
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3">
        {Object.entries(state.by_day).sort(([a], [b]) => parseInt(a) - parseInt(b)).map(([day, counts]) => {
          const dayTasks = tasks.filter((t) => t.day === parseInt(day))
          return (
            <div key={day}>
              <div className="mb-1.5 flex items-baseline justify-between">
                <span className="mono text-[9px] uppercase tracking-[0.2em] text-mutedink">Day {String(day).padStart(2, '0')}</span>
                <span className="mono text-[9px] text-mutedink">{counts.done}/{counts.total}</span>
              </div>
              <div className="border-t border-line">
                {dayTasks.map((t) => {
                  const done = state.completed_ids.includes(t.id)
                  return (
                    <div key={t.id} className={`flex items-start gap-2 border-b border-line py-2 ${done ? 'opacity-50' : ''}`}>
                      <button onClick={() => toggle(t.id)} className="mt-0.5 shrink-0" aria-label={done ? '标记为未完成' : '标记为完成'}>
                        {done
                          ? <CheckCircle2 className="h-3.5 w-3.5 text-forest" />
                          : <Circle className="h-3.5 w-3.5 text-mutedink transition-colors hover:text-forest" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className={`text-[11.5px] leading-snug ${done ? 'line-through text-mutedink' : 'text-ink'}`}>
                          {t.title}
                          {t.priority === 'must' && !done && <span className="ml-1 text-vermilion">•</span>}
                        </p>
                        <button
                          onClick={() => onAskTopic(t.topic_id)}
                          className="mono mt-0.5 text-[9px] uppercase tracking-[0.1em] text-mutedink transition-colors hover:text-vermilion"
                        >
                          问小入 →
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function JourneyPanel({
  sessionId, onSuggest, onClose,
}: {
  sessionId: string
  onSuggest: (q: string) => void
  onClose: () => void
}): React.ReactElement {
  const [journey, setJourney] = useState<JourneyState | null>(null)

  useEffect(() => {
    if (!sessionId) return
    fetch(api(`/journey?session=${sessionId}`))
      .then((r) => r.json())
      .then((d: { journey: JourneyState }) => setJourney(d.journey))
      .catch(() => {})
  }, [sessionId])

  if (!journey) return (
    <div className="flex w-72 max-w-full items-center justify-center border-l border-line bg-surface">
      <Loader2 className="h-5 w-5 animate-spin text-mutedink" />
    </div>
  )

  return (
    <div className="flex w-72 max-w-full flex-col border-l border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <div>
          <p className="eyebrow">Journey</p>
          <p className="mt-0.5 text-sm font-semibold text-ink">入职地图</p>
        </div>
        <button onClick={onClose} className="p-1.5 text-mutedink hover:text-ink" aria-label="关闭入职地图">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="border-b border-line px-4 py-4">
        <div className="flex items-end justify-between">
          <p className="num text-4xl leading-none text-ink">
            {journey.completion_pct}<span className="text-sm text-mutedink">%</span>
          </p>
          <div className="text-right">
            <p className="mono text-[9px] uppercase tracking-[0.12em] text-mutedink">Day {journey.day_offset}</p>
            <p className="mono text-[9px] uppercase tracking-[0.12em] text-mutedink">{journey.total_questions} 次提问</p>
          </div>
        </div>
        <div className="mt-2.5 h-1.5 w-full bg-wash">
          <div className="h-full bg-vermilion transition-all duration-700" style={{ width: `${journey.completion_pct}%` }} />
        </div>
      </div>

      {journey.suggested_next && (
        <div className="border-b border-line px-4 py-3.5">
          <p className="eyebrow mb-2">建议下一步</p>
          <button
            onClick={() => onSuggest(`请介绍一下公司的${journey.suggested_next!.label}相关政策`)}
            className="w-full border border-ink bg-wash p-3 text-left transition-colors hover:bg-blush"
          >
            <div className="flex items-center gap-2">
              <span className="text-base">{journey.suggested_next.icon}</span>
              <div className="min-w-0 flex-1">
                <p className="text-[11.5px] font-semibold text-ink">{journey.suggested_next.label}</p>
                <p className="mt-0.5 text-[10px] leading-4 text-mutedink">{journey.suggested_next.description}</p>
              </div>
              <ChevronRight className="h-3 w-3 shrink-0 text-vermilion" />
            </div>
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-4 py-3">
        <p className="eyebrow mb-1.5">全部话题</p>
        <div className="border-t border-line">
          {journey.topic_progress.map((t: TopicProgress) => (
            <button
              key={t.topic_id}
              onClick={() => onSuggest(`请介绍一下公司的${t.label}相关政策`)}
              className="flex w-full items-center gap-2.5 border-b border-line py-2 text-left transition-colors hover:bg-paper"
            >
              <span className="w-4 text-center text-[13px]">{t.icon}</span>
              <span className={`flex-1 text-[11px] ${t.explored ? 'font-semibold text-ink' : 'text-mutedink'}`}>{t.label}</span>
              {t.explored
                ? <span className="h-1.5 w-1.5 bg-vermilion" />
                : <span className="mono text-[9px] text-mutedink">{t.milestone_day}D</span>}
            </button>
          ))}
        </div>
      </div>

      <a
        href={pageHref('/journey/demo')}
        className="mono flex items-center justify-between border-t border-line px-4 py-3 text-[9px] uppercase tracking-[0.18em] text-mutedink transition-colors hover:text-ink"
      >
        查看完整地图 <ArrowUpRight className="h-3 w-3" />
      </a>
    </div>
  )
}

function ChatContent(): React.ReactElement {
  const searchParams = useSearchParams()
  const initialQ = searchParams.get('q') ?? ''

  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: '',
      timestamp: new Date(),
    },
  ])
  const [input, setInput] = useState(initialQ)
  const [loading, setLoading] = useState(false)
  const [panel, setPanel] = useState<'none' | 'journey' | 'checklist'>('none')
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const sessionId = useRef<string>('')
  const [sessionReady, setSessionReady] = useState(false)
  const [apiKey, setApiKey] = useState('')
  const [keyOpen, setKeyOpen] = useState(false)
  const [keyDraft, setKeyDraft] = useState('')

  useEffect(() => {
    setApiKey(localStorage.getItem('oc_deepseek_key') ?? '')
    const stored = localStorage.getItem('oc_session_id')
    const id = stored ?? Math.random().toString(36).slice(2)
    if (!stored) localStorage.setItem('oc_session_id', id)
    sessionId.current = id

    const topicCounts = readJson<Record<string, number>>('oc_topic_counts', {})
    const createdAt = localStorage.getItem('oc_session_created') ?? new Date().toISOString()
    if (!localStorage.getItem('oc_session_created')) localStorage.setItem('oc_session_created', createdAt)
    if (Object.keys(topicCounts).length > 0) {
      fetch(api('/journey'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: id, hydrate: { topic_counts: topicCounts, created_at: createdAt } }),
      }).catch(() => {})
    }
    setSessionReady(true)
  }, [])

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  const send = useCallback(async (question?: string) => {
    const q = (question ?? input).trim()
    if (!q || loading) return

    setInput('')
    setLoading(true)

    const userMsg: Message = { id: `u-${Date.now()}`, role: 'user', content: q, timestamp: new Date() }
    setMessages((prev) => [...prev, userMsg])

    const assistantId = `a-${Date.now()}`
    setMessages((prev) => [...prev, { id: assistantId, role: 'assistant', content: '', reasoning: [], timestamp: new Date() }])

    fetch(api('/journey'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ session_id: sessionId.current, question: q }),
    }).then((r) => r.json()).then((d: { journey: { topic_progress: { topic_id: string; question_count: number }[] } }) => {
      const counts: Record<string, number> = {}
      for (const t of d.journey.topic_progress) {
        if (t.question_count > 0) counts[t.topic_id] = t.question_count
      }
      localStorage.setItem('oc_topic_counts', JSON.stringify(counts))
    }).catch(() => {})

    const history = messages.filter((m) => m.id !== 'welcome').slice(-8).map((m) => ({ role: m.role, content: m.content }))

    let answer = ''
    try {
      const res = await fetch(api('/chat'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { 'X-DeepSeek-Key': apiKey } : {}),
        },
        body: JSON.stringify({ question: q, history }),
      })
      if (!res.ok) throw new Error(`${res.status}`)

      type ChatMeta = { sources: Source[]; confidence: Confidence; conflicts: Conflict[]; gap?: boolean }
      const metaRef: { value: ChatMeta | null } = { value: null }

      const reader = res.body?.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let inAnswer = false
      const steps: ReasoningStep[] = []

      if (!reader) throw new Error('no_stream')

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })

        if (!inAnswer) {
          const stepMatches = buffer.matchAll(/\[\[STEP\]\](.+?)\[\[\/STEP\]\]/g)
          for (const m of stepMatches) {
            try {
              const step = JSON.parse(m[1]) as ReasoningStep
              steps.push(step)
            } catch {}
          }
          buffer = buffer.replace(/\[\[STEP\]\].+?\[\[\/STEP\]\]/g, '')

          const metaMatch = buffer.match(/\[\[META\]\]([\s\S]+?)\[\[\/META\]\]/)
          if (metaMatch) {
            try {
              metaRef.value = JSON.parse(metaMatch[1]) as ChatMeta
            } catch {}
            buffer = buffer.replace(metaMatch[0], '')
          }

          const answerIdx = buffer.indexOf('[[ANSWER_START]]')
          if (answerIdx >= 0) {
            inAnswer = true
            answer = buffer.slice(answerIdx + '[[ANSWER_START]]'.length)
            buffer = ''
          } else {
            setMessages((prev) => prev.map((m) => m.id === assistantId ? { ...m, reasoning: [...steps] } : m))
            continue
          }
        } else {
          answer += buffer
          buffer = ''
        }

        setMessages((prev) => prev.map((m) => m.id === assistantId ? { ...m, content: answer, reasoning: [...steps] } : m))
      }

      const resolvedSources = metaRef.value?.sources ?? []
      const resolvedConfidence = metaRef.value?.confidence ?? { score: 0, factors: [], level: 'low' as const }
      const resolvedConflicts = metaRef.value?.conflicts ?? []
      const resolvedGap = metaRef.value?.gap ?? (resolvedConfidence.level === 'low' || resolvedSources.length === 0)

      setMessages((prev) => prev.map((m) =>
        m.id === assistantId
          ? {
              ...m,
              content: answer || '（没有收到回答内容，请重试）',
              sources: resolvedSources,
              confidence: resolvedConfidence,
              conflicts: resolvedConflicts,
              reasoning: steps,
              isGap: resolvedGap,
            }
          : m,
      ))
    } catch {
      setMessages((prev) => prev.map((m) =>
        m.id === assistantId
          ? {
              ...m,
              content: answer
                ? `${answer}\n\n（连接中断，以上为已接收的部分回答）`
                : '请求出现了问题。请检查网络后重试；如果你填了 DeepSeek Key，也请确认 Key 与余额。',
            }
          : m,
      ))
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }, [input, loading, messages, apiKey])

  const askTopic = (topicId: string) => {
    const topicLabel: Record<string, string> = {
      onboarding: '入职手续', it: 'IT 设备', salary: '薪资与福利',
      schedule: '工作时间', leave: '假期', expense: '报销',
      performance: '绩效与晋升', culture: '团队文化',
    }
    send(`请详细介绍公司的${topicLabel[topicId] ?? topicId}相关政策`)
  }

  const visible = messages.filter((m) => m.id !== 'welcome')
  const actionCls = (active: boolean) =>
    `mono inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-[9px] uppercase tracking-[0.14em] transition-colors ${
      active
        ? 'border-ink bg-ink text-paper'
        : 'border-line bg-surface text-mutedink hover:border-ink hover:text-ink'
    }`

  return (
    <div className="flex h-screen min-h-screen flex-col bg-paper">
      <SiteHeader
        title="小入 · Onboarding Agent"
        section="Dialogue"
        back={{ href: '/', label: '首页' }}
        actions={
          <>
            <button onClick={() => setPanel(panel === 'checklist' ? 'none' : 'checklist')} className={actionCls(panel === 'checklist')} aria-label="打开入职任务清单">
              <ListChecks className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">清单</span>
            </button>
            <button onClick={() => setPanel(panel === 'journey' ? 'none' : 'journey')} className={actionCls(panel === 'journey')} aria-label="打开入职地图">
              <MapPin className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">地图</span>
            </button>
            <button
              onClick={() => { setKeyDraft(apiKey); setKeyOpen(true) }}
              title={apiKey ? '已连接你自己的 DeepSeek Key' : '演示模式：填入你自己的 Key 可获得完整回答'}
              className={`mono inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-[9px] uppercase tracking-[0.14em] transition-colors ${
                apiKey ? 'border-forest bg-forest text-paper' : 'border-line bg-surface text-mutedink hover:border-ink hover:text-ink'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{apiKey ? 'Key 已连接' : 'Key'}</span>
            </button>
            <button
              onClick={() => { setMessages([{ id: 'welcome', role: 'assistant', content: '', timestamp: new Date() }]); setPanel('none') }}
              className="border border-line bg-surface p-1.5 text-mutedink transition-colors hover:border-ink hover:text-ink"
              aria-label="清空对话"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </>
        }
      />

      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-10">

              {visible.length === 0 ? (
                <div className="py-4 sm:py-10">
                  <p className="eyebrow">Dialogue / 001</p>
                  <h2 className="display mt-3 text-[clamp(2.4rem,6vw,4.2rem)] leading-[1.05]">
                    今天想弄明白
                    <br />
                    <span className="text-vermilion">什么？</span>
                  </h2>
                  <p className="mt-5 max-w-xl text-sm leading-7 text-mutedink">
                    问入职、制度、报销、IT。回答会先展示检索与冲突检测，再给结论；
                    知识库答不上来的，会自动进入 HR 的 Gap 池。
                  </p>

                  <div className="mt-10 border-t border-line">
                    {SUGGESTED_QUESTIONS.map((q, i) => (
                      <button
                        key={q}
                        onClick={() => send(q)}
                        className="group grid w-full grid-cols-[2.2rem_1fr_auto] items-center gap-3 border-b border-line py-3.5 text-left transition-colors hover:bg-surface"
                      >
                        <span className="mono text-[10px] text-mutedink transition-colors group-hover:text-vermilion">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <span className="text-[13px] text-ink">{q}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-mutedink transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-vermilion" />
                      </button>
                    ))}
                  </div>

                  <p className="mono mt-6 text-[9px] uppercase tracking-[0.18em] text-mutedink">
                    演示模式 · 无需服务端 Key · 右上角 Key 可接入你自己的 DeepSeek
                  </p>
                </div>
              ) : (
                <div className="space-y-8">
                  {visible.map((msg) => (
                    <div key={msg.id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                      <p className="mono mb-1.5 text-[9px] uppercase tracking-[0.18em] text-mutedink">
                        {msg.role === 'user' ? 'You' : '小入 · Agent'} · {msg.timestamp.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                      </p>

                      {msg.role === 'assistant' && msg.reasoning && msg.reasoning.length > 0 && (
                        <Trace steps={msg.reasoning} />
                      )}

                      <div
                        className={
                          msg.role === 'user'
                            ? 'max-w-[88%] bg-ink px-4 py-3 text-sm leading-7 text-paper'
                            : 'w-full max-w-[92%] border border-line bg-surface px-4 py-3.5 text-sm leading-7 text-ink'
                        }
                      >
                        {msg.content
                          ? <span className="whitespace-pre-wrap break-words">{msg.content}</span>
                          : <Loader2 className="h-4 w-4 animate-spin text-mutedink" />}
                      </div>

                      {msg.role === 'assistant' && msg.content && (
                        <div className="mt-2.5 w-full space-y-2">
                          {msg.confidence && <ConfidenceCard conf={msg.confidence} />}
                          {msg.conflicts && msg.conflicts.length > 0 && <ConflictCard conflicts={msg.conflicts} />}
                          {msg.sources && msg.sources.length > 0 && <SourceList sources={msg.sources} />}
                          {msg.isGap && (
                            <div className="flex items-start gap-2 border border-dashed border-vermilion px-3 py-2">
                              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-vermilion" />
                              <p className="text-[11px] leading-5 text-vermilion">
                                知识库里没有可靠答案，已记录为待补充问题，HR 可在「未覆盖问题」里跟进。
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                  <div ref={bottomRef} />
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-line bg-paper">
            <div className="mx-auto w-full max-w-3xl px-4 py-3 sm:px-6">
              <div className="flex items-end gap-2 border border-ink bg-surface px-2 py-2 transition-colors focus-within:border-vermilion">
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
                  placeholder="输入问题，Enter 发送"
                  rows={1}
                  className="max-h-32 flex-1 resize-none overflow-y-auto bg-transparent px-2 py-1.5 text-sm text-ink placeholder:text-mutedink focus:outline-none"
                  onInput={(e) => { const t = e.currentTarget; t.style.height = 'auto'; t.style.height = `${Math.min(t.scrollHeight, 128)}px` }}
                />
                <button
                  onClick={() => send()}
                  disabled={!input.trim() || loading}
                  className="grid h-9 w-9 shrink-0 place-items-center bg-ink text-paper transition-colors hover:bg-vermilion disabled:opacity-40"
                  aria-label="发送"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </button>
              </div>
              <div className="mono mt-1.5 flex items-center justify-between text-[9px] uppercase tracking-[0.14em] text-mutedink">
                <span>Enter 发送 · Shift + Enter 换行</span>
                <span>{apiKey ? 'Your key' : 'Demo mode'}</span>
              </div>
            </div>
          </div>
        </div>

        {sessionReady && panel === 'journey' && (
          <div className="hidden sm:flex">
            <JourneyPanel sessionId={sessionId.current} onSuggest={(q) => send(q)} onClose={() => setPanel('none')} />
          </div>
        )}
        {sessionReady && panel === 'checklist' && (
          <div className="hidden sm:flex">
            <ChecklistPanel sessionId={sessionId.current} onAskTopic={askTopic} onClose={() => setPanel('none')} />
          </div>
        )}

        {sessionReady && panel !== 'none' && (
          <div className="fixed inset-0 z-50 sm:hidden">
            <div className="absolute inset-0 bg-black/40" onClick={() => setPanel('none')} />
            <div className="absolute bottom-0 right-0 top-0 flex w-[86vw] max-w-xs shadow-2xl">
              {panel === 'journey'
                ? <JourneyPanel sessionId={sessionId.current} onSuggest={(q) => { setPanel('none'); send(q) }} onClose={() => setPanel('none')} />
                : <ChecklistPanel sessionId={sessionId.current} onAskTopic={(t) => { setPanel('none'); askTopic(t) }} onClose={() => setPanel('none')} />}
            </div>
          </div>
        )}

        {keyOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/40" onClick={() => setKeyOpen(false)} />
            <div className="relative w-full max-w-md border border-ink bg-surface p-6 shadow-[6px_6px_0_0_var(--site-fg)]">
              <div className="flex items-start justify-between">
                <div>
                  <p className="eyebrow">Bring your own key</p>
                  <h2 className="display mt-1.5 text-2xl text-ink">使用你自己的 DeepSeek Key</h2>
                </div>
                <button onClick={() => setKeyOpen(false)} className="p-1.5 text-mutedink hover:text-ink" aria-label="关闭">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-3 text-[11.5px] leading-6 text-mutedink">
                Key 只保存在你这台设备的浏览器里，提问时临时转发给本站 Edge Function 调用 DeepSeek，服务端不保存、不打印。
                不填则使用演示模式，不产生任何 API 费用。
              </p>
              <input
                type="password"
                autoComplete="off"
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const v = keyDraft.trim()
                    setApiKey(v)
                    if (v) localStorage.setItem('oc_deepseek_key', v)
                    else localStorage.removeItem('oc_deepseek_key')
                    setKeyOpen(false)
                  }
                }}
                placeholder="sk-..."
                className="field mono mt-4"
              />
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() => {
                    const v = keyDraft.trim()
                    setApiKey(v)
                    if (v) localStorage.setItem('oc_deepseek_key', v)
                    else localStorage.removeItem('oc_deepseek_key')
                    setKeyOpen(false)
                  }}
                  className="btn-accent flex-1 !py-2.5 text-xs"
                >
                  保存
                </button>
                <button
                  onClick={() => {
                    setApiKey('')
                    setKeyDraft('')
                    localStorage.removeItem('oc_deepseek_key')
                    setKeyOpen(false)
                  }}
                  className="btn-ghost !py-2.5 text-xs"
                >
                  清除
                </button>
              </div>
              <p className="mt-3 text-[10px] leading-5 text-mutedink">
                建议在 DeepSeek 控制台单独创建一个限额子 Key；在他人电脑上使用后请点「清除」。
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default function ChatPage(): React.ReactElement {
  return (
    <Suspense fallback={<div className="grid min-h-screen place-items-center bg-paper"><Loader2 className="h-6 w-6 animate-spin text-mutedink" /></div>}>
      <ChatContent />
    </Suspense>
  )
}
