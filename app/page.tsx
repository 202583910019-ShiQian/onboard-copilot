import {
  ArrowUpRight, Brain, AlertTriangle, Sparkles, ListChecks,
  BarChart2, Upload, Flame, MapPin, Search, Zap, Shield,
} from 'lucide-react'
import { pageHref } from '@/lib/paths'
import { Brand } from '@/components/SiteHeader'

const NAV = [
  { href: '/chat', label: '对话' },
  { href: '/hr/dashboard', label: '运营数据' },
  { href: '/hr/upload', label: '知识库' },
  { href: '/journey/demo', label: '入职地图' },
]

const FEATURES = [
  {
    icon: Brain,
    title: '可解释推理链',
    desc: '每次回答之前，先亮出检索了哪些片段、检测到几处冲突、置信度怎么算出来的。结论不是黑箱。',
    tag: 'Trace · Evidence · Confidence',
  },
  {
    icon: AlertTriangle,
    title: '文档冲突检测',
    desc: '员工手册说周三，入职须知说周四——系统把两份文档的数值矛盾直接标出来，让 HR 核实，而不是让模型含糊过去。',
    tag: 'Cross-document conflict',
  },
  {
    icon: Sparkles,
    title: '知识库自愈',
    desc: '答不上来的问题自动进入 Gap 池，AI 语义聚类后起草 FAQ 草稿，HR 改两行、点批准，答案立刻回到知识库里。',
    tag: 'Gap → Cluster → FAQ',
  },
  {
    icon: ListChecks,
    title: '入职双闭环',
    desc: '12 项入职任务按第 1 / 3 / 7 / 14 天推进，8 个话题组成你的知识地图。问过什么、还缺什么，一眼能看见。',
    tag: 'Checklist × Journey',
  },
]

const HR_LINKS = [
  { href: '/hr/dashboard', icon: BarChart2, label: '数据中心', desc: '问答量、Gap 解决率、话题频率', tag: 'Overview' },
  { href: '/hr/upload', icon: Upload, label: '知识库', desc: '上传文档、切分片段、删除过期内容', tag: 'Corpus' },
  { href: '/hr/gaps', icon: Shield, label: '未覆盖问题', desc: '答不上来的问题都在这里排队', tag: 'Gaps' },
  { href: '/hr/heatmap', icon: Flame, label: '覆盖热力图', desc: '哪些话题问得多、文档却少', tag: 'Risk' },
  { href: '/hr/cluster', icon: Sparkles, label: 'AI 自愈', desc: '聚类 Gap、生成 FAQ、一键入库', tag: 'Repair' },
]

const TRACE = [
  { k: 'Q', v: '组会多久一次？', cls: 'text-ink font-semibold' },
  { k: '01', v: '分析意图 → 团队协作 / 考勤', cls: 'text-mutedink' },
  { k: '02', v: '检索 5 个片段 · 2 份文档', cls: 'text-mutedink' },
  { k: '03', v: '冲突 → 周三 10:00 ↔ 周四 10:00', cls: 'text-vermilion font-semibold' },
  { k: '04', v: '生成回答，并附来源与置信度', cls: 'text-forest' },
]

export default function HomePage(): React.ReactElement {
  return (
    <main className="min-h-screen bg-paper text-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-paper">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-5 px-5 sm:px-6">
          <Brand />
          <nav className="ml-auto hidden items-center gap-6 md:flex" aria-label="主导航">
            {NAV.map((item) => (
              <a
                key={item.href}
                href={pageHref(item.href)}
                className="linkline mono py-1 text-[10px] uppercase tracking-[0.2em] text-mutedink transition-colors hover:text-ink"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <a href={pageHref('/chat')} className="btn-accent ml-auto !px-4 !py-2 text-xs md:ml-0">
            开始提问 <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </header>

      {/* Hero */}
      <section className="paper-grid border-b border-line">
        <div className="mx-auto max-w-6xl px-5 pb-16 pt-14 sm:px-6 lg:pb-24 lg:pt-20">
          <p className="reveal flex items-center gap-2.5">
            <span className="h-1.5 w-1.5 bg-vermilion" />
            <span className="mono text-[10px] uppercase tracking-[0.26em] text-mutedink">
              Hack4Good 2026 · Explainable RAG
            </span>
          </p>

          <h1
            className="display reveal mt-7 text-[clamp(2.3rem,7vw,5.8rem)] leading-[1.02]"
            style={{ animationDelay: '80ms' }}
          >
            <span className="block whitespace-nowrap">新人第一个月，</span>
            <span className="block whitespace-nowrap">
              不必再问
              <span className="relative inline-block text-vermilion">
                第 50 次
                <svg
                  className="absolute -bottom-2 left-0 h-3 w-full"
                  viewBox="0 0 200 14"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M3 10 C 52 3, 148 3, 197 8"
                    fill="none"
                    stroke="var(--site-accent)"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              。
            </span>
          </h1>

          <div className="mt-12 grid gap-12 lg:grid-cols-[1.02fr_0.98fr] lg:items-start lg:gap-14">
            <div>
              <p
                className="reveal max-w-xl text-[15px] leading-7 text-mutedink sm:text-base sm:leading-8"
                style={{ animationDelay: '160ms' }}
              >
                员工手册、报销流程、IT 配置散落在不同的 PDF 里。小入把答案连同证据一起交给你：
                哪里查的、信不信得过、两份文档是否打架，全都写在明面上。
              </p>

              <div className="reveal mt-8 flex flex-wrap items-center gap-3" style={{ animationDelay: '240ms' }}>
                <a href={pageHref('/chat')} className="btn-accent">
                  体验 Agent 对话
                  <ArrowUpRight className="h-4 w-4" />
                </a>
                <a href="#trace" className="btn-ghost">
                  <Search className="h-4 w-4" />
                  看一次推理
                </a>
              </div>

              <dl
                className="reveal mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-line pt-5"
                style={{ animationDelay: '320ms' }}
              >
                {[
                  ['8', '话题追踪'],
                  ['12', '入职任务'],
                  ['100%', '步骤可见'],
                ].map(([value, label]) => (
                  <div key={label}>
                    <dd className="num text-3xl leading-none">{value}</dd>
                    <dt className="mt-2 text-[11px] tracking-wide text-mutedink">{label}</dt>
                  </div>
                ))}
              </dl>

              <p className="mono mt-6 text-[9px] uppercase tracking-[0.18em] text-mutedink">
                演示数据 · 无需服务端 Key · 可接入你自己的 DeepSeek
              </p>
            </div>

          {/* Case file */}
          <div className="reveal relative" style={{ animationDelay: '200ms' }}>
            <div
              className="absolute inset-x-3 -top-3 hidden h-full rotate-[1.6deg] border border-line bg-wash lg:block"
              aria-hidden="true"
            />
            <article className="hard relative border border-ink bg-surface p-5 sm:p-6 lg:-rotate-[0.5deg]">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <span className="mono text-[10px] tracking-[0.22em] text-mutedink">CASE 0001</span>
                <span className="stamp text-ochre">演示数据</span>
              </div>

              <p className="display mt-4 text-2xl leading-snug sm:text-[28px]">
                组会到底周三还是周四？
              </p>

              <div className="mt-5 border-y border-line">
                {[
                  ['01', '检索', '员工手册 2024.pdf'],
                  ['02', '检索', '入职须知与 IT 配置.pdf'],
                  ['03', '冲突', '周三 10:00 ↔ 周四 10:00'],
                  ['04', '生成', '附来源与置信度'],
                ].map(([n, k, v]) => (
                  <div key={n} className="flex items-baseline gap-3 border-b border-line py-2.5 last:border-b-0">
                    <span className="mono w-5 shrink-0 text-[10px] text-mutedink">{n}</span>
                    <span className={`mono w-9 shrink-0 text-[10px] uppercase tracking-[0.14em] ${k === '冲突' ? 'text-vermilion' : 'text-mutedink'}`}>
                      {k}
                    </span>
                    <span className={`text-[12px] ${k === '冲突' ? 'font-semibold text-vermilion' : 'text-ink'}`}>{v}</span>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex items-end justify-between gap-4">
                <div>
                  <p className="eyebrow">Confidence</p>
                  <p className="num mt-1 text-4xl leading-none">
                    41<span className="text-sm text-mutedink"> / 100</span>
                  </p>
                </div>
                <div className="text-right">
                  <span className="stamp text-ochre">冲突 1 处</span>
                  <p className="mono mt-1.5 text-[9px] tracking-[0.1em] text-mutedink">
                    员工手册 ↔ 入职须知
                  </p>
                </div>
              </div>

              <div className="mt-3 flex gap-1" aria-hidden="true">
                {Array.from({ length: 10 }).map((_, i) => (
                  <span key={i} className={`h-1.5 flex-1 ${i < 4 ? 'bg-vermilion' : 'bg-wash'}`} />
                ))}
              </div>
            </article>
          </div>
          </div>
        </div>
      </section>

      {/* Marquee */}
      <div className="marquee overflow-hidden border-b border-line bg-blush py-3.5">
        <div className="marquee-track">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex items-center" aria-hidden={dup === 1}>
              {['检索有据', '冲突可见', '置信可量', '缺口自愈', '进度可追'].map((word) => (
                <span key={word} className="flex items-center">
                  <span className="display px-6 text-xl sm:text-2xl">{word}</span>
                  <span className="text-sm text-vermilion">✳</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Capabilities */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-6 lg:py-24">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">01 / 核心能力</p>
            <h2 className="display mt-3 text-4xl leading-tight sm:text-5xl">四个不那么常见的坚持</h2>
          </div>
          <p className="max-w-sm text-sm leading-7 text-mutedink">
            不是又一个套壳问答。把检索、冲突、缺口和进度都摊在桌面上，让每个人都能复核。
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {FEATURES.map((feature, i) => (
            <article
              key={feature.title}
              className={`reveal card group p-6 transition-transform hover:-translate-y-1 sm:p-8 ${i === 0 ? 'bg-wash' : ''}`}
              style={{ animationDelay: `${i * 70}ms` }}
            >
              <div className="flex items-start justify-between">
                <span className="num text-3xl leading-none text-vermilion">{String(i + 1).padStart(2, '0')}</span>
                <feature.icon className="h-5 w-5 text-mutedink" />
              </div>
              <h3 className="display mt-7 text-2xl sm:text-[28px]">{feature.title}</h3>
              <p className="mt-2.5 text-sm leading-7 text-mutedink">{feature.desc}</p>
              <div className="mt-7 border-t border-line pt-3">
                <p className="mono text-[9px] uppercase tracking-[0.18em] text-mutedink">{feature.tag}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Trace */}
      <section id="trace" className="border-y border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:py-24">
          <div>
            <p className="eyebrow">02 / 推理现场</p>
            <h2 className="display mt-3 text-4xl leading-tight sm:text-5xl">
              答案之前，
              <br />
              先看过程。
            </h2>
            <p className="mt-5 max-w-sm text-sm leading-7 text-mutedink">
              真实对话里，这四步会逐条流式出现。如果两份文档对同一件事给出了不同数字，冲突会在答案之前先被标出来。
            </p>
            <a href={pageHref('/chat')} className="btn-ghost mt-8 !px-4 !py-2.5 text-xs">
              亲手问一次
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>

          <div className="border border-ink bg-paper">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <span className="mono text-[10px] tracking-[0.22em] text-mutedink">TRACE / LIVE</span>
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 animate-[pulse-dot_1.8s_ease-in-out_infinite] bg-vermilion" />
                <span className="mono text-[9px] uppercase tracking-[0.18em] text-mutedink">streaming</span>
              </span>
            </div>

            <div className="px-4 py-5 sm:px-6">
              {TRACE.map((row, i) => (
                <div
                  key={row.k}
                  className={`reveal grid grid-cols-[2.5rem_1fr] items-baseline gap-3 border-b border-line py-2.5 last:border-b-0`}
                  style={{ animationDelay: `${i * 90}ms` }}
                >
                  <span className="mono text-[10px] uppercase tracking-[0.14em] text-mutedink">{row.k}</span>
                  <span className={`text-[12.5px] leading-6 ${row.cls}`}>{row.v}</span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-line px-4 py-3">
              <span className="mono text-[9px] uppercase tracking-[0.2em] text-mutedink">Confidence</span>
              <span className="mono text-[11px] font-semibold text-ochre">41 / 100 · MEDIUM · 冲突 -15</span>
            </div>
          </div>
        </div>
      </section>

      {/* HR index */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-6 lg:py-24">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">03 / 运营台</p>
            <h2 className="display mt-3 text-4xl leading-tight sm:text-5xl">给 HR 的一间控制室</h2>
          </div>
          <a href={pageHref('/hr/dashboard')} className="mono inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.2em] text-mutedink transition-colors hover:text-ink">
            进入数据中心 <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="mt-8 border-t border-line">
          {HR_LINKS.map((item, i) => (
            <a
              key={item.href}
              href={pageHref(item.href)}
              className="group grid grid-cols-[2.5rem_1fr_auto] items-center gap-3 border-b border-line py-5 transition-colors hover:bg-surface sm:grid-cols-[3.5rem_1fr_auto] sm:gap-5 sm:px-2"
            >
              <span className="num text-sm text-mutedink transition-colors group-hover:text-vermilion">
                {String(i + 1).padStart(2, '0')}
              </span>
              <div className="flex min-w-0 items-center gap-3">
                <item.icon className="hidden h-4 w-4 shrink-0 text-mutedink sm:block" />
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold">{item.label}</p>
                  <p className="mt-0.5 truncate text-xs text-mutedink">{item.desc}</p>
                </div>
              </div>
              <span className="flex items-center gap-4">
                <span className="mono hidden text-[9px] uppercase tracking-[0.2em] text-mutedink md:inline">{item.tag}</span>
                <ArrowUpRight className="h-4 w-4 text-mutedink transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-vermilion" />
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-line bg-surface">
        <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
          <p className="display text-[clamp(2rem,5.5vw,3.8rem)] leading-none text-ink">
            Onboarding, explained.
          </p>
          <div className="mt-9 flex flex-col gap-4 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="mono text-[9px] uppercase tracking-[0.2em] text-mutedink">
              Next.js 14 · Qoder Sites Edge Function · BYOK DeepSeek
            </p>
            <div className="flex flex-wrap items-center gap-5 text-xs text-mutedink">
              <a href={pageHref('/chat')} className="hover:text-ink">对话</a>
              <a href={pageHref('/hr/dashboard')} className="hover:text-ink">数据中心</a>
              <a href={pageHref('/journey/demo')} className="hover:text-ink">入职地图</a>
              <span className="flex items-center gap-1.5"><MapPin className="h-3 w-3" /> 演示环境</span>
              <span className="flex items-center gap-1.5"><Zap className="h-3 w-3" /> 无需服务端 Key</span>
            </div>
          </div>
        </div>
      </footer>
    </main>
  )
}
