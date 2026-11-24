'use client'

import { useCallback, useEffect, useState } from 'react'
import { Check, CheckCircle2, Circle, AlertCircle, Search, Loader2, RefreshCw, ArrowLeft, RotateCcw } from 'lucide-react'
import { pageHref } from '@/lib/paths'
import { api } from '@/lib/api'
import SiteHeader from '@/components/SiteHeader'

interface GapQuestion {
  id: string
  question: string
  asked_at: string
  resolved: boolean
  resolved_at?: string
}

type FilterType = 'all' | 'open' | 'resolved'

export default function GapsPage(): React.ReactElement {
  const [gaps, setGaps] = useState<GapQuestion[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<FilterType>('open')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [updating, setUpdating] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(api('/gaps?filter=all'))
      const data = await res.json() as { gaps: GapQuestion[] }
      setGaps(data.gaps ?? [])
      setSelected(new Set())
    } catch {
      setError('加载失败，请刷新重试')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const update = useCallback(async (ids: string[], resolved: boolean) => {
    if (!ids.length) return
    setUpdating(true)
    setError('')
    try {
      const res = await fetch(api('/gaps'), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids, resolved }),
      })
      if (!res.ok) throw new Error('failed')
      await load()
    } catch {
      setError('操作失败，请重试')
    } finally {
      setUpdating(false)
    }
  }, [load])

  const keyword = search.trim().toLowerCase()
  const filtered = gaps.filter((g) => {
    if (filter === 'open' && g.resolved) return false
    if (filter === 'resolved' && !g.resolved) return false
    if (keyword && !g.question.toLowerCase().includes(keyword)) return false
    return true
  })

  const openCount = gaps.filter((g) => !g.resolved).length
  const resolvedCount = gaps.filter((g) => g.resolved).length

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader
        title="未覆盖问题"
        section="Control room / Gaps"
        back={{ href: '/hr/dashboard', label: '数据中心' }}
        actions={
          <>
            <a href={pageHref('/hr/upload')} className="mono hidden items-center gap-1 border border-line bg-surface px-2.5 py-1.5 text-[9px] uppercase tracking-[0.14em] text-mutedink transition-colors hover:border-ink hover:text-ink sm:inline-flex">
              <ArrowLeft className="h-3 w-3" /> 知识库
            </a>
            <button onClick={load} className="border border-line bg-surface p-1.5 text-mutedink transition-colors hover:border-ink hover:text-ink" aria-label="刷新问题列表">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </>
        }
      />

      <div className="mx-auto w-full max-w-4xl px-5 py-10 sm:px-6 sm:py-14">
        <div className="border-b border-line pb-8">
          <p className="eyebrow">Unanswered / Queue</p>
          <h2 className="display mt-2 text-[clamp(2rem,4.5vw,3.2rem)] leading-tight">答不上来的问题，先排队</h2>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-mutedink">
            当检索不到可靠依据，或置信度低于 40，问题会自动落到这里。补充文档或让 AI 生成 FAQ 后，可以把对应条目标记为已解决。
          </p>
        </div>

        <div className="mt-6 grid grid-cols-3 border border-line bg-surface">
          {[
            { label: '待补充', value: openCount, cls: 'text-vermilion' },
            { label: '已解决', value: resolvedCount, cls: 'text-forest' },
            { label: '总计', value: gaps.length, cls: 'text-ink' },
          ].map((s, i) => (
            <div key={s.label} className={`p-4 sm:p-5 ${i < 2 ? 'border-r border-line' : ''} ${s.label === '待补充' ? 'bg-blush' : ''}`}>
              <p className="mono text-[9px] uppercase tracking-[0.16em] text-mutedink">{s.label}</p>
              <p className={`num mt-2 text-3xl leading-none ${s.cls}`}>{s.value}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex border border-line bg-surface">
            {([
              ['open', '待补充', openCount],
              ['resolved', '已解决', resolvedCount],
              ['all', '全部', gaps.length],
            ] as [FilterType, string, number][]).map(([key, label, count]) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`mono flex items-center gap-1.5 border-r border-line px-3 py-2 text-[9px] uppercase tracking-[0.12em] transition-colors last:border-r-0 ${
                  filter === key ? 'bg-ink text-paper' : 'text-mutedink hover:text-ink'
                }`}
              >
                {label}<span className={filter === key ? 'text-paper' : 'text-mutedink'}>{count}</span>
              </button>
            ))}
          </div>
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-mutedink" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索问题关键词…"
              className="field !py-2 !pl-8 text-[12px]"
            />
          </div>
        </div>

        {selected.size > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border border-ink bg-ink px-3 py-2 text-paper">
            <span className="mono text-[9px] uppercase tracking-[0.14em]">已选 {selected.size}</span>
            <div className="ml-auto flex gap-2">
              <button
                onClick={() => update([...selected], true)}
                disabled={updating}
                className="mono inline-flex items-center gap-1 border border-paper/40 px-2.5 py-1 text-[9px] uppercase tracking-[0.12em] transition-colors hover:bg-paper hover:text-ink disabled:opacity-50"
              >
                {updating ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                标记已解决
              </button>
              <button
                onClick={() => update([...selected], false)}
                disabled={updating}
                className="mono inline-flex items-center gap-1 border border-paper/40 px-2.5 py-1 text-[9px] uppercase tracking-[0.12em] transition-colors hover:bg-paper hover:text-ink disabled:opacity-50"
              >
                <RotateCcw className="h-3 w-3" /> 重新打开
              </button>
            </div>
          </div>
        )}

        {error && <p className="mt-3 border border-vermilion px-3 py-2 text-[11px] text-vermilion">{error}</p>}

        <div className="mt-4 border border-line bg-surface">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-5 w-5 animate-spin text-mutedink" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="px-6 py-20 text-center">
              <p className="display text-2xl text-ink">
                {filter === 'open' ? '没有待补充问题' : '没有找到匹配的问题'}
              </p>
              <p className="mt-2 text-[12px] text-mutedink">
                {filter === 'open' ? '知识库覆盖良好，或者问题都已经被修复了。' : '换一个关键词或筛选条件试试。'}
              </p>
            </div>
          ) : (
            <div>
              {filtered.map((gap) => {
                const isSelected = selected.has(gap.id)
                return (
                  <div
                    key={gap.id}
                    className={`grid grid-cols-[1.5rem_1fr_auto] items-start gap-3 border-b border-line px-4 py-3.5 transition-colors last:border-b-0 ${
                      isSelected ? 'bg-blush' : 'hover:bg-paper'
                    }`}
                  >
                    <button
                      onClick={() => toggleSelect(gap.id)}
                      className="mt-0.5 shrink-0"
                      aria-label={isSelected ? '取消选择' : '选择该问题'}
                    >
                      {gap.resolved ? (
                        <CheckCircle2 className="h-4 w-4 text-forest" />
                      ) : (
                        <span className={`grid h-4 w-4 place-items-center border ${isSelected ? 'border-ink bg-ink text-paper' : 'border-line bg-surface'}`}>
                          {isSelected && <Check className="h-3 w-3" />}
                        </span>
                      )}
                    </button>

                    <div className="min-w-0">
                      <p className={`text-[13px] leading-6 ${gap.resolved ? 'text-mutedink line-through' : 'text-ink'}`}>
                        {gap.question}
                      </p>
                      <p className="mono mt-1 text-[9px] uppercase tracking-[0.08em] text-mutedink">
                        提问 {new Date(gap.asked_at).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        {gap.resolved && gap.resolved_at && (
                          <span className="ml-2 text-forest">已解决 {new Date(gap.resolved_at).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })}</span>
                        )}
                      </p>
                    </div>

                    <button
                      onClick={() => update([gap.id], !gap.resolved)}
                      disabled={updating}
                      className="mono mt-0.5 inline-flex items-center gap-1 border border-line px-2 py-1 text-[9px] uppercase tracking-[0.1em] text-mutedink transition-colors hover:border-ink hover:text-ink disabled:opacity-50"
                    >
                      {gap.resolved ? <><RotateCcw className="h-3 w-3" /> 重开</> : <><Check className="h-3 w-3" /> 解决</>}
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="mt-5 flex items-start gap-2.5 border-l-2 border-vermilion py-1 pl-3">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-vermilion" />
          <p className="text-[11px] leading-5 text-mutedink">
            补充文档后，请到「知识库」重新上传；同类问题会被重新检索命中。规模变大时可让「AI 自愈」把这些 Gap 聚类成 FAQ 草稿。
          </p>
        </div>
      </div>
    </div>
  )
}
