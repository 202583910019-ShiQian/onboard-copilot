'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  Sparkles, CheckCircle2, XCircle, Loader2, RefreshCw,
  ArrowLeft, ChevronDown, ChevronUp, AlertCircle,
} from 'lucide-react'
import { pageHref } from '@/lib/paths'
import { DraftFAQ } from '@/lib/cluster'
import { api } from '@/lib/api'
import SiteHeader from '@/components/SiteHeader'

const PRIORITY_MAP: Record<string, { label: string; cls: string }> = {
  high: { label: '高优先级', cls: 'border-vermilion text-vermilion' },
  medium: { label: '中优先级', cls: 'border-ochre text-ochre' },
  low: { label: '低优先级', cls: 'border-line text-mutedink' },
}

function priorityOf(p: string): { label: string; cls: string } {
  return PRIORITY_MAP[p] ?? { label: p || '未分级', cls: 'border-line text-mutedink' }
}

export default function ClusterPage(): React.ReactElement {
  const [drafts, setDrafts] = useState<DraftFAQ[]>([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [editing, setEditing] = useState<Record<string, string>>({})
  const [actionStates, setActionStates] = useState<Record<string, 'approving' | 'rejecting' | null>>({})
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(api('/cluster'))
      const data = await res.json() as { drafts?: DraftFAQ[]; error?: string }
      if (!res.ok) throw new Error(data.error ?? 'failed')
      setDrafts(data.drafts ?? [])
      setEditing({})
    } catch {
      setError('加载草稿失败，请重试')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const generate = async () => {
    setGenerating(true)
    setError('')
    try {
      const res = await fetch(api('/cluster'), { method: 'POST' })
      const data = await res.json() as { drafts?: DraftFAQ[]; error?: string }
      if (!res.ok) throw new Error(data.error ?? '生成失败')
      const next = data.drafts ?? []
      setDrafts(next)
      setEditing({})
      if (next[0]) setExpanded((prev) => prev ?? next[0].id)
    } catch (e) {
      setError(e instanceof Error && e.message !== 'failed' ? e.message : 'AI 聚类失败，请稍后重试')
    } finally {
      setGenerating(false)
    }
  }

  const act = async (id: string, action: 'approve' | 'reject') => {
    setActionStates((prev) => ({ ...prev, [id]: action === 'approve' ? 'approving' : 'rejecting' }))
    setError('')
    try {
      const res = await fetch(api('/cluster'), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action, answer: editing[id] }),
      })
      if (!res.ok) throw new Error('failed')
      setDrafts((prev) => prev.filter((d) => d.id !== id))
      setExpanded((prev) => (prev === id ? null : prev))
    } catch {
      setError(action === 'approve' ? '入库失败，请重试' : '操作失败，请重试')
    } finally {
      setActionStates((prev) => ({ ...prev, [id]: null }))
    }
  }

  const pending = drafts.filter((d) => d.status === 'pending')

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader
        title="AI 自愈"
        section="Control room / Repair"
        back={{ href: '/hr/heatmap', label: '覆盖热力图' }}
        actions={
          <button onClick={load} className="border border-line bg-surface p-1.5 text-mutedink transition-colors hover:border-ink hover:text-ink" aria-label="刷新草稿">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        }
      />

      <div className="mx-auto w-full max-w-3xl px-5 py-10 sm:px-6 sm:py-14">
        <div className="border-b border-line pb-8">
          <p className="eyebrow">Gap → Cluster → FAQ</p>
          <h2 className="display mt-2 text-[clamp(2rem,4.5vw,3.2rem)] leading-tight">让知识库，自己补上缺口</h2>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-mutedink">
            把所有没答上来的问题聚类、起草，再由 HR 修改两行、点一次批准。答案回到知识库后，同类问题就再也不会石沉大海。
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 border border-line bg-surface sm:grid-cols-3">
          {[
            ['01', 'Gap 池', '收集所有答不上来的问题'],
            ['02', '语义聚类', '把相似问题归到一起'],
            ['03', '审核入库', 'HR 编辑后批准生效'],
          ].map(([n, title, desc], i) => (
            <div key={n} className={`p-4 sm:p-5 ${i < 2 ? 'border-b border-line sm:border-b-0 sm:border-r' : ''}`}>
              <div className="flex items-baseline gap-2">
                <span className="num text-vermilion text-sm">{n}</span>
                <p className="text-[13px] font-semibold">{title}</p>
              </div>
              <p className="mt-1.5 text-[11px] leading-5 text-mutedink">{desc}</p>
            </div>
          ))}
        </div>

        <button
          onClick={generate}
          disabled={generating}
          className="btn-accent mt-6 w-full !py-3.5"
        >
          {generating ? (
            <><Loader2 className="h-4 w-4 animate-spin" /> 正在分析 Gap 并起草 FAQ…</>
          ) : (
            <><Sparkles className="h-4 w-4" /> AI 生成 FAQ 草稿</>
          )}
        </button>

        {error && (
          <div className="mt-4 flex items-start gap-2.5 border border-vermilion bg-blush px-4 py-3 text-[12px] leading-6 text-vermilion">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="flex-1">{error}</span>
            <button onClick={() => setError('')} className="mono shrink-0 text-[9px] uppercase tracking-[0.12em] opacity-70 hover:opacity-100">关闭</button>
          </div>
        )}

        <section className="mt-10">
          <div className="flex items-end justify-between border-b border-line pb-3">
            <div>
              <p className="eyebrow">Drafts / {String(pending.length).padStart(2, '0')}</p>
              <h3 className="display mt-1.5 text-2xl">待审核草稿</h3>
            </div>
            <span className="mono hidden text-[9px] uppercase tracking-[0.16em] text-mutedink sm:inline">展开 · 编辑 · 批准</span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center border-b border-line py-20">
              <Loader2 className="h-5 w-5 animate-spin text-mutedink" />
            </div>
          ) : pending.length === 0 ? (
            <div className="border-b border-line py-16 text-center">
              <Sparkles className="mx-auto h-6 w-6 text-mutedink" />
              <p className="display mt-3 text-xl">暂无待审核草稿</p>
              <p className="mt-1.5 text-[12px] text-mutedink">点击上方按钮，让 AI 分析 Gap 问题并自动起草。</p>
            </div>
          ) : (
            <div className="mt-4 grid gap-3">
              {pending.map((draft, i) => {
                const isOpen = expanded === draft.id
                const busy = actionStates[draft.id] != null
                const pr = priorityOf(draft.priority)
                return (
                  <article key={draft.id} className={`border bg-surface transition-shadow ${isOpen ? 'border-ink' : 'border-line hover:border-ink/40'}`}>
                    <button
                      onClick={() => setExpanded(isOpen ? null : draft.id)}
                      className="flex w-full items-start gap-3 px-4 py-4 text-left sm:px-5"
                    >
                      <span className="num mt-0.5 w-6 shrink-0 text-sm text-mutedink">{String(i + 1).padStart(2, '0')}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`stamp ${pr.cls}`}>{pr.label}</span>
                          <span className="mono text-[9px] uppercase tracking-[0.12em] text-mutedink">{draft.topic}</span>
                        </div>
                        <p className="mt-2 text-[14px] font-semibold leading-6 text-ink">{draft.representative_question}</p>
                        <p className="mono mt-1 text-[9px] uppercase tracking-[0.1em] text-mutedink">
                          来自 {draft.source_questions?.length ?? 0} 个相似问题
                        </p>
                      </div>
                      {isOpen ? <ChevronUp className="mt-1 h-4 w-4 shrink-0 text-mutedink" /> : <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-mutedink" />}
                    </button>

                    {isOpen && (
                      <div className="border-t border-line px-4 py-4 sm:px-5">
                        {draft.source_questions?.length > 0 && (
                          <div>
                            <p className="eyebrow">Source questions</p>
                            <ul className="mt-2 space-y-1">
                              {draft.source_questions.map((q) => (
                                <li key={q} className="flex gap-2 text-[12px] leading-5 text-mutedink">
                                  <span className="mt-2 h-1 w-1 shrink-0 bg-vermilion" />
                                  {q}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <div className="mt-4">
                          <div className="flex items-baseline justify-between">
                            <p className="eyebrow">Draft answer / 可编辑</p>
                            {editing[draft.id] != null && (
                              <button
                                onClick={() => setEditing((prev) => { const n = { ...prev }; delete n[draft.id]; return n })}
                                className="mono text-[9px] uppercase tracking-[0.1em] text-mutedink hover:text-ink"
                              >
                                撤销修改
                              </button>
                            )}
                          </div>
                          <textarea
                            value={editing[draft.id] ?? draft.answer}
                            onChange={(e) => setEditing((prev) => ({ ...prev, [draft.id]: e.target.value }))}
                            rows={5}
                            className="field mt-2 resize-none !bg-paper !text-[12.5px] leading-6"
                          />
                        </div>

                        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                          <button
                            onClick={() => act(draft.id, 'approve')}
                            disabled={busy}
                            className="btn-accent flex-1 !py-2.5 text-xs"
                          >
                            {actionStates[draft.id] === 'approving' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                            批准并入库
                          </button>
                          <button
                            onClick={() => act(draft.id, 'reject')}
                            disabled={busy}
                            className="btn-ghost !py-2.5 text-xs sm:px-5"
                          >
                            {actionStates[draft.id] === 'rejecting' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />}
                            忽略
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          )}
        </section>

        <div className="mt-8 flex flex-col gap-2 border border-line bg-surface px-4 py-3 text-[11px] leading-5 text-mutedink sm:flex-row sm:items-center sm:justify-between">
          <span>批准后，草稿会作为一份 FAQ 文档加入知识库，立即可被检索。</span>
          <a href={pageHref('/hr/upload')} className="mono inline-flex shrink-0 items-center gap-1 text-[9px] uppercase tracking-[0.16em] hover:text-ink">
            <ArrowLeft className="h-3 w-3" /> 返回知识库
          </a>
        </div>
      </div>
    </div>
  )
}
