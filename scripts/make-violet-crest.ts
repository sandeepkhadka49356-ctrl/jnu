/**
 * Builds the violet crest the printed documents use, from the full-colour one.
 *
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/make-violet-crest.ts
 *
 * The university prints its documents in a single violet ink. The crest on
 * the specimen marks sheet is therefore not the colour logo — it is the same
 * artwork reproduced in two tints of that ink. The website keeps the colour
 * version; only the documents use this one.
 *
 * The mapping is measured, not invented. Sampling both crests ring by ring at
 * matched radii on the client's 2017 marks sheet gave:
 *
 *   maroon  rgb(160,0,0)      -> dark violet
 *   orange  rgb(224,96,0)     -> dark violet   (the rays are not a second tint)
 *   black   rgb(0,0,0)        -> dark violet
 *   cream   rgb(224,192,128)  -> mid violet
 *   white   rgb(224,224,224)  -> white
 *   blue    rgb(0,128,192)    -> dark violet   (the lotus ground)
 *
 * The blue is the one that is easy to get wrong. Averaged over a whole radius
 * band it is a minority colour and white is modal, which first suggested it
 * drops out. It does not: at r=0.52 exactly, blue and its shadows are 54% of
 * the circumference, and the real crest is 78% dark there against 34% for a
 * version that whitened it. The lotus sits on a dark ground with white
 * petals, not on white.
 *
 * Nearest-cluster classification leaves hard edges between regions. That is
 * fine and deliberate: the crest prints at 20.8mm, which is ~491px at 600dpi,
 * so the 768px source is downsampled on the way out and lanczos restores the
 * antialiasing. Blending here as well would only soften it twice.
 */
import { statSync } from 'node:fs'

import sharp from 'sharp'

const SRC = 'public/images/brand/jnu-crest.png'
const OUT = 'public/images/brand/jnu-crest-violet.png'

/** Measured from the densest strokes of the specimen's title and crest ring. */
const DARK: [number, number, number] = [56, 40, 128]
/** The central disc. Radial sampling gave rgb(96,96,160); a flat read of the
 *  crest alone gave rgb(112,112,176). Both are the same tint under JPEG. */
const MID: [number, number, number] = [104, 104, 170]
const WHITE: [number, number, number] = [255, 255, 255]

/** Source clusters, each with the violet it becomes. */
const CLUSTERS: { from: [number, number, number]; to: [number, number, number] }[] = [
  { from: [235, 235, 235], to: WHITE },   // paper and the lotus petals
  { from: [224, 192, 128], to: MID },     // the central disc
  { from: [160, 20, 20], to: DARK },      // the ring
  { from: [230, 120, 30], to: DARK },     // the rays
  { from: [20, 20, 20], to: DARK },       // the lamp, the lettering
  { from: [40, 140, 200], to: DARK },     // behind the lotus — see note below
  { from: [150, 150, 150], to: [180, 176, 205] }, // mid greys, so edges do not jump
]

async function main() {
  const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width, height, channels } = info

  const counts = new Map<number, number>()
  for (let p = 0; p < width * height; p++) {
    const i = p * channels
    if (data[i + 3] < 8) continue

    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]

    let best = 0
    let bestD = Infinity
    for (let c = 0; c < CLUSTERS.length; c++) {
      const [cr, cg, cb] = CLUSTERS[c].from
      const d = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2
      if (d < bestD) { bestD = d; best = c }
    }
    counts.set(best, (counts.get(best) ?? 0) + 1)

    const [tr, tg, tb] = CLUSTERS[best].to
    data[i] = tr
    data[i + 1] = tg
    data[i + 2] = tb
  }

  await sharp(data, { raw: { width, height, channels } })
    .png({ compressionLevel: 9, effort: 10 })
    .toFile(OUT)

  console.log(`wrote ${OUT} — ${width}x${height}, ${(statSync(OUT).size / 1024).toFixed(0)} KB`)
  for (const [c, n] of [...counts.entries()].sort((a, b) => b[1] - a[1])) {
    const { from, to } = CLUSTERS[c]
    console.log(`   rgb(${from.join(',')}) -> rgb(${to.join(',')})`.padEnd(46) + `${n} px`)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
