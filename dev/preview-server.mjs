// Local preview server: serves the static export with SPA fallback and proxies
// /functions/v1/app/* to the same handler bundled for Qoder Sites.
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import { handler } from '../functions/handler.ts'

const ROOT = resolve(process.cwd(), 'out')
const PORT = Number(process.env.PORT ?? 4173)

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
}

async function serveStatic(pathname) {
  const rel = normalize(decodeURIComponent(pathname)).replace(/^([/\\])+/, '')
  const candidates = [join(ROOT, rel), join(ROOT, rel, 'index.html'), join(ROOT, `${rel}.html`)]
  for (const file of candidates) {
    if (!file.startsWith(ROOT)) continue
    try {
      const info = await stat(file)
      if (!info.isFile()) continue
      return { body: await readFile(file), type: TYPES[extname(file)] ?? 'application/octet-stream' }
    } catch {}
  }
  try {
    return { body: await readFile(join(ROOT, 'index.html')), type: TYPES['.html'] }
  } catch {
    return null
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${PORT}`)

  if (url.pathname.startsWith('/functions/v1/app')) {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const body = chunks.length ? Buffer.concat(chunks) : undefined
    const request = new Request(url.toString(), {
      method: req.method,
      headers: req.headers,
      body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
    })
    const response = await handler(request)
    res.writeHead(response.status, Object.fromEntries(response.headers.entries()))
    if (response.body) {
      const reader = response.body.getReader()
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        res.write(value)
      }
    }
    res.end()
    return
  }

  const asset = await serveStatic(url.pathname)
  if (!asset) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('Not found. Run `npm run build` first.')
    return
  }
  res.writeHead(200, { 'Content-Type': asset.type, 'Cache-Control': 'no-store' })
  res.end(asset.body)
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`preview: http://127.0.0.1:${PORT}/`)
})
