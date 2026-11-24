'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import {
  FileText, Trash2, CheckCircle2, AlertCircle, Loader2, RefreshCw,
  ArrowUpRight, ShieldCheck,
} from 'lucide-react'
import { pageHref } from '@/lib/paths'
import { api } from '@/lib/api'
import SiteHeader from '@/components/SiteHeader'

interface Document {
  id: string
  name: string
  chunk_count: number
  created_at: string
}

interface Stats {
  document_count: number
  chunk_count: number
  conversation_count: number
  gap_count: number
  gap_resolved_count: number
}

type UploadStatus = 'idle' | 'uploading' | 'success' | 'error'

const ACCEPT = '.txt,.md,.csv'

function isTextFile(file: File): boolean {
  return file.type.startsWith('text/') || /\.(txt|md|markdown|csv)$/i.test(file.name)
}

export default function UploadPage(): React.ReactElement {
  const [docs, setDocs] = useState<Document[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [status, setStatus] = useState<UploadStatus>('idle')
  const [message, setMessage] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [loadingDocs, setLoadingDocs] = useState(true)
  const [loadError, setLoadError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const loadData = useCallback(async () => {
    try {
      const [docsRes, statsRes] = await Promise.all([
        fetch(api('/upload')),
        fetch(api('/stats')),
      ])
      const docsData = await docsRes.json() as { documents: Document[] }
      const statsData = await statsRes.json() as { stats: Stats }
      setDocs(docsData.documents ?? [])
      setStats(statsData.stats ?? null)
      setLoadError('')
    } catch {
      setLoadError('无法连接到服务，请检查网络后重试')
    } finally {
      setLoadingDocs(false)
    }
  }, [])

  useEffect(() => { loadData() }, [loadData])

  const uploadFile = useCallback(async (file: File) => {
    setConfirmId(null)
    if (!isTextFile(file)) {
      setStatus('error')
      setMessage('线上环境仅支持 .txt / .md / .csv 文本文件；PDF 与 DOCX 请先转成文本再上传。')
      return
    }
    if (file.size > 20 * 1024 * 1024) {
      setStatus('error'); setMessage('文件不能超过 20MB'); return
    }
    setStatus('uploading'); setMessage('')
    try {
      const form = new FormData()
      form.append('file', file)
      const res = await fetch(api('/upload'), { method: 'POST', body: form })
      const data = await res.json() as { success?: boolean; error?: string; name?: string; chunk_count?: number }
      if (data.success) {
        setStatus('success')
        setMessage(`「${data.name}」上传成功，已切分为 ${data.chunk_count} 个知识片段`)
        await loadData()
      } else {
        setStatus('error'); setMessage(data.error ?? '上传失败，请重试')
      }
    } catch {
      setStatus('error'); setMessage('上传请求失败，请重试')
    }
    setTimeout(() => setStatus('idle'), 5000)
  }, [loadData])

  const deleteDoc = useCallback(async (id: string) => {
    setDeletingId(id)
    try {
      await fetch(api('/upload'), {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      await loadData()
    } finally {
      setDeletingId(null)
      setConfirmId(null)
    }
  }, [loadData])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file) uploadFile(file)
  }, [uploadFile])

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader
        title="知识库"
        section="Control room / Corpus"
        back={{ href: '/hr/dashboard', label: '数据中心' }}
        actions={
          <>
            <a href={pageHref('/hr/gaps')} className="mono hidden items-center gap-1.5 border border-line bg-surface px-2.5 py-1.5 text-[9px] uppercase tracking-[0.14em] text-mutedink transition-colors hover:border-ink hover:text-ink sm:inline-flex">
              未覆盖问题
              {stats?.gap_count ? <span className="bg-vermilion px-1 text-paper">{stats.gap_count}</span> : null}
            </a>
            <button onClick={loadData} className="border border-line bg-surface p-1.5 text-mutedink transition-colors hover:border-ink hover:text-ink" aria-label="刷新文档列表">
              <RefreshCw className={`h-3.5 w-3.5 ${loadingDocs ? 'animate-spin' : ''}`} />
            </button>
          </>
        }
      />

      <div className="mx-auto w-full max-w-4xl px-5 py-10 sm:px-6 sm:py-14">
        <div className="border-b border-line pb-8">
          <p className="eyebrow">Corpus / Upload</p>
          <h2 className="display mt-2 text-[clamp(2rem,4.5vw,3.2rem)] leading-tight">新人能查到什么，取决于这里</h2>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-mutedink">
            上传纯文本资料，系统按段落切分、建立检索索引。回答时的每一条来源，都指向你在这里放进去的内容。
          </p>
        </div>

        {stats && (
          <div className="mt-6 grid grid-cols-2 border border-line bg-surface sm:grid-cols-4">
            {[
              { label: '已上传文档', value: stats.document_count },
              { label: '知识片段', value: stats.chunk_count },
              { label: '累计问答', value: stats.conversation_count },
              { label: '待补充 Gap', value: stats.gap_count, hot: true },
            ].map((s, i) => (
              <div
                key={s.label}
                className={`p-4 sm:p-5 ${i < 3 ? 'border-r border-line max-sm:[&:nth-child(2)]:border-r-0' : ''} ${i < 2 ? 'max-sm:border-b max-sm:border-line' : ''} ${s.hot ? 'bg-blush' : ''}`}
              >
                <p className="mono text-[9px] uppercase tracking-[0.16em] text-mutedink">{s.label}</p>
                <p className={`num mt-2 text-3xl leading-none ${s.hot ? 'text-vermilion' : 'text-ink'}`}>{s.value}</p>
              </div>
            ))}
          </div>
        )}

        <div
          onDrop={handleDrop}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onClick={() => status !== 'uploading' && fileInputRef.current?.click()}
          className={`mt-6 cursor-pointer border border-dashed px-6 py-12 text-center transition-all sm:py-16 ${
            dragOver
              ? 'border-vermilion bg-blush'
              : 'border-line bg-surface hover:border-ink'
          } ${status === 'uploading' ? 'pointer-events-none opacity-80' : ''}`}
        >
          {status === 'uploading' ? (
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="h-7 w-7 animate-spin text-vermilion" />
              <p className="display text-xl">正在切分并建立索引…</p>
              <p className="mono text-[9px] uppercase tracking-[0.18em] text-mutedink">通常只需几秒</p>
            </div>
          ) : (
            <>
              <p className="display text-2xl">把资料拖到这里</p>
              <p className="mt-1.5 text-[12px] text-mutedink">或点击选择文件 · 支持 .txt / .md / .csv · 单文件 ≤ 20MB</p>
              <p className="mono mt-5 inline-block border border-line bg-paper px-3 py-1.5 text-[9px] uppercase tracking-[0.18em] text-mutedink">
                PDF / DOCX 请先转为文本
              </p>
            </>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPT}
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadFile(f); e.target.value = '' }}
          />
        </div>

        {(status === 'success' || status === 'error') && (
          <div className={`mt-4 flex items-start gap-2.5 border px-4 py-3 text-[12px] leading-6 ${
            status === 'success'
              ? 'border-forest bg-surface text-forest'
              : 'border-vermilion bg-blush text-vermilion'
          }`}>
            {status === 'success'
              ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
            <span className="flex-1">{message}</span>
            <button onClick={() => setStatus('idle')} className="mono shrink-0 text-[9px] uppercase tracking-[0.12em] opacity-70 hover:opacity-100">
              关闭
            </button>
          </div>
        )}

        {loadError && (
          <div className="mt-4 flex items-center justify-between gap-3 border border-vermilion px-4 py-3 text-[12px] text-vermilion">
            {loadError}
            <button onClick={loadData} className="mono shrink-0 border border-vermilion px-2 py-1 text-[9px] uppercase tracking-[0.12em]">重试</button>
          </div>
        )}

        <section className="mt-10">
          <div className="flex items-end justify-between border-b border-line pb-3">
            <div>
              <p className="eyebrow">Indexed / {String(docs.length).padStart(2, '0')}</p>
              <h3 className="display mt-1.5 text-2xl">已索引文档</h3>
            </div>
            <span className="mono hidden text-[9px] uppercase tracking-[0.16em] text-mutedink sm:inline">片段数 · 上传日期</span>
          </div>

          {loadingDocs ? (
            <div className="flex items-center justify-center border-b border-line py-16">
              <Loader2 className="h-5 w-5 animate-spin text-mutedink" />
            </div>
          ) : docs.length === 0 ? (
            <div className="border-b border-line py-16 text-center">
              <FileText className="mx-auto h-6 w-6 text-mutedink" />
              <p className="display mt-3 text-xl">知识库还是空的</p>
              <p className="mt-1.5 text-[12px] text-mutedink">上传员工手册或流程文档，新人就能开始提问了。</p>
            </div>
          ) : (
            docs.map((doc, i) => (
              <div
                key={doc.id}
                className="grid grid-cols-[2rem_1fr_auto] items-center gap-3 border-b border-line py-3.5 sm:grid-cols-[2.5rem_1fr_auto] sm:gap-4"
              >
                <span className="num text-[12px] text-mutedink">{String(i + 1).padStart(2, '0')}</span>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-ink">{doc.name}</p>
                  <p className="mono mt-1 text-[9px] uppercase tracking-[0.1em] text-mutedink">
                    {doc.chunk_count} 片段 · {new Date(doc.created_at).toLocaleDateString('zh-CN', { year: 'numeric', month: 'numeric', day: 'numeric' })}
                  </p>
                </div>
                {confirmId === doc.id ? (
                  <span className="flex items-center gap-1.5">
                    <button
                      onClick={() => deleteDoc(doc.id)}
                      disabled={deletingId === doc.id}
                      className="mono border border-vermilion bg-vermilion px-2 py-1 text-[9px] uppercase tracking-[0.1em] text-paper transition-opacity hover:opacity-85 disabled:opacity-50"
                    >
                      {deletingId === doc.id ? '删除中…' : '确认删除'}
                    </button>
                    <button
                      onClick={() => setConfirmId(null)}
                      className="mono border border-line px-2 py-1 text-[9px] uppercase tracking-[0.1em] text-mutedink hover:border-ink hover:text-ink"
                    >
                      取消
                    </button>
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <span className="stamp hidden text-forest sm:inline-flex">已索引</span>
                    <button
                      onClick={() => setConfirmId(doc.id)}
                      className="border border-transparent p-1.5 text-mutedink transition-colors hover:border-line hover:bg-paper hover:text-vermilion"
                      title="删除文档"
                      aria-label={`删除 ${doc.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </span>
                )}
              </div>
            ))
          )}
        </section>

        <div className="mt-8 flex flex-col gap-4 border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-forest" />
            <p className="text-[11px] leading-5 text-mutedink">
              预置的 4 份示例文档可直接被检索；你上传的文本同样参与检索。所有内容只保存在本次演示实例内，冷启动后恢复初始状态。
            </p>
          </div>
          <a href={pageHref('/hr/gaps')} className="mono inline-flex shrink-0 items-center gap-1 text-[9px] uppercase tracking-[0.16em] text-mutedink hover:text-ink">
            查看未覆盖问题 <ArrowUpRight className="h-3 w-3" />
          </a>
        </div>
      </div>
    </div>
  )
}
