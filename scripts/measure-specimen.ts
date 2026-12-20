/**
 * Measures a specimen photograph so the templates can be positioned from
 * numbers rather than from eyeballing an overlay.
 *
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/measure-specimen.ts <file>
 *
 * Reports, in millimetres on a 210mm-wide page: every strong horizontal and
 * vertical rule (the marks table), and the bounding box of the darkest dense
 * region in the lower half (the QR code). Local tooling only.
 */

import sharp from 'sharp'

const file = process.argv[2] ?? 'public/__preview/samples/170.png'

async function main() {
  const img = sharp(file).greyscale()
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true })
  const { width: W, height: H } = info
  const pxPerMm = W / 210
  const mm = (px: number) => +(px / pxPerMm).toFixed(1)
  const at = (x: number, y: number) => data[y * W + x]
  const DARK = 150

  console.log(`${file}  ${W}x${H}px  ${pxPerMm.toFixed(3)} px/mm  height ${mm(H)}mm`)

  // ---- horizontal rules: rows where a long run of dark pixels spans the page
  const hRules: number[] = []
  for (let y = 0; y < H; y += 1) {
    let dark = 0
    for (let x = Math.round(W * 0.1); x < W * 0.9; x += 1) if (at(x, y) < DARK) dark += 1
    if (dark > W * 0.8 * 0.85) hRules.push(y)
  }
  // ---- vertical rules, searched only inside the table band
  const band = hRules.length
    ? { from: hRules[0], to: hRules[hRules.length - 1] }
    : { from: 0, to: H }
  const vRules: number[] = []
  for (let x = 0; x < W; x += 1) {
    let dark = 0
    for (let y = band.from; y < band.to; y += 1) if (at(x, y) < DARK) dark += 1
    if (dark > (band.to - band.from) * 0.7) vRules.push(x)
  }

  /** Collapses runs of adjacent pixel indices to the centre of each run. */
  const group = (xs: number[]) => {
    const out: number[] = []
    let start = xs[0]
    let prev = xs[0]
    for (const v of xs.slice(1)) {
      if (v - prev > 3) {
        out.push((start + prev) / 2)
        start = v
      }
      prev = v
    }
    if (xs.length) out.push((start + prev) / 2)
    return out
  }

  console.log('\nhorizontal rules (mm from top):')
  console.log('  ' + group(hRules).map(mm).join('  '))
  console.log('\nvertical rules (mm from left):')
  console.log('  ' + group(vRules).map(mm).join('  '))

  // ---- QR: densest dark block in the lower third, found by scanning tiles
  let best = { score: 0, x: 0, y: 0 }
  const tile = Math.round(pxPerMm * 4)
  for (let y = Math.round(H * 0.6); y < H - tile; y += tile) {
    for (let x = 0; x < W - tile; x += tile) {
      let dark = 0
      for (let j = 0; j < tile; j += 2) for (let i = 0; i < tile; i += 2) if (at(x + i, y + j) < DARK) dark += 1
      if (dark > best.score) best = { score: dark, x, y }
    }
  }
  // Grow from that tile while neighbouring rows/columns still have ink.
  const inkRow = (y: number, x0: number, x1: number) => {
    let d = 0
    for (let x = x0; x < x1; x += 1) if (at(x, y) < DARK) d += 1
    return d > (x1 - x0) * 0.12
  }
  const inkCol = (x: number, y0: number, y1: number) => {
    let d = 0
    for (let y = y0; y < y1; y += 1) if (at(x, y) < DARK) d += 1
    return d > (y1 - y0) * 0.12
  }
  let { x: qx, y: qy } = best
  let qx2 = qx + tile
  let qy2 = qy + tile
  while (qx > 0 && inkCol(qx - 1, qy, qy2)) qx -= 1
  while (qx2 < W - 1 && inkCol(qx2 + 1, qy, qy2)) qx2 += 1
  while (qy > 0 && inkRow(qy - 1, qx, qx2)) qy -= 1
  while (qy2 < H - 1 && inkRow(qy2 + 1, qx, qx2)) qy2 += 1
  console.log(
    `\nQR block: x ${mm(qx)}..${mm(qx2)}mm (w ${mm(qx2 - qx)})  y ${mm(qy)}..${mm(qy2)}mm (h ${mm(qy2 - qy)})`,
  )
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
