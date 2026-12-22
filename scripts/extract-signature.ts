/**
 * Lifts the Controller of Examination's signature off a scanned marks sheet
 * and writes it as a transparent PNG.
 *
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/extract-signature.ts <scan.jpg>
 *
 * Reproduced with the Controller's permission, relayed by the client on
 * 22 Dec 2026. It is a facsimile signature on the university's own
 * documents, which is what the specimen already shows — the 2017 sheet this
 * came from carries the same printed signature, not a wet one.
 *
 * The separation is a hue test, not a threshold. The sheet's watermark runs
 * underneath the signature, and both are mid-tone, so darkness alone cannot
 * tell them apart. The watermark is blue-shifted (b-r of about +8) and light;
 * the signature is warm and dark (ink core rgb(112,101,99)). Requiring a
 * pixel to be both dark AND not blue-shifted drops the watermark cleanly.
 *
 * Alpha is a ramp rather than a cut, so the pen's thin tails survive. Pixel
 * colour is kept as scanned instead of being flattened to one ink, so the
 * reproduction looks like the signature on the specimen rather than a traced
 * copy of it.
 */
import { statSync } from 'node:fs'

import sharp from 'sharp'

const OUT = 'public/images/brand/controller-signature.png'

/** Search window on a 1131px-wide A4 scan: above the caption, right half. */
const WINDOW = { x0: 845, y0: 1118, x1: 1045, y1: 1200 }
/** Lighter than this is paper or watermark. At 195 the watermark's own
 *  mid-tones (lum about 190) still earned a few levels of alpha and ghosted
 *  through; the signature's antialiased edges start well below this. */
const LIGHT = 174
/** Darker than this is full ink. */
const DARK = 100
/** More blue than red by this much means watermark, not pen. */
const BLUE_CAST = 8
/** Printed at ~25mm wide; 4x the scan gives about 550dpi. */
const UPSCALE = 4

async function main() {
  const src = process.argv[2]
  if (!src) {
    console.error('Usage: extract-signature.ts <scan.jpg>')
    process.exit(1)
  }

  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: W, height: H, channels: C } = info

  const lumAt = (i: number) => 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
  const isInk = (i: number) => lumAt(i) < 170 && data[i + 2] - data[i] < BLUE_CAST

  // Tight bounds on the strokes, so the crop does not carry stray watermark.
  let x0 = W, y0 = H, x1 = -1, y1 = -1
  for (let y = WINDOW.y0; y < Math.min(WINDOW.y1, H); y++) {
    for (let x = WINDOW.x0; x < Math.min(WINDOW.x1, W); x++) {
      if (!isInk((y * W + x) * C)) continue
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
  }
  if (x1 < 0) {
    console.error('No signature found in the window.')
    process.exit(1)
  }

  const pad = 3
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad)
  x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad)
  const w = x1 - x0 + 1
  const h = y1 - y0 + 1

  const out = Buffer.alloc(w * h * 4)
  let inked = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = ((y + y0) * W + (x + x0)) * C
      const o = (y * w + x) * 4
      const lum = lumAt(i)
      const blue = data[i + 2] - data[i]

      let alpha = 0
      if (blue < BLUE_CAST) {
        alpha = Math.round(255 * Math.min(1, Math.max(0, (LIGHT - lum) / (LIGHT - DARK))))
      }
      if (alpha > 0) inked++
      out[o] = data[i]
      out[o + 1] = data[i + 1]
      out[o + 2] = data[i + 2]
      out[o + 3] = alpha
    }
  }

  await sharp(out, { raw: { width: w, height: h, channels: 4 } })
    .resize(w * UPSCALE, h * UPSCALE, { kernel: 'lanczos3' })
    .png({ compressionLevel: 9, effort: 10 })
    .toFile(OUT)

  const PPM = 1131 / 210
  console.log(
    `wrote ${OUT} — ${w * UPSCALE}x${h * UPSCALE}px, ` +
      `${(w / PPM).toFixed(1)}x${(h / PPM).toFixed(1)}mm as printed, ` +
      `${inked} inked px, ${(statSync(OUT).size / 1024).toFixed(0)} KB`
  )
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
