/**
 * Traces the capital J of the migration certificate's masthead into a path.
 *
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/trace-capital-j.ts <ref-header.png>
 *
 * Writes src/components/documents/capital-j.ts.
 *
 * Why one letter gets this treatment. The client's "Jodhpur National
 * University" is Times Bold condensed to about 78%, and Tinos Bold matches it
 * on width, cap height, weight and every other letterform — except the J,
 * whose tail hooks 1.41mm below the baseline where Tinos puts it flat. The
 * client named that tail specifically. Nineteen bold serifs were measured at
 * a matched title width and none combines a Times-like skeleton with that
 * descent: the Times clones are flat to within 0.02 of cap height, and the
 * faces that do descend (Source Serif, Crimson, Spectral, Vollkorn, PT Serif,
 * Libre Caslon) are 0.22 to 0.45 — too deep, and wrong in every other glyph.
 *
 * So the J is drawn and the other 25 characters stay as text. That keeps the
 * fix to the one glyph that is wrong, instead of trading 25 correct
 * letterforms for one correct tail.
 *
 * Method is the Devanagari tracer's, minus the parts a single glyph does not
 * need: supersample, threshold, walk the ink/paper boundary as unit pixel
 * edges, link into closed loops, simplify with Ramer-Douglas-Peucker, round
 * with quadratic curves through the segment midpoints. The J has one contour
 * and no counter, so there is no hole to handle.
 *
 * The source is a clean render rather than a scan, so its edges are genuine
 * antialiasing and supersampling recovers real sub-pixel detail. At 5.663
 * px/mm the glyph is 34x68 source pixels; at SS=6 the boundary walk sees
 * 204x408, which is enough for a shape this simple.
 */

import { writeFileSync } from 'node:fs'
import sharp from 'sharp'

type Pt = [number, number]

/**
 * The J's box in the reference image, in its own pixels, with a pixel of
 * margin. Measured by column-banding the masthead line: the glyph runs
 * x 214-247 and y 157-224, the line's baseline is y 216, and the next glyph
 * starts at x 250.
 */
const CROP = { x: 212, y: 155, w: 38, h: 72 } as const
/** Baseline and cap top within the reference image, same pixels. */
const BASELINE_PX = 216
const CAP_TOP_PX = 157

const SS = Number(process.env.TRACE_SS ?? 6)
const INK = Number(process.env.TRACE_INK ?? 150)
const RDP = Number(process.env.TRACE_RDP ?? 1.6)
const MIN_LOOP = 12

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
    if (d > maxD) {
      maxD = d
      idx = i
    }
  }
  if (maxD <= eps) return [points[0], points[points.length - 1]]
  return [...rdp(points.slice(0, idx + 1), eps).slice(0, -1), ...rdp(points.slice(idx), eps)]
}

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
  const src = process.argv[2]
  if (!src) {
    console.error('Usage: trace-capital-j.ts <ref-header.png>')
    process.exit(1)
  }

  const W = CROP.w * SS
  const H = CROP.h * SS
  const { data } = await sharp(src)
    .flatten({ background: '#ffffff' })
    .extract({ left: CROP.x, top: CROP.y, width: CROP.w, height: CROP.h })
    .resize(W, H, { kernel: 'lanczos3' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const mask = new Uint8Array(W * H)
  for (let p = 0; p < W * H; p++) {
    const i = p * 4
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
    if (lum < INK) mask[p] = 1
  }
  const isInk = (x: number, y: number) =>
    x >= 0 && x < W && y >= 0 && y < H && mask[y * W + x] === 1

  let x0 = W
  let x1 = -1
  let y0 = H
  let y1 = -1
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (isInk(x, y)) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
  if (x1 < 0) throw new Error('no ink found in the J crop')

  const pad = 1
  const ox = x0 - pad
  const oy = y0 - pad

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
      const next = outs.shift()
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
  const paths = loops.map((l) => toPath(rdp(l, RDP), f)).filter(Boolean)

  // Everything below is in viewBox units, which are supersampled source
  // pixels offset to the traced box.
  const vbW = x1 - x0 + 1 + pad * 2
  const vbH = y1 - y0 + 1 + pad * 2
  const baseline = (BASELINE_PX - CROP.y) * SS - oy
  const capTop = (CAP_TOP_PX - CROP.y) * SS - oy

  const out = `/* Generated by scripts/trace-capital-j.ts — do not edit by hand. */

/**
 * The capital J of the migration certificate's masthead, traced from the
 * client's own file. See the script for why one letter is drawn rather than
 * set: Tinos Bold matches this masthead everywhere except the J's tail,
 * which the client's hooks ${((BASELINE_PX - CAP_TOP_PX) === 0 ? 0 : (y1 - oy - baseline) / SS / 5.663).toFixed(2)}mm below the baseline.
 *
 * Units are supersampled source pixels. \`baseline\` and \`capTop\` are the
 * line's baseline and cap height in those units, so a caller can scale the
 * glyph by cap height and sit it on the text's baseline without guessing.
 */
export const CAPITAL_J = {
  width: ${vbW},
  height: ${vbH},
  baseline: ${baseline},
  capTop: ${capTop},
  path: '${paths.join('')}',
} as const
`
  writeFileSync('src/components/documents/capital-j.ts', out, 'utf8')

  const ppm = 5.663 * SS
  console.log(
    `traced ${loops.length} contour(s), ${rdp(loops[0] ?? [], RDP).length} points\n` +
      `  viewBox ${vbW}x${vbH} units  (${(vbW / ppm).toFixed(2)}x${(vbH / ppm).toFixed(2)}mm)\n` +
      `  cap height ${((baseline - capTop) / ppm).toFixed(2)}mm\n` +
      `  descent below baseline ${((vbH - pad - baseline) / ppm).toFixed(2)}mm\n` +
      `  wrote src/components/documents/capital-j.ts`
  )
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
