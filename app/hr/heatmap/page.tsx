'use client'

import { useEffect, useState } from 'react'
import { TopicCoverage } from '@/lib/topics'
import { api } from '@/lib/api'
import { AlertTriangle, Eye, CheckCircle2, RefreshCw, ArrowLeft, Info, TrendingUp } from 'lucide-react'
import { pageHref } from '@/lib/paths'
import SiteHeader from '@/components/SiteHeader'

const RISK = {
  safe:   { label: '覆盖良好', text: 'text-forest',     dot: 'bg-forest',     rgb: '30,74,56' },
  watch:  { label: '需关注',   text: 'text-ochre',      dot: 'bg-ochre',      rgb: '140,98,17' },
  danger: { label: '高风险',   text: 'text-vermilion', dot: 'bg-vermilion',  rgb: '207,63,29' },
} as const

function HeatmapGrid({ data }: { data: TopicCoverage[] }): React.ReactElement {
  const [hovered, setHovered] = useState<string | null>(null)
  const lowFirst = [...data].sort((a, b) => a.coverage_score - b.coverage_score)
  const highFirst = [...data].sort((a, b) => b.coverage_score - a.coverage_score)

  return (
    <div className="space-y-4">
      <div className="border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div>
            <p className="eyebrow">Coverage matrix</p>
            <h2 className="mt-1 text-sm font-semibold text-ink">八个话题，一张风险表</h2>
          </div>
          <div className="mono flex items-center gap-3 text-[9px] uppercase tracking-[0.1em] text-mutedink">
            {(['danger', 'watch', 'safe'] as const).map((key) => (
              <span key={key} className="flex items-center gap-1.5">
                <i className={`h-2 w-2 ${RISK[key].dot}`} /> {RISK[key].label}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
          {lowFirst.map((topic) => {
            const risk = RISK[topic.risk_level]
            const alpha = topic.risk_level === 'danger'
              ? 0.2
              : topic.risk_level === 'watch'
              ? 0.14
              : 0.1
            return (
              <div
                key={topic.topic_id}
                onMouseEnter={() => setHovered(topic.topic_id)}
                onMouseLeave={() => setHovered(null)}
                className="relative min-h-[9.5rem] bg-surface p-4 transition-colors"
                style={{ backgroundColor: `rgba(${risk.rgb},${alpha})` }}
              >
                <div className="flex items-start justify-between">
                  <span className="text-lg leading-none">{topic.icon}</span>
                  {topic.gap_count > 0 && (
                    <span className="mono border border-vermilion bg-paper px-1 text-[9px] leading-4 text-vermilion">
                      {topic.gap_count} GAP
                    </span>
                  )}
                </div>
                <p className="mt-3 text-[11.5px] font-semibold leading-tight text-ink">{topic.label}</p>
                <p className={`num mt-2 text-3xl leading-none ${risk.text}`}>{topic.coverage_score}</p>
                <p className="mono mt-1 text-[9px] uppercase tracking-[0.1em] text-mutedink">/ 100</p>

                {hovered === topic.topic_id && (
                  <div className="absolute bottom-full left-0 z-20 mb-1 w-52 border border-ink bg-surface p-3 shadow-[4px_4px_0_0_var(--site-fg)]">
                    <p className="text-[11px] font-semibold text-ink">{topic.label}</p>
                    <dl className="mono mt-2 space-y-1 text-[9.5px] uppercase tracking-[0.06em] text-mutedink">
                      <div className="flex justify-between"><dt>覆盖分</dt><dd>{topic.coverage_score} / 100</dd></div>
                      <div className="flex justify-between"><dt>文档片段</dt><dd>{topic.chunk_count} 块</dd></div>
                      <div className="flex justify-between"><dt>Gap 问题</dt><dd>{topic.gap_count} 条</dd></div>
                    </dl>
                    <p className="mt-2 border-t border-line pt-1.5 text-[9px] leading-4 text-mutedink">
                      覆盖分 = 文档密度（上限 70）− Gap 惩罚（每条 15）
                    </p>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      <div className="border border-line bg-surface">
        <div className="border-b border-line px-4 py-3">
          <p className="eyebrow">Ranking</p>
          <h3 className="mt-1 text-sm font-semibold text-ink">覆盖分对比</h3>
        </div>
        <div className="px-4 py-3">
          {highFirst.map((topic) => {
            const risk = RISK[topic.risk_level]
            return (
              <div key={topic.topic_id} className="grid grid-cols-[1.4rem_5.5rem_1fr_2.5rem] items-center gap-3 border-b border-line py-2 last:border-b-0">
                <span className="text-[12px]">{topic.icon}</span>
                <span className="truncate text-[11px] text-mutedink">{topic.label}</span>
                <div className="h-1.5 bg-wash">
                  <div className={`h-full ${risk.dot}`} style={{ width: `${topic.coverage_score}%` }} />
                </div>
                <span className={`num text-right text-sm ${risk.text}`}>{topic.coverage_score}</span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default function HeatmapPage(): React.ReactElement {
  const [data, setData] = useState<TopicCoverage[]>([])
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    try {
      const res = await fetch(api('/heatmap'))
      const json = await res.json() as { heatmap: TopicCoverage[] }
      setData(json.heatmap ?? [])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const danger = data.filter((d) => d.risk_level === 'danger')
  const watch = data.filter((d) => d.risk_level === 'watch')
  const safe = data.filter((d) => d.risk_level === 'safe')

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader
        title="知识覆盖热力图"
        section="Control room / Risk"
        back={{ href: '/hr/dashboard', label: '数据中心' }}
        actions={
          <>
            <a href={pageHref('/hr/upload')} className="mono hidden items-center gap-1 border border-line bg-surface px-2.5 py-1.5 text-[9px] uppercase tracking-[0.14em] text-mutedink transition-colors hover:border-ink hover:text-ink sm:inline-flex">
              <ArrowLeft className="h-3 w-3" /> 知识库
            </a>
            <button onClick={load} className="border border-line bg-surface p-1.5 text-mutedink transition-colors hover:border-ink hover:text-ink" aria-label="刷新热力图">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </>
        }
      />

      <div className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-6 sm:py-14">
        <div className="flex flex-col gap-5 border-b border-line pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">Risk map / Coverage</p>
            <h2 className="display mt-2 text-[clamp(2rem,4.5vw,3.2rem)] leading-tight">哪里问得多，哪里没写到</h2>
            <p className="mt-3 max-w-xl text-sm leading-7 text-mutedink">
              颜色越红，说明这个话题被问得越多、文档却越少。红点角标是该话题尚未解决的 Gap 数。
            </p>
          </div>
          {danger.length > 0 && (
            <a href={pageHref('/hr/cluster')} className="btn-accent shrink-0 !px-4 !py-2 text-xs">
              修复 {danger.length} 个高风险话题 <TrendingUp className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        <div className="mt-8 grid grid-cols-3 border border-line bg-surface">
          {[
            { key: 'danger', items: danger, desc: '文档严重不足' },
            { key: 'watch', items: watch, desc: '有覆盖但存在缺口' },
            { key: 'safe', items: safe, desc: '文档充足，Gap 少' },
          ].map((group) => {
            const risk = RISK[group.key as keyof typeof RISK]
            return (
              <div key={group.key} className={`border-r border-line p-4 last:border-r-0 sm:p-5 ${group.key === 'danger' ? 'bg-blush' : ''}`}>
                <div className="flex items-center justify-between">
                  <p className="mono text-[9px] uppercase tracking-[0.14em] text-mutedink">{risk.label}</p>
                  <span className={`h-2 w-2 ${risk.dot}`} />
                </div>
                <p className={`num mt-2 text-3xl leading-none ${risk.text}`}>{group.items.length}</p>
                <p className="mt-1.5 hidden text-[10px] text-mutedink sm:block">{group.desc}</p>
                <div className="mt-2 flex gap-1 text-[12px]">
                  {group.items.map((i) => <span key={i.topic_id} title={i.label}>{i.icon}</span>)}
                </div>
              </div>
            )
          })}
        </div>

        <div className="mt-6">
          {loading ? (
            <div className="grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="min-h-[9.5rem] animate-pulse bg-surface" />
              ))}
            </div>
          ) : (
            <HeatmapGrid data={data} />
          )}
        </div>

        {danger.length > 0 && (
          <div className="mt-6 flex items-start gap-3 border border-vermilion bg-blush p-4">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-vermilion" />
            <div>
              <p className="text-[12px] font-semibold text-ink">
                高风险话题：{danger.map((d) => `${d.icon} ${d.label}`).join('、')}
              </p>
              <p className="mt-1 text-[11px] leading-5 text-mutedink">
                先补文档，或者让 AI 把相关的 Gap 问题聚类成 FAQ 草稿，HR 审核后即刻入库。
              </p>
              <a href={pageHref('/hr/cluster')} className="mono mt-2 inline-flex items-center gap-1 text-[9px] uppercase tracking-[0.16em] text-vermilion">
                去生成 FAQ →
              </a>
            </div>
          </div>
        )}

        <div className="mt-6 flex items-start gap-2.5 border-l-2 border-line py-1 pl-3">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mutedink" />
          <p className="text-[11px] leading-5 text-mutedink">
            覆盖分：文档片段密度（满分 70）减去 Gap 惩罚（每条 −15）。低于 30 或 Gap ≥ 3 判为高风险。
            <span className="ml-1 inline-flex items-center gap-1 text-mutedink"><Eye className="ml-0.5 inline h-3 w-3" /> 悬停单元格查看明细。</span>
          </p>
        </div>
      </div>
    </div>
  )
}
