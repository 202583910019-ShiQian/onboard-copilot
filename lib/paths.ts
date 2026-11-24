// Qoder Sites disables directory indexes, so route links must name index.html.
export function pageHref(path: string): string {
  if (path === '/') return '/'
  return `${path.replace(/\/$/, '')}/index.html`
}
