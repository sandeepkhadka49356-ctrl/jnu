/**
 * Lifts each officer's signature off the client's artwork as a transparent PNG.
 *
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/extract-signatures.ts <dir-of-reference-images>
 *
 * Reproduced with permission, relayed by the client on 22 Dec 2026. These are
 * facsimile signatures on the university's own documents, which is what the
 * specimens already show — every one of them is printed, not wet.
 *
 * Four documents, four signatories, and they are not interchangeable: the
 * marks sheet is signed by the Controller of Examination, the migration by
 * the Asstt. Registrar, the provisional by the Registrar, and the degree
 * carries both the Chancellor and the Vice-Chancellor. Until now all of them
 * drew the Controller's.
 *
 * Two separation modes, because the pages differ:
 *
 *   warm  the marks sheet only. Its watermark runs underneath the signature
 *         and both are mid-tone, so darkness alone cannot tell them apart.
 *         The watermark is light and blue-shifted, the pen dark and warm, so
 *         the test is hue.
 *   dark  everywhere else. Nothing lies under these signatures, and two of
 *         them are coloured — the Chancellor's is green — which a hue test
 *         tuned for a warm pen would throw away.
 */
import { existsSync, mkdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

import sharp from 'sharp'

const OUT_DIR = join('public', 'images', 'university')

type Job = {
  /** Reference image. */
  src: string
  /** Output stem: signature-<name>.png */
  name: string
  /** Search window in millimetres, on the page scaled to 210mm wide. */
  win: { x0: number; y0: number; x1: number; y1: number }
  mode: 'warm' | 'dark'
  /** Also reject blue-ahead pixels, for a black pen over a navy form. */
  penOnly?: boolean
  /** Take alpha only inside the window, so the 3px pad cannot pull in a neighbour. */
  clip?: boolean
  /**
   * The pen's own colour, so alpha can carry coverage alone.
   *
   * Without it a half-covered edge pixel is faded twice: it keeps the pale
   * colour the scanner saw AND gets a part-way alpha, so it prints at about
   * a quarter of its weight. Measured against the client's files, that cost
   * the signatures between 15% and 52% of their ink.
   */
  pen?: [number, number, number]
}

const JOBS: Job[] = [
  { src: '189.jpg', name: 'controller', win: { x0: 150, y0: 205, x1: 200, y1: 224 }, mode: 'warm' },
  /* The window used to stop at 211mm and start at 196, which cut the tail
     off the Asstt. Registrar's flourish: the stroke runs to 214.2mm and its
     top reaches 195.7. Widening it pulls the maroon "Asstt. Registrar"
     caption into frame, so 'dark' now also demands a neutral pixel. */
  { src: '191.jpg', name: 'asst-registrar', win: { x0: 148, y0: 194, x1: 196, y1: 215 }, mode: 'dark', pen: [45, 42, 42] },
  /* The window has to reach down to the underline's lower-left tail, which
     starts below the navy "Registrar" caption, so this job also rejects
     blue-ahead pixels. The old window stopped short on both axes and cut
     off that tail and the right-hand dot. Coordinates are in the script's
     own W/210 units; see the note on `ppm` below. */
  { src: '190.jpg', name: 'registrar', win: { x0: 162, y0: 181.8, x1: 201.7, y1: 199.3 }, mode: 'dark', penOnly: true, pen: [38, 36, 36] },
  /* The Chancellor signs in green ink; the Vice-Chancellor in black. */
  { src: '188.jpg', name: 'chancellor', win: { x0: 8, y0: 240, x1: 72, y1: 255 }, mode: 'dark', pen: [40, 145, 97] },
  /* The stroke runs to 259.3mm and the window stopped at 257, so the tail
     and the right-hand terminal were cut off. Reaching far enough brings
     the caption's ascenders within the 3px pad, hence `clip`. */
  { src: '188.jpg', name: 'vice-chancellor', win: { x0: 133, y0: 240, x1: 196, y1: 259.4 }, mode: 'dark', clip: true, pen: [50, 47, 46] },
]

/** Lighter than this is paper or watermark. */
const LIGHT = 185
/** With `pen` set, paper is this and anything darker carries some ink. */
const PAPER = 252
/** ...but ignore the last few levels, which are scanner noise. */
const NOISE = 240
/** Darker than this is full ink. */
const DARK = 95
/** More blue than red by this much means watermark, not pen (warm mode). */
const BLUE_CAST = 8
/** Red ahead of blue by this much means the maroon printed form (dark mode). */
const NEUTRAL_RED = 40
/** Blue ahead of red by this much means the navy printed form (penOnly jobs). */
const NEUTRAL_BLUE = 15
/** ...and red ahead of green, which maroon shows more strongly still. */
const NEUTRAL_RED_G = 30
/** Printed at roughly 25-35mm wide; 4x the scan is about 550dpi. */
const UPSCALE = 4

async function extract(job: Job, dir: string) {
  const { data, info } = await sharp(join(dir, job.src)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: W, height: H, channels: C } = info
  /*
   * Note: W/210 assumes each scan is a full-width A4 page. That is true of
   * 188/189/191 but NOT of 190, the provisional, which is cropped to its
   * content and is really 1312px across 184.3mm. Every window above was
   * tuned in these units against its own scan, so they all land correctly;
   * "correcting" this to a per-file scale would silently move all five.
   * Leave it, and keep windows in these units. The millimetre figures the
   * log prints for 190 read about 14% large for the same reason.
   */
  const ppm = W / 210
  const px = (mm: number) => Math.round(mm * ppm)

  const lumAt = (i: number) => 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
  /**
   * Pen, not printed form. Every signature here is black or green ink; the
   * forms around them are maroon, so a pixel whose red runs well ahead of
   * its green and blue is the printed caption, not the pen. The Chancellor's
   * green signature passes, which a plain warm/cool test would not allow.
   */
  const isNeutral = (i: number) =>
    data[i] - data[i + 2] < NEUTRAL_RED &&
    data[i] - data[i + 1] < NEUTRAL_RED_G &&
    (!job.penOnly || data[i + 2] - data[i] < NEUTRAL_BLUE)
  const isInk = (i: number) =>
    job.mode === 'warm'
      ? lumAt(i) < 170 && data[i + 2] - data[i] < BLUE_CAST
      : lumAt(i) < 170 && isNeutral(i)

  const penLum = job.pen ? 0.299 * job.pen[0] + 0.587 * job.pen[1] + 0.114 * job.pen[2] : 0

  const x0w = Math.max(0, px(job.win.x0))
  const x1w = Math.min(W, px(job.win.x1))
  const y0w = Math.max(0, px(job.win.y0))
  const y1w = Math.min(H, px(job.win.y1))

  let x0 = W, y0 = H, x1 = -1, y1 = -1
  for (let y = y0w; y < y1w; y++)
    for (let x = x0w; x < x1w; x++) {
      if (!isInk((y * W + x) * C)) continue
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
  if (x1 < 0) {
    console.error(`  ${job.name}: nothing found in the window`)
    return
  }

  const pad = 3
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad)
  x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad)
  const w = x1 - x0 + 1
  const h = y1 - y0 + 1

  const out = Buffer.alloc(w * h * 4)
  let inked = 0
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = ((y + y0) * W + (x + x0)) * C
      const o = (y * w + x) * 4
      const lum = lumAt(i)
      let alpha = 0
      const inside =
        !job.clip ||
        (x + x0 >= x0w && x + x0 < x1w && y + y0 >= y0w && y + y0 < y1w)
      if (inside && (job.mode === 'warm' ? data[i + 2] - data[i] < BLUE_CAST : isNeutral(i))) {
        alpha = job.pen
          ? lum < NOISE
            ? Math.round(255 * Math.min(1, Math.max(0, (PAPER - lum) / (PAPER - penLum))))
            : 0
          : Math.round(255 * Math.min(1, Math.max(0, (LIGHT - lum) / (LIGHT - DARK))))
      }
      if (alpha > 0) inked++
      out[o] = job.pen ? job.pen[0] : data[i]
      out[o + 1] = job.pen ? job.pen[1] : data[i + 1]
      out[o + 2] = job.pen ? job.pen[2] : data[i + 2]
      out[o + 3] = alpha
    }

  if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true })
  const dest = join(OUT_DIR, `signature-${job.name}.png`)
  await sharp(out, { raw: { width: w, height: h, channels: 4 } })
    .resize(w * UPSCALE, h * UPSCALE, { kernel: 'lanczos3' })
    .png({ compressionLevel: 9, effort: 10 })
    .toFile(dest)

  console.log(
    `  ${job.name.padEnd(16)} ${(w / ppm).toFixed(1)}x${(h / ppm).toFixed(1)}mm at ` +
      `(${(x0 / ppm).toFixed(1)}, ${(y0 / ppm).toFixed(1)})   ${inked} inked px   ` +
      `${(statSync(dest).size / 1024).toFixed(0)} KB`
  )
}

async function main() {
  const dir = process.argv[2]
  if (!dir) {
    console.error('Usage: extract-signatures.ts <dir-of-reference-images>')
    process.exit(1)
  }
  console.log('signatures:')
  for (const job of JOBS) await extract(job, dir)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
