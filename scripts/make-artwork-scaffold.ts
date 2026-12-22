/**
 * Builds the SVG scaffolds the blank artwork is traced on, one per document.
 *
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/make-artwork-scaffold.ts <dir-of-reference-images>
 *
 * Each scaffold is an A4 artboard at true size with three layers:
 *
 *   backdrop   the client's reference image, embedded, scaled to 210mm wide
 *   guides     every region the application prints into, as a labelled box
 *   grid       10mm rules, faint, to keep a traced line honest
 *
 * Trace the artwork on a layer above these, then delete all three before
 * exporting. See ARTWORK.md for what belongs in the artwork and what does not.
 *
 * Why scale on width alone: the reference images are cropped at the bottom but
 * not at the sides, which the crest proves. Scaled to 210mm, the migration
 * crest lands at x=9.49mm against the 9.5mm its template uses, and the marks
 * sheet's at 10.77 against 10.58. Height then follows the aspect ratio, which
 * is why two of the four end short of 297mm — correctly, since that is where
 * the client's image stops, not where the paper does.
 *
 * The output embeds the reference images, and those carry a real graduate's
 * details. The directory is git-ignored; keep it that way.
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import sharp from 'sharp'

const OUT_DIR = 'artwork-scaffold'

type Box = { x: number; y: number; w: number; h: number; label: string; kind?: 'data' | 'code' }

type Doc = {
  file: string
  name: string
  boxes: Box[]
}

/** Regions the application prints into. Millimetres from the page's top-left. */
const DOCS: Doc[] = [
  {
    file: '189.jpg',
    name: 'statement-of-marks',
    boxes: [
      { x: 118, y: 7.3, w: 76.8, h: 4, label: 'serial (right-aligned to 194.8)' },
      { x: 10, y: 52.8, w: 184.6, h: 5, label: 'programme' },
      { x: 10, y: 57.9, w: 184.6, h: 5, label: 'examination' },
      { x: 43, y: 65.3, w: 90, h: 16, label: 'candidate / father / mother' },
      { x: 166, y: 65.3, w: 29, h: 16, label: 'roll / enrolment / attempt' },
      { x: 11.1, y: 83.2, w: 184.6, h: 51, label: 'marks table interior (grid stays in artwork)' },
      { x: 104, y: 134.1, w: 91.7, h: 4, label: 'totals' },
      { x: 104.2, y: 138.1, w: 60, h: 4, label: 'remark' },
      { x: 128.1, y: 206.8, w: 16.5, h: 16.5, label: 'QR — generated', kind: 'code' },
      { x: 203.9, y: 114, w: 5.2, h: 61.5, label: 'barcode — generated', kind: 'code' },
      { x: 11.7, y: 225.7, w: 60, h: 10, label: 'issued on / place' },
    ],
  },
  {
    file: '188.jpg',
    name: 'degree',
    boxes: [
      { x: 9.6, y: 39.3, w: 50, h: 5, label: 'roll and year' },
      { x: 120, y: 39.3, w: 79.4, h: 5, label: 'enrolment no.' },
      { x: 59.1, y: 104.6, w: 120.7, h: 8, label: 'candidate name (rule at y=112.4 stays)' },
      { x: 149.4, y: 136.4, w: 24.5, h: 8, label: 'division (rule at y=143.4 stays)' },
      { x: 13, y: 150, w: 184, h: 10, label: 'award name' },
      { x: 13, y: 162, w: 184, h: 8, label: 'award abbreviation' },
      { x: 13, y: 176, w: 184, h: 8, label: 'examination held on' },
      { x: 9.6, y: 232, w: 60, h: 5, label: 'date of issue' },
    ],
  },
  /*
   * Migration and provisional are measured off these images, not off the
   * components. The components were built from the earlier photographs and
   * do not agree with the client's clean files: the migration's date sits at
   * y=234.6mm where the component puts it at 145, and the provisional's rows
   * are 15.9mm apart against the component's 14.1 — an 11% compression that
   * accumulates down the page. The clean files are the design, so they win,
   * and the components get re-aligned to the finished artwork afterwards.
   */
  {
    file: '191.jpg',
    name: 'migration',
    boxes: [
      { x: 162.5, y: 18, w: 25, h: 5.5, label: 'serial' },
      { x: 78, y: 106.5, w: 115, h: 5, label: 'candidate name' },
      { x: 78, y: 127, w: 115, h: 5, label: "father's name" },
      { x: 71, y: 148, w: 120, h: 5, label: 'enrolment no.' },
      { x: 50, y: 234, w: 45, h: 5, label: 'dated' },
    ],
  },
  {
    file: '190.jpg',
    name: 'provisional',
    boxes: [
      { x: 155, y: 0.5, w: 42, h: 5, label: 'serial' },
      { x: 30, y: 70, w: 45, h: 6, label: 'roll no.' },
      { x: 55, y: 87, w: 139, h: 6, label: 'candidate name' },
      { x: 55, y: 102.5, w: 139, h: 6, label: "father's name" },
      { x: 40, y: 118, w: 154, h: 6, label: "mother's name" },
      { x: 60, y: 133, w: 134, h: 6.5, label: 'programme' },
      { x: 60, y: 149.5, w: 134, h: 6, label: 'examination session' },
      { x: 70, y: 165.5, w: 110, h: 6, label: 'division' },
      { x: 45, y: 190.5, w: 50, h: 6, label: 'dated' },
    ],
  },
]

const A4 = { w: 210, h: 297 }
const DATA = 'rgb(226,0,122)'
const CODE = 'rgb(0,150,199)'

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

async function build(doc: Doc, srcDir: string) {
  const path = join(srcDir, doc.file)
  const meta = await sharp(path).metadata()
  if (!meta.width || !meta.height) throw new Error(`cannot read ${path}`)

  // Scaled to the page width; height follows, and may stop short of 297mm.
  const drawnH = +((meta.height / (meta.width / A4.w))).toFixed(2)
  const b64 = readFileSync(path).toString('base64')
  const mime = meta.format === 'png' ? 'image/png' : 'image/jpeg'

  const grid: string[] = []
  for (let x = 10; x < A4.w; x += 10)
    grid.push(`<line x1="${x}" y1="0" x2="${x}" y2="${A4.h}"/>`)
  for (let y = 10; y < A4.h; y += 10)
    grid.push(`<line x1="0" y1="${y}" x2="${A4.w}" y2="${y}"/>`)

  const boxes = doc.boxes
    .map((b) => {
      const c = b.kind === 'code' ? CODE : DATA
      return (
        `<g>` +
        `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" ` +
        `fill="none" stroke="${c}" stroke-width="0.2" stroke-dasharray="1.2 0.8"/>` +
        `<text x="${b.x}" y="${(b.y - 0.7).toFixed(2)}" font-family="Arial" font-size="1.9" ` +
        `fill="${c}">${esc(b.label)}</text>` +
        `</g>`
      )
    })
    .join('\n      ')

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
     width="${A4.w}mm" height="${A4.h}mm" viewBox="0 0 ${A4.w} ${A4.h}">
  <title>${esc(doc.name)} — tracing scaffold, A4 at true size (1 unit = 1mm)</title>
  <g id="page">
    <rect x="0" y="0" width="${A4.w}" height="${A4.h}" fill="#ffffff"/>
  </g>
  <g id="backdrop — client reference, LOCK ME">
    <image x="0" y="0" width="${A4.w}" height="${drawnH}"
           xlink:href="data:${mime};base64,${b64}"/>
  </g>
  <g id="grid 10mm — delete before export" stroke="rgb(140,190,235)" stroke-width="0.08" opacity="0.5">
    ${grid.join('\n    ')}
  </g>
  <g id="guides — leave these areas EMPTY, delete layer before export">
      ${boxes}
  </g>
</svg>
`

  if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true })
  const out = join(OUT_DIR, `${doc.name}-scaffold.svg`)
  writeFileSync(out, svg, 'utf8')
  console.log(
    `${doc.name.padEnd(20)} backdrop ${meta.width}x${meta.height} -> 210 x ${drawnH}mm` +
      `   ${doc.boxes.length} guides   ${(statSync(out).size / 1024).toFixed(0)} KB`
  )
}

async function main() {
  const srcDir = process.argv[2]
  if (!srcDir) {
    console.error('Usage: make-artwork-scaffold.ts <dir-of-reference-images>')
    process.exit(1)
  }
  for (const doc of DOCS) await build(doc, srcDir)
  console.log(`\nwrote ${DOCS.length} scaffolds to ${OUT_DIR}/ — see ARTWORK.md`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
