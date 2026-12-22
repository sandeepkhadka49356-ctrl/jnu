/**
 * Traces the Devanagari masthead off the client's artwork into vector paths.
 *
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/trace-devanagari.ts <dir-of-reference-images>
 *
 * Writes src/components/documents/masthead-deva.ts — the outline of
 * "जोधपुर राष्ट्रीय विश्वविद्यालय" as SVG path data, to be drawn instead of set
 * as text.
 *
 * Why trace it at all. Every other element on these documents can be matched:
 * Arimo and Tinos are metric-compatible with Arial and Times, and the English
 * masthead agrees with the specimen at every stroke percentile. The Devanagari
 * cannot. Mangal is what the original was set in, and Chrome will not form its
 * द्य ligature; Noto Sans Devanagari forms the ligature but puts the three
 * words 11%, 1% and 4% off their true widths. There is no font that is right.
 * Drawing the client's own outlines ends the argument — the shapes stop being
 * an approximation and become a copy.
 *
 * Source is the provisional certificate, the highest-resolution of the four at
 * 6.25 px/mm against the marks sheet's 5.39, which gives roughly 1030px across
 * the line. The masthead is identical on all four documents, so it is traced
 * once and scaled.
 *
 * Method: threshold to ink, walk the boundary between ink and paper as unit
 * pixel edges, link those into closed loops, simplify each with
 * Ramer-Douglas-Peucker, then round the corners with quadratic curves through
 * the segment midpoints. Loops inside loops become holes under fill-rule
 * evenodd, so counters need no special handling.
 *
 * The limit is honest: at 6.25 px/mm a 0.2mm stroke is about 1.2px, so the
 * finest matra detail is smoothed rather than reproduced. At the 12mm this
 * line prints, that is well below what a reader resolves, and far closer than
 * any substitute font gets.
 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

import sharp from 'sharp'

/** Provisional certificate: the sharpest copy of the masthead. */
const SRC = '190.jpg'
/** Rows holding the Devanagari, found from the ink profile: matras from 99,
 *  shirorekha 127-135, bodies to 185, descenders to about 209. The English
 *  title's ascenders begin at 211. */
const BAND = { y0: 96, y1: 211 }
/** Clear of the crest, which ends at 35.3mm. */
const X_FROM_MM = 38
const INK = Number(process.env.TRACE_INK ?? 150)
/** Pixels; below this a contour is scanner noise, not a letterform. */
const MIN_LOOP = 12
/** Ramer-Douglas-Peucker tolerance, in pixels. */
const RDP = 0.62

type Pt = [number, number]

function rdp(points: Pt[], eps: number): Pt[] {
  if (points.length < 3) return points
  let maxD = 0
  let idx = 0
  const [ax, ay] = points[0]
  const [bx, by] = points[points.length - 1]
  const dx = bx - ax
  const dy = by - ay
  const len = Math.hypot(dx, dy) || 1
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i]
    const d = Math.abs(dy * px - dx * py + bx * ay - by * ax) / len
    if (d > maxD) { maxD = d; idx = i }
  }
  if (maxD <= eps) return [points[0], points[points.length - 1]]
  return [...rdp(points.slice(0, idx + 1), eps).slice(0, -1), ...rdp(points.slice(idx), eps)]
}

/** A closed loop as a path: quadratic curves through the segment midpoints,
 *  which rounds the staircase the pixel grid leaves without losing corners. */
function toPath(points: Pt[], f: (n: number) => string): string {
  const n = points.length
  if (n < 3) return ''
  const mid = (i: number): Pt => [
    (points[i][0] + points[(i + 1) % n][0]) / 2,
    (points[i][1] + points[(i + 1) % n][1]) / 2,
  ]
  let d = `M${f(mid(0)[0])} ${f(mid(0)[1])}`
  for (let i = 1; i <= n; i++) {
    const c = points[i % n]
    const m = mid(i % n)
    d += `Q${f(c[0])} ${f(c[1])} ${f(m[0])} ${f(m[1])}`
  }
  return d + 'Z'
}

async function main() {
  const dir = process.argv[2]
  if (!dir) {
    console.error('Usage: trace-devanagari.ts <dir-of-reference-images>')
    process.exit(1)
  }

  const meta = await sharp(join(dir, SRC)).metadata()
  const srcW = meta.width ?? 0
  const ppm = srcW / 210
  const xFrom = Math.round(X_FROM_MM * ppm)

  /*
   * Work on a supersampled copy of the band.
   *
   * The traced line needs thinning — straight off the threshold it printed at
   * 1300µm against the specimen's 1114 — and neither a threshold nor a whole
   * pixel of erosion can deliver that. Moving the threshold shifts the outline
   * by well under a pixel at 6.25 px/mm, so the printed stroke rounds to the
   * same value; eroding a whole pixel overshoots to 928µm and closes two of
   * the counters. At SS=2 one pass is half a source pixel, which lands on the
   * target and leaves every counter standing. It also gives the contour walk
   * twice the resolution to follow.
   */
  const SS = Number(process.env.TRACE_SS ?? 2)
  const ERODE = Number(process.env.TRACE_ERODE ?? 1)

  const bandW = srcW - xFrom
  const bandH = BAND.y1 - BAND.y0
  const W = bandW * SS
  const H = bandH * SS
  const { data } = await sharp(join(dir, SRC))
    .extract({ left: xFrom, top: BAND.y0, width: bandW, height: bandH })
    .resize(W, H, { kernel: 'lanczos3' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const mask = new Uint8Array(W * H)
  for (let p = 0; p < W * H; p++) {
    const i = p * 4
    if (Math.min(data[i], data[i + 1], data[i + 2]) < INK) mask[p] = 1
  }
  for (let pass = 0; pass < ERODE; pass++) {
    const next = new Uint8Array(mask)
    for (let y = 1; y < H - 1; y++)
      for (let x = 1; x < W - 1; x++) {
        const p = y * W + x
        if (!mask[p]) continue
        if (!mask[p - 1] || !mask[p + 1] || !mask[p - W] || !mask[p + W]) next[p] = 0
      }
    mask.set(next)
  }
  const isInk = (x: number, y: number) =>
    x >= 0 && x < W && y >= 0 && y < H && mask[y * W + x] === 1

  // tight bounds on the line
  let x0 = W, x1 = -1, y0 = H, y1 = -1
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (isInk(x, y)) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
  if (x1 < 0) throw new Error('no ink found in the band')

  const pad = 1
  const ox = x0 - pad
  const oy = y0 - pad
  const bw = x1 - x0 + 1 + pad * 2
  const bh = y1 - y0 + 1 + pad * 2

  /*
   * Boundary edges, oriented so ink is on the left. Every edge is one pixel
   * side, so they link end-to-start into closed loops with no gaps.
   */
  const edges = new Map<string, Pt[]>()
  const key = (p: Pt) => `${p[0]},${p[1]}`
  const add = (a: Pt, b: Pt) => {
    const k = key(a)
    const list = edges.get(k)
    if (list) list.push(b)
    else edges.set(k, [b])
  }
  for (let y = y0 - pad; y <= y1 + pad; y++) {
    for (let x = x0 - pad; x <= x1 + pad; x++) {
      if (!isInk(x, y)) continue
      const rx = x - ox
      const ry = y - oy
      if (!isInk(x, y - 1)) add([rx, ry], [rx + 1, ry])
      if (!isInk(x + 1, y)) add([rx + 1, ry], [rx + 1, ry + 1])
      if (!isInk(x, y + 1)) add([rx + 1, ry + 1], [rx, ry + 1])
      if (!isInk(x - 1, y)) add([rx, ry + 1], [rx, ry])
    }
  }

  const loops: Pt[][] = []
  for (const [startKey, outs] of edges) {
    while (outs.length) {
      const loop: Pt[] = []
      let cur: Pt = startKey.split(',').map(Number) as Pt
      let next = outs.shift()
      if (!next) break
      loop.push(cur)
      cur = next
      while (key(cur) !== startKey) {
        loop.push(cur)
        const nexts = edges.get(key(cur))
        if (!nexts || !nexts.length) break
        cur = nexts.shift() as Pt
      }
      if (loop.length >= MIN_LOOP) loops.push(loop)
    }
  }

  const f = (n: number) => (Math.round(n * 100) / 100).toString()
  const paths = loops
    .map((l) => toPath(rdp(l, RDP), f))
    .filter(Boolean)

  const totalPts = loops.reduce((s, l) => s + rdp(l, RDP).length, 0)
  const out = `/**
 * The Devanagari masthead, traced from the client's own artwork.
 *
 * Generated by scripts/trace-devanagari.ts from the provisional certificate,
 * the sharpest of the four reference images. Do not edit by hand; re-run the
 * script if a better source arrives.
 *
 * Drawn rather than set, because no available font is right: Mangal is the
 * original but Chrome will not form its द्य ligature, and Noto Sans Devanagari
 * forms the ligature but puts the three words 11%, 1% and 4% off their true
 * widths. These are the client's outlines, so there is nothing left to match.
 *
 * ${loops.length} contours, ${totalPts} points. Fill with fill-rule evenodd —
 * counters are inner loops, not subtracted shapes.
 */
export const MASTHEAD_DEVA = {
  /** Source pixels; the aspect ratio to preserve when scaling. */
  width: ${bw},
  height: ${bh},
  /** One path per contour. */
  paths: [
${paths.map((p) => `    '${p}',`).join('\n')}
  ],
} as const
`

  const dest = join('src', 'components', 'documents', 'masthead-deva.ts')
  writeFileSync(dest, out, 'utf8')
  console.log(
    `traced ${loops.length} contours, ${totalPts} points from ${SRC}\n` +
      `  box ${bw}x${bh} at SS=${SS}, erode ${ERODE} = ` +
      `${(bw / (ppm * SS)).toFixed(1)}x${(bh / (ppm * SS)).toFixed(1)}mm of artwork\n` +
      `  wrote ${dest} (${(out.length / 1024).toFixed(0)} KB)`
  )
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
