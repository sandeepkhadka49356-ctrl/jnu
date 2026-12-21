/**
 * Renders the four printed documents as a clean, print-ready page, for
 * showing the client.
 *
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/render-samples.tsx
 *   node scripts/serve-preview.cjs            # then open /__preview/samples.html
 *
 * Not the same job as scripts/render-documents.tsx. That one superimposes the
 * client's specimen photographs so a one-millimetre error becomes visible —
 * useful to work against, useless to send to anybody. This emits the sheets
 * on their own, one per A4 page, so printing it or saving it as PDF produces
 * the document at its true size.
 *
 * The data is invented. src/lib/documents/samples.ts holds names, roll
 * numbers and marks that match the real fields in *length* so the layout is
 * exercised honestly, without putting a real student's record in a file that
 * gets emailed around.
 *
 * `margin: 0` is deliberate and differs from globals.css, which uses a 6mm
 * margin and `zoom: 0.94`. That exists because a physical printer cannot
 * reach the edge of the sheet. A PDF page has no such limit, so the sheet is
 * written at exactly 210x297mm and the client's own printer applies whatever
 * unprintable margin it has — which is the thing they are checking.
 */

import { existsSync, mkdirSync, copyFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import React from 'react'
import QRCode from 'qrcode'
import { renderToStaticMarkup } from 'react-dom/server'

import { DegreeCertificate } from '../src/components/documents/DegreeCertificate'
import { MigrationCertificate } from '../src/components/documents/MigrationCertificate'
import { ProvisionalCertificate } from '../src/components/documents/ProvisionalCertificate'
import { StatementOfMarks } from '../src/components/documents/StatementOfMarks'
import {
  SAMPLE_DEGREE,
  SAMPLE_MARKS,
  SAMPLE_MARKS_FINAL,
  SAMPLE_MIGRATION,
  SAMPLE_PROVISIONAL,
} from '../src/lib/documents/samples'
import { FONT_CSS } from './preview-overlay'

const ROOT = process.cwd()
const OUT_DIR = join(ROOT, 'public', '__preview')
const FONT_SRC = join(ROOT, 'src', 'components', 'documents', 'fonts')
const FONT_OUT = join(OUT_DIR, 'fonts')

mkdirSync(FONT_OUT, { recursive: true })
for (const file of readdirSync(FONT_SRC)) {
  copyFileSync(join(FONT_SRC, file), join(FONT_OUT, file))
}

/**
 * Overrides the preview styling, which exists to make a sheet legible on a
 * grey screen. On paper the drop shadow prints as a grey smear and the gap
 * between sheets becomes a blank page.
 */
const PRINT_CSS = `
html, body { margin: 0; padding: 0; background: #fff; }
.jnu-doc {
  margin: 0 auto;
  box-shadow: none;
  background: #fff;
  break-after: page;
  page-break-after: always;
}
.jnu-doc:last-of-type { break-after: auto; page-break-after: auto; }
@page { size: A4 portrait; margin: 0; }
@media screen {
  body { background: #666; padding: 10mm 0; }
  .jnu-doc { box-shadow: 0 2px 18px rgba(0,0,0,.45); margin-bottom: 10mm; }
}
@media print {
  /* Without this the watermark, the seal and the degree's colour bands
     print as white. Chrome calls it "Background graphics". */
  * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
}
`

async function main() {
  const qr = (url: string | null) =>
    url
      ? QRCode.toString(url, {
          type: 'svg',
          margin: 0,
          errorCorrectionLevel: 'M',
          color: { dark: '#111111', light: '#ffffff' },
        })
      : Promise.resolve(null)

  const sheets: React.ReactElement[] = [
    <StatementOfMarks key="a" doc={SAMPLE_MARKS} qrSvg={await qr(SAMPLE_MARKS.verifyUrl)} />,
    <StatementOfMarks key="b" doc={SAMPLE_MARKS_FINAL} qrSvg={await qr(SAMPLE_MARKS_FINAL.verifyUrl)} />,
    <DegreeCertificate key="c" doc={SAMPLE_DEGREE} />,
    <MigrationCertificate key="d" doc={SAMPLE_MIGRATION} />,
    <ProvisionalCertificate key="e" doc={SAMPLE_PROVISIONAL} />,
  ]

  const body = sheets.map((node) => renderToStaticMarkup(node)).join('\n')

  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Jodhpur National University — document samples</title>
<style>${FONT_CSS}${PRINT_CSS}</style></head>
<body>${body}</body></html>`

  if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true })
  writeFileSync(join(OUT_DIR, 'samples.html'), html, 'utf8')
  console.log(`wrote ${join(OUT_DIR, 'samples.html')} — ${sheets.length} sheet(s), one per A4 page`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
