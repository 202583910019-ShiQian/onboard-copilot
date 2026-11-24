import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Onboard Copilot · 新人入职问答',
  description: '可解释 RAG、文档冲突检测、知识库自愈、入职进度闭环',
  openGraph: {
    title: 'Onboard Copilot · 新人入职问答',
    description: '用自然语言问入职与制度问题：每一步推理可见，文档矛盾自动标出',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}): React.ReactElement {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  )
}
