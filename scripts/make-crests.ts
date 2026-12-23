/**
 * Builds the single-ink crests the printed documents use, from the colour one.
 *
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/make-crests.ts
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

const SRC = 'public/images/university/jnu-crest.png'

type Ink = [number, number, number]
const WHITE: Ink = [255, 255, 255]

/**
 * One crest per ink. The documents are each printed in a single colour and
 * the crest follows, so the same artwork is reproduced four ways.
 *
 *   violet  the marks sheet. Measured off its title and crest ring.
 *   maroon  the migration. Its crest reads rgb(130,51,46) at the ring.
 *   navy    the provisional. rgb(24,59,81).
 *   green   the seal on the migration and provisional, which is *not* the
 *           document's own ink — both print a pale green stamp, rgb(192,223,191)
 *           and rgb(187,223,197), over maroon and navy pages respectively.
 *
 * The mid tint is the central disc. For violet it was measured directly; for
 * the others it is the same step toward white, which is 28.3% of the distance
 * from the ink to white — the ratio the violet pair gives.
 */
/**
 * `line` picks the line-art treatment instead of the tinted one.
 *
 * The marks sheet prints the crest as a solid two-tone wash; the migration
 * certificate prints it as an engraved seal — a fine ring with a white
 * interior and a sunburst whose teeth are separated by white gaps. Measured
 * in radial bands from the centre out, the client's migration crest runs
 * 0.15-0.18 ink across bands 1-3 where the tinted build gives 0.62-0.78,
 * and its rim band is a 0.49 sunburst where the tinted build is a solid
 * 1.00 annulus. Same artwork, different rendering, so it is a flag here
 * rather than a second source file.
 */
const VARIANTS: {
  name: string
  dark: Ink
  mid: Ink
  line?: boolean
  /** Full per-cluster output, in clustersFor order, instead of the two-tint scheme. */
  palette?: Ink[]
  /** false keeps the artwork's own hairlines; the default grows them. */
  dilate?: boolean
}[] = [
  { name: 'violet', dark: [56, 40, 128], mid: [104, 104, 170] },
  /* rgb(160,45,40): the median of every stroke-interior pixel (four ink
     neighbours, so no antialiased edges) across the client's masthead,
     Devanagari, title and crest ring — four elements agreeing within 2. */
  { name: 'maroon', dark: [160, 45, 40], mid: [173, 104, 95], line: true },
  /* Line art, like maroon and green — the provisional's crest is a
     saw-tooth ring around white paper, not the filled disc this used to
     produce. The ink is lighter than the rgb(21,52,72) assumed before:
     eight thick-stroke readings off the client's provisional (Devanagari
     bar, English masthead, title, crest ring, rule, labels) land between
     rgb(29,63,83) and rgb(32,64,86). Thin lettering in the same scan reads
     36-38, which is JPEG blur on thin strokes, not a second ink. */
  { name: 'navy', dark: [30, 63, 85], mid: [93, 118, 134], line: true },
  /* The office's rubber stamp is line art, not a filled disc: a saw-tooth
     ring of separate teeth around white paper. Without `line` the orange
     rays map to ink and close the gaps, which is why this one used to
     print as a solid annulus.

     One flat green, baked in rather than faked with opacity. Measured as
     the stroke interior of the migration specimen, rgb(190,222,194), and
     of the provisional's own stamp, rgb(192,222,195) — two documents, one
     ink, agreeing within 2. Neither sheet applies opacity any more. */
  { name: 'green', dark: [190, 222, 194], mid: [190, 222, 194], line: true },
  /*
   * The degree certificate is the one sheet that prints the crest in colour,
   * so it is not a tint of anything — it needs the whole palette. Measured
   * as stroke interiors of the crest in its blue header band: the ring runs
   * rgb(230,67,36) where our source art is rgb(171,1,24), the teeth match
   * the sheet's own amber band, the central disc is near-cream, and the
   * lotus sits on the band blue rather than on the source's darker blue.
   *
   * "dilate: false" because this rendition is not thickened: the client's
   * lettering here is the artwork's own hairline, unlike the single-ink
   * documents, whose strokes had to be grown to meet the print.
   */
  {
    name: 'degree',
    dark: [230, 67, 36],
    mid: [253, 251, 228],
    dilate: false,
    palette: [
      WHITE,            // paper and the lotus petals
      [253, 251, 228],  // the central disc
      [230, 67, 36],    // the ring
      [250, 167, 44],   // the teeth
      [20, 20, 20],     // the lamp and the lettering, left as drawn
      [91, 191, 224],   // behind the lotus — the band's own blue
      [190, 200, 205],  // mid greys, so edges do not jump
    ],
  },
]

/** Source clusters, each with the ink it becomes. */
const clustersFor = (DARK: Ink, MID: Ink, LINE: boolean): { from: Ink; to: Ink }[] => [
  { from: [235, 235, 235], to: WHITE },   // paper and the lotus petals
  // The two clusters that separate the line-art seal from the tinted wash:
  // the central disc is the interior fill, the rays are the gaps between
  // the sunburst's teeth. Blue (below) is NOT one of them — it is only 9%
  // of band 4 and the client's seal has a dark ring there too, so it stays.
  { from: [224, 192, 128], to: LINE ? WHITE : MID },   // the central disc
  { from: [160, 20, 20], to: DARK },      // the ring
  { from: [230, 120, 30], to: LINE ? WHITE : DARK },   // the rays
  { from: [20, 20, 20], to: DARK },       // the lamp, the lettering
  { from: [40, 140, 200], to: DARK },     // behind the lotus — see note below
  { from: [150, 150, 150], to: [
    Math.round((DARK[0] + 255 * 2) / 3), Math.round((DARK[1] + 255 * 2) / 3), Math.round((DARK[2] + 255 * 2) / 3),
  ] }, // mid greys, so edges do not jump
]

async function build(v: (typeof VARIANTS)[number], OUT: string) {
  const DARK = v.dark
  const MID = v.mid
  const LINE = !!v.line
  const base = clustersFor(DARK, MID, LINE)
  const CLUSTERS = v.palette ? base.map((c, i) => ({ ...c, to: v.palette![i] })) : base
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

  /*
   * Thicken the ink. The lettering rings on the specimen measure 0.18–0.21mm
   * at the printed 20.8mm; straight off the client's artwork they come out at
   * 0.06–0.08mm, so the crest reads as a fine outline where the document
   * reads as solid. That is a difference between the two renditions, not
   * between the two files — the document is the thing being matched, so the
   * strokes are grown to meet it.
   *
   * A max-filter on "is this pixel dark" over a disc of DILATE px. At 768px
   * for a 20.8mm crest, one pixel is 0.027mm, so radius 2 adds about 0.11mm
   * across a stroke — 0.07mm to 0.18mm, which is the measured gap. The outer
   * ring is ~2mm thick and does not care.
   */
  const DILATE = 2
  /** Anything that survives an erosion by this is a solid mass, not a stroke. */
  const OPEN = 5
  const isDark = new Uint8Array(width * height)
  for (let p = 0; p < width * height; p++) {
    const i = p * channels
    if (data[i + 3] < 8) continue
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
    if (lum < 110) isDark[p] = 1
  }
  const disc = (r: number) => {
    const o: number[] = []
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++)
        if (dx * dx + dy * dy <= r * r) o.push(dy * width + dx)
    return o
  }
  const morph = (src: Uint8Array, r: number, mode: 'erode' | 'dilate') => {
    const off = disc(r)
    const out = new Uint8Array(width * height)
    for (let y = r; y < height - r; y++) {
      for (let x = r; x < width - r; x++) {
        const p = y * width + x
        if (mode === 'dilate') {
          if (src[p]) { out[p] = 1; continue }
          for (const o of off) if (src[p + o]) { out[p] = 1; break }
        } else {
          let all = 1
          for (const o of off) if (!src[p + o]) { all = 0; break }
          out[p] = all
        }
      }
    }
    return out
  }

  /*
   * Grow the strokes, not the ring. A blanket dilation also fattens the outer
   * band, which is already a shade heavier than the specimen's. An opening
   * (erode then dilate) keeps only what is genuinely solid — the ring, the
   * lamp, the disc — so subtracting it leaves the lettering and the lotus
   * outlines, and only those are grown.
   */
  const solid = morph(morph(isDark, OPEN, 'erode'), OPEN, 'dilate')
  /*
   * ...and only inside the lettering band. The sawtooth on the ring's inner
   * edge is thin by this test too, so growing everything thin merged the
   * teeth into a solid band: 99% ink at r=0.78 where the specimen reads 23%.
   * The two rings of type sit between 0.60 and 0.755 of the radius; nothing
   * outside that needs growing, and the lotus outlines already match.
   */
  const R0 = 0.60, R1 = 0.755
  const cx = width / 2, cy = height / 2, rad = width / 2
  const thin = new Uint8Array(width * height)
  for (let p = 0; p < width * height; p++) {
    if (!isDark[p] || solid[p]) continue
    const x = p % width, y = (p / width) | 0
    const f = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad
    if (f >= R0 && f <= R1) thin[p] = 1
  }
  const grownThin = morph(thin, DILATE, 'dilate')
  const grown = new Uint8Array(width * height)
  for (let p = 0; p < width * height; p++) grown[p] = isDark[p] || grownThin[p] ? 1 : 0
  let thickened = 0
  if (v.dilate !== false) {
    for (let p = 0; p < width * height; p++) {
      if (!grown[p] || isDark[p]) continue
      const i = p * channels
      if (data[i + 3] < 8) continue        // never paint outside the circle
      data[i] = DARK[0]; data[i + 1] = DARK[1]; data[i + 2] = DARK[2]
      thickened++
    }
  }

  await sharp(data, { raw: { width, height, channels } })
    .png({ compressionLevel: 9, effort: 10 })
    .toFile(OUT)

  console.log(`thickened ${thickened} px (dilate r=${DILATE})`)

  console.log(`wrote ${OUT} — ${width}x${height}, ${(statSync(OUT).size / 1024).toFixed(0)} KB`)
  for (const [c, n] of [...counts.entries()].sort((a, b) => b[1] - a[1])) {
    const { from, to } = CLUSTERS[c]
    console.log(`   rgb(${from.join(',')}) -> rgb(${to.join(',')})`.padEnd(46) + `${n} px`)
  }
}

async function main() {
  for (const v of VARIANTS) {
    await build(v, `public/images/university/jnu-crest-${v.name}.png`)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
