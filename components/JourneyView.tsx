'use client'

import { useCallback, useEffect, useState } from 'react'
import { JourneyState, TopicProgress } from '@/lib/journey'
import { ArrowUpRight, Check, Circle, Loader2, MapPin, RefreshCw, Sparkles } from 'lucide-react'
import { pageHref } from '@/lib/paths'
import { api } from '@/lib/api'
import SiteHeader from '@/components/SiteHeader'

const DAYS = [1, 3, 7, 14]

function askAbout(topic: TopicProgress): void {
  const q = encodeURIComponent(`请介绍一下公司的${topic.label}相关政策`)
  window.location.href = `${pageHref('/chat')}?q=${q}`
}

export default function JourneyView({ session }: { session: string }): React.ReactElement {
  const [state, setState] = useState<JourneyState | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(api(`/journey?session=${encodeURIComponent(session)}`))
      const data = await res.json() as { journey?: JourneyState }
      if (!data.journey) throw new Error('missing')
      setState(data.journey)
    } catch {
      setError('加载入职地图失败，请检查网络后重试')
    } finally {
      setLoading(false)
    }
  }, [session])

  useEffect(() => { load() }, [load])

  const explored = state?.topic_progress.filter((t) => t.explored) ?? []
  const total = state?.topic_progress.length ?? 0

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader
        title="入职地图"
        section="Journey / Demo"
        back={{ href: '/chat', label: '对话' }}
        actions={
          <>
            <button onClick={load} className="border border-line bg-surface p-1.5 text-mutedink transition-colors hover:border-ink hover:text-ink" aria-label="刷新地图">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <a href={pageHref('/chat')} className="mono hidden items-center gap-1 border border-ink bg-ink px-2.5 py-1.5 text-[9px] uppercase tracking-[0.14em] text-paper transition-opacity hover:opacity-85 sm:inline-flex">
              继续提问 <ArrowUpRight className="h-3 w-3" />
            </a>
          </>
        }
      />

      <div className="mx-auto w-full max-w-3xl px-5 py-10 sm:px-6 sm:py-14">
        <div className="border-b border-line pb-8">
          <p className="eyebrow">Journey / {String(total).padStart(2, '0')} topics</p>
          <h2 className="display mt-2 text-[clamp(2rem,4.5vw,3.2rem)] leading-tight">
            你问过的，
            <br className="sm:hidden" />
            和还没问的。
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-7 text-mutedink">
            8 个话题分布在入职第 1 / 3 / 7 / 14 天。每问一次，对应的格子就会被点亮。
          </p>
        </div>

        {loading && !state ? (
          <div className="mt-8 border border-line bg-surface">
            <div className="flex items-center justify-center py-24">
              <Loader2 className="h-5 w-5 animate-spin text-mutedink" />
            </div>
          </div>
        ) : error ? (
          <div className="mt-8 flex items-center justify-between gap-3 border border-vermilion bg-blush px-4 py-3 text-[12px] text-vermilion">
            {error}
            <button onClick={load} className="mono shrink-0 border border-vermilion px-2 py-1 text-[9px] uppercase tracking-[0.12em]">重试</button>
          </div>
        ) : state ? (
          <>
            <section className="mt-8 border border-line bg-surface">
              <div className="grid gap-6 p-5 sm:grid-cols-[1.15fr_1fr] sm:p-6">
                <div>
                  <p className="eyebrow">Coverage</p>
                  <p className="num mt-2 text-6xl leading-none">
                    {state.completion_pct}
                    <span className="ml-1 text-lg text-mutedink">%</span>
                  </p>
                  <div className="mt-4 flex gap-1" aria-hidden="true">
                    {Array.from({ length: 10 }).map((_, i) => (
                      <span key={i} className={`h-1.5 flex-1 ${i < Math.round(state.completion_pct / 10) ? 'bg-vermilion' : 'bg-wash'}`} />
                    ))}
                  </div>
                  <p className="mt-3 text-[12px] leading-5 text-mutedink">
                    {state.completion_pct === 100
                      ? '8 个话题都问过了。接下来可以把答案整理给下一位新人。'
                      : state.completion_pct >= 50
                      ? `已了解 ${explored.length} / ${total} 个话题，还剩 ${total - explored.length} 个。`
                      : '刚起步。从「下一站」开始，一次问清一件事。'}
                  </p>
                </div>
                <dl className="grid grid-cols-2 gap-4 self-start border-t border-line pt-4 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
                  {[
                    ['当前', `第 ${state.day_offset} 天`],
                    ['累计提问', `${state.total_questions} 次`],
                    ['已了解', `${explored.length} / ${total}`],
                    ['待探索', `${total - explored.length} 个`],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt className="mono text-[9px] uppercase tracking-[0.14em] text-mutedink">{k}</dt>
                      <dd className="num mt-1.5 text-lg leading-none">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </section>

            {state.suggested_next && (
              <button
                onClick={() => askAbout(state.suggested_next!)}
                className="hard-sm mt-5 flex w-full items-center gap-4 border border-ink bg-blush p-4 text-left transition-transform hover:-translate-y-0.5 sm:p-5"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center border border-ink bg-paper text-lg">
                  {state.suggested_next.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="mono flex items-center gap-1.5 text-[9px] uppercase tracking-[0.16em] text-vermilion">
                    <Sparkles className="h-3 w-3" /> 下一站 · Day {state.suggested_next.milestone_day}
                  </span>
                  <span className="mt-1 block truncate text-[14px] font-semibold">
                    了解「{state.suggested_next.label}」
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-mutedink">
                    {state.suggested_next.description}
                  </span>
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-ink" />
              </button>
            )}

            <section className="mt-10">
              <div className="flex items-end justify-between border-b border-line pb-3">
                <div>
                  <p className="eyebrow">Route / Day 1 → 14</p>
                  <h3 className="display mt-1.5 text-2xl">入职路线</h3>
                </div>
                <span className="mono hidden items-center gap-1.5 text-[9px] uppercase tracking-[0.14em] text-mutedink sm:flex">
                  <MapPin className="h-3 w-3" /> 点击话题直接提问
                </span>
              </div>

              {DAYS.map((day) => {
                const topics = state.topic_progress.filter((t) => t.milestone_day === day)
                if (!topics.length) return null
                return (
                  <div key={day} className="mt-6">
                    <div className="flex items-center gap-3">
                      <span className="stamp border-ink text-ink">Day {day}</span>
                      <span className="mono text-[9px] uppercase tracking-[0.16em] text-mutedink">
                        {String(topics.length).padStart(2, '0')} 个话题
                      </span>
                      <span className="h-px flex-1 bg-line" />
                    </div>

                    <div className="mt-3 grid gap-2">
                      {topics.map((topic) => (
                        <button
                          key={topic.topic_id}
                          onClick={() => askAbout(topic)}
                          className={`group grid grid-cols-[1.5rem_1fr_auto] items-center gap-3 border px-3 py-3 text-left transition-colors sm:px-4 ${
                            topic.explored
                              ? 'border-line bg-surface hover:border-ink'
                              : 'border-line bg-paper hover:border-ink hover:bg-surface'
                          }`}
                        >
                          <span className={`grid h-6 w-6 place-items-center border ${
                            topic.explored ? 'border-forest bg-forest text-paper' : 'border-line bg-surface'
                          }`}>
                            {topic.explored ? <Check className="h-3.5 w-3.5" /> : <Circle className="h-2 w-2 text-line" />}
                          </span>
                          <span className="min-w-0">
                            <span className={`flex items-center gap-2 text-[13px] font-semibold ${topic.explored ? 'text-ink' : 'text-mutedink'}`}>
                              <span className="text-sm">{topic.icon}</span>
                              {topic.label}
                            </span>
                            <span className="mt-0.5 block truncate text-[11px] text-mutedink">{topic.description}</span>
                          </span>
                          <span className="mono flex items-center gap-2 text-[9px] uppercase tracking-[0.1em] text-mutedink">
                            {topic.explored ? (
                              <span className="text-forest">已问 {topic.question_count} 次</span>
                            ) : (
                              <span>{topic.milestone_day}D 前</span>
                            )}
                            <ArrowUpRight className="h-3.5 w-3.5 transition-colors group-hover:text-vermilion" />
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
            </section>

            <div className="mt-10 flex flex-col gap-3 border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] leading-5 text-mutedink">
                地图会根据你的提问自动点亮。返回对话，右上角的「地图」也能随时打开。
              </p>
              <a href={pageHref('/chat')} className="btn-ghost shrink-0 !px-3 !py-2 text-[11px]">
                回到对话 <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </>
        ) : null}
      </div>
    </div>
  )
}
