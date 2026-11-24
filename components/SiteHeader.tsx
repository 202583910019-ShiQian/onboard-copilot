import React from 'react'
import { pageHref } from '@/lib/paths'

export function Brand(): React.ReactElement {
  return (
    <a href="/" className="group flex shrink-0 items-center gap-2.5" aria-label="Onboard Copilot 首页">
      <span className="relative grid h-9 w-9 place-items-center border border-ink bg-ink">
        <span className="display text-lg leading-none text-paper">入</span>
        <span className="absolute -right-1 -top-1 h-2 w-2 bg-vermilion" />
      </span>
      <span className="hidden leading-none sm:block">
        <span className="mono block text-[9px] uppercase tracking-[0.3em] text-mutedink">Onboard Copilot</span>
        <span className="mt-1 block text-[13px] font-semibold tracking-tight text-ink">新人入职 Copilot</span>
      </span>
    </a>
  )
}

export default function SiteHeader({
  title,
  section = 'Workspace',
  actions,
  back,
}: {
  title: string
  section?: string
  actions?: React.ReactNode
  back?: { href: string; label: string }
}): React.ReactElement {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Brand />
        <span className="hidden h-7 w-px bg-line sm:block" />
        <div className="min-w-0">
          <p className="mono truncate text-[9px] uppercase tracking-[0.28em] text-mutedink">{section}</p>
          <h1 className="truncate text-[13px] font-semibold leading-tight text-ink">{title}</h1>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          {actions}
          {back ? (
            <a
              href={pageHref(back.href)}
              aria-label={`返回${back.label}`}
              className="mono inline-flex items-center gap-1 border border-line bg-surface p-1.5 text-[9px] uppercase tracking-[0.18em] text-mutedink transition-colors hover:border-ink hover:text-ink sm:border-transparent sm:bg-transparent sm:p-0"
            >
              ← <span className="hidden sm:inline">{back.label}</span>
            </a>
          ) : null}
        </div>
      </div>
    </header>
  )
}
