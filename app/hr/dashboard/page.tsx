'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  BarChart2, FileText, MessageCircle, AlertCircle, CheckCircle2,
  TrendingUp, Upload, Flame, Sparkles, ArrowUpRight, RefreshCw,
} from 'lucide-react'
import { pageHref } from '@/lib/paths'
import { api } from '@/lib/api'
import SiteHeader from '@/components/SiteHeader'

interface DailyActivity {
  date: string
  questions: number
  gaps: number
  resolved: number
}

interface Stats {
  document_count: number
  chunk_count: number
  conversation_count: number
  gap_count: number
  gap_resolved_count: number
}

interface StatsResponse {
  stats: Stats
  daily_activity: DailyActivity[]
  topic_frequency: { topic: string; count: number; icon: string }[]
}

function MiniBarChart({ data }: { data: DailyActivity[] }): React.ReactElement {
  const max = Math.max(...data.map((d) => d.questions), 1)
  return (
    <div className="border border-line bg-surface">
      <div className="flex items-start justify-between border-b border-line px-4 py-3">
        <div>
          <p className="eyebrow">Activity · 14 days</p>
          <h3 className="mt-1 text-sm font-semibold text-ink">问答活跃度</h3>
        </div>
        <span className="mono flex items-center gap-3 text-[9px] uppercase tracking-[0.1em] text-mutedink">
          <span className="flex items-center gap-1"><i className="h-1.5 w-1.5 bg-ink" /> 问答</span>
          <span className="flex items-center gap-1"><i className="h-1.5 w-1.5 bg-vermilion" /> Gap</span>
        </span>
      </div>

      <div className="px-4 pb-3 pt-5">
        <div className="relative flex h-28 items-end gap-[3px]">
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
            <span className="border-t border-line" />
            <span className="border-t border-line" />
            <span className="border-t border-line" />
          </div>
          {data.map((d) => (
            <div key={d.date} className="group relative z-10 flex h-full flex-1 flex-col items-center justify-end gap-[2px]">
              <div
                className="w-full bg-ink transition-colors group-hover:bg-vermilion"
                style={{ height: `${(d.questions / max) * 100}%`, minHeight: d.questions > 0 ? '2px' : '0' }}
              />
              {d.gaps > 0 && (
                <div
                  className="w-full bg-vermilion"
                  style={{ height: `${(d.gaps / max) * 55}%`, minHeight: '2px' }}
                />
              )}
              <div className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1 -translate-x-1/2 whitespace-nowrap border border-ink bg-surface px-2 py-1 text-[10px] text-ink opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
                {d.date} · {d.questions} 问答 · {d.gaps} Gap
              </div>
            </div>
          ))}
        </div>
        <div className="mono mt-2 flex justify-between text-[9px] tracking-[0.1em] text-mutedink">
          <span>{data[0]?.date}</span>
          <span>{data[data.length - 1]?.date}</span>
        </div>
      </div>
    </div>
  )
}

function TopicBar({ data }: { data: { topic: string; count: number; icon: string }[] }): React.ReactElement {
  const max = Math.max(...data.map((d) => d.count), 1)
  return (
    <div className="border border-line bg-surface">
      <div className="flex items-start justify-between border-b border-line px-4 py-3">
        <div>
          <p className="eyebrow">Topics</p>
          <h3 className="mt-1 text-sm font-semibold text-ink">话题提问频率</h3>
        </div>
        <TrendingUp className="h-4 w-4 text-mutedink" />
      </div>
      <div className="space-y-3 px-4 py-4">
        {data.map((d) => (
          <div key={d.topic} className="flex items-center gap-2.5">
            <span className="w-4 text-center text-[12px]">{d.icon}</span>
            <span className="w-20 shrink-0 truncate text-[11px] text-mutedink">{d.topic}</span>
            <div className="h-1.5 flex-1 bg-wash">
              <div className="h-full bg-forest transition-all duration-700" style={{ width: `${(d.count / max) * 100}%` }} />
            </div>
            <span className="mono w-5 text-right text-[10px] text-mutedink">{d.count}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function DashboardPage(): React.ReactElement {
  const [data, setData] = useState<StatsResponse | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(() => {
    setLoading(true)
    fetch(api('/stats'))
      .then((r) => r.json())
      .then((d: StatsResponse) => { setData(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  const stats = data?.stats
  const resolveRate = stats
    ? Math.round((stats.gap_resolved_count / Math.max(stats.gap_count + stats.gap_resolved_count, 1)) * 100)
    : 0

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader
        title="HR 数据中心"
        section="Control room / 01"
        back={{ href: '/', label: '首页' }}
        actions={
          <button
            onClick={load}
            className="border border-line bg-surface p-1.5 text-mutedink transition-colors hover:border-ink hover:text-ink"
            aria-label="刷新数据"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        }
      />

      <div className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-6 sm:py-14">
        <div className="flex flex-col gap-5 border-b border-line pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">Operations / Overview</p>
            <h2 className="display mt-2 text-[clamp(2rem,4.5vw,3.2rem)] leading-tight">知识库运营总览</h2>
            <p className="mt-3 max-w-xl text-sm leading-7 text-mutedink">
              谁在问、问什么、哪里答不上来。所有数字都来自当前实例的内存数据，冷启动后会回到初始演示状态。
            </p>
          </div>
          <div className="flex items-center gap-2">
            <a href={pageHref('/hr/cluster')} className="btn-ghost !px-3.5 !py-2 text-xs">
              <Sparkles className="h-3.5 w-3.5" /> AI 自愈
            </a>
            <a href={pageHref('/hr/upload')} className="btn-ink !px-3.5 !py-2 text-xs">
              <Upload className="h-3.5 w-3.5" /> 上传文档
            </a>
          </div>
        </div>

        {/* KPI ledger */}
        <div className="mt-8 grid grid-cols-2 border border-line bg-surface sm:grid-cols-4">
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="border-b border-r border-line p-5 last:border-r-0">
                <div className="h-2.5 w-16 animate-pulse bg-wash" />
                <div className="mt-4 h-8 w-12 animate-pulse bg-wash" />
                <div className="mt-3 h-2.5 w-20 animate-pulse bg-wash" />
              </div>
            ))
          ) : (
            <>
              {[
                { icon: FileText, label: '已上传文档', value: stats?.document_count ?? 0, sub: `${stats?.chunk_count ?? 0} 个知识片段` },
                { icon: MessageCircle, label: '累计问答', value: stats?.conversation_count ?? 0, sub: '本次实例内的对话' },
                { icon: AlertCircle, label: '待补充 Gap', value: stats?.gap_count ?? 0, sub: `${resolveRate}% 已解决`, hot: true },
                { icon: CheckCircle2, label: '已解决 Gap', value: stats?.gap_resolved_count ?? 0, sub: '经 FAQ 入库修复' },
              ].map((s) => (
                <div key={s.label} className={`border-b border-r border-line p-5 last:border-r-0 ${s.hot ? 'bg-blush' : ''}`}>
                  <div className="flex items-center justify-between">
                    <p className="mono text-[9px] uppercase tracking-[0.16em] text-mutedink">{s.label}</p>
                    <s.icon className={`h-3.5 w-3.5 ${s.hot ? 'text-vermilion' : 'text-mutedink'}`} />
                  </div>
                  <p className={`num mt-3 text-4xl leading-none ${s.hot ? 'text-vermilion' : 'text-ink'}`}>{s.value}</p>
                  <p className="mt-2 text-[10px] text-mutedink">{s.sub}</p>
                </div>
              ))}
            </>
          )}
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          {loading ? (
            <>
              <div className="h-64 animate-pulse border border-line bg-surface" />
              <div className="h-64 animate-pulse border border-line bg-surface" />
            </>
          ) : (
            <>
              {data?.daily_activity && <MiniBarChart data={data.daily_activity} />}
              {data?.topic_frequency && <TopicBar data={data.topic_frequency} />}
            </>
          )}
        </div>

        {/* Shortcuts ledger */}
        <div className="mt-12">
          <div className="mb-3 flex items-end justify-between">
            <div>
              <p className="eyebrow">Shortcuts</p>
              <h2 className="display mt-1.5 text-2xl">接下来做什么</h2>
            </div>
            <BarChart2 className="h-4 w-4 text-mutedink" />
          </div>
          <div className="border-t border-line">
            {[
              { href: '/hr/upload', icon: Upload, label: '上传文档', desc: '扩充知识库', tag: 'Corpus' },
              { href: '/hr/gaps', icon: AlertCircle, label: '查看 Gap', desc: '处理答不上来的问题', tag: 'Gaps' },
              { href: '/hr/heatmap', icon: Flame, label: '覆盖热力图', desc: '找到文档缺口', tag: 'Risk' },
              { href: '/hr/cluster', icon: Sparkles, label: 'AI 自动修复', desc: '聚类并生成 FAQ', tag: 'Repair' },
            ].map((item, i) => (
              <a
                key={item.href}
                href={pageHref(item.href)}
                className="group grid grid-cols-[2.2rem_1fr_auto] items-center gap-3 border-b border-line py-4 transition-colors hover:bg-surface sm:grid-cols-[3rem_1fr_auto] sm:px-2"
              >
                <span className="num text-xs text-mutedink transition-colors group-hover:text-vermilion">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div className="flex min-w-0 items-center gap-3">
                  <item.icon className="hidden h-4 w-4 text-mutedink sm:block" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{item.label}</p>
                    <p className="mt-0.5 truncate text-[11px] text-mutedink">{item.desc}</p>
                  </div>
                </div>
                <span className="flex items-center gap-3">
                  <span className="mono hidden text-[9px] uppercase tracking-[0.18em] text-mutedink sm:inline">{item.tag}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-mutedink transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-vermilion" />
                </span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
