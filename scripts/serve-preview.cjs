/**
 * Minimal static server rooted at public/, for scripts/render-documents.tsx.
 * Local-only and never imported by the application.
 */
const http = require('node:http')
const { createReadStream, statSync } = require('node:fs')
const { join, normalize, extname } = require('node:path')

const ROOT = join(process.cwd(), 'public')
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.otf': 'font/otf',
  '.css': 'text/css',
}

http
  .createServer((req, res) => {
    const rel = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '')
    const path = join(ROOT, rel)
    if (!path.startsWith(ROOT)) {
      res.writeHead(403).end('forbidden')
      return
    }
    try {
      if (!statSync(path).isFile()) throw new Error('not a file')
    } catch {
      res.writeHead(404).end('not found')
      return
    }
    res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' })
    createReadStream(path).pipe(res)
  })
  .listen(4321, () => console.log('preview: http://127.0.0.1:4321/__preview/documents.html'))
