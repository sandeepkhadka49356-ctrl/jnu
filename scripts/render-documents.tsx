/**
 * Renders the printed documents to a standalone HTML file for visual checking.
 *
 *   npx tsx scripts/render-documents.tsx
 *   node scripts/serve-preview.cjs            # then open the printed URL
 *
 * Why not just look at the admin screen: the admin panel is behind a server
 * session and needs a database, which makes a one-pixel adjustment a slow
 * loop. These templates take plain data and emit plain markup, so they can be
 * rendered on their own — which is also why DocumentSheet takes its font
 * classes as a prop instead of importing next/font.
 *
 * Output goes to public/__preview/ (git-ignored) so a static server rooted at
 * public/ resolves /images/university/… exactly as the real site does.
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
import { FONT_CSS, OVERLAY_CSS, OVERLAY_JS } from './preview-overlay'

const ROOT = process.cwd()
const OUT_DIR = join(ROOT, 'public', '__preview')
const FONT_SRC = join(ROOT, 'src', 'components', 'documents', 'fonts')
const FONT_OUT = join(OUT_DIR, 'fonts')

mkdirSync(FONT_OUT, { recursive: true })
for (const file of readdirSync(FONT_SRC)) {
  copyFileSync(join(FONT_SRC, file), join(FONT_OUT, file))
}


async function main() {
  const qr = (url: string | null) =>
    url
      ? QRCode.toString(url, {
          type: 'svg',
          margin: 0,
          errorCorrectionLevel: 'M',
          color: { dark: '#111111', light: '#0000' },
        })
      : Promise.resolve(null)

  // Each entry pairs a rendered sheet with the client's specimen photograph,
  // so the two can be superimposed. Matching from a photograph by eye does
  // not converge; overlaying them does.
  const sheets: {
    sample: string
    node: React.ReactElement
    /** Placement for a specimen whose scan is cropped. */
    fit?: { width: number; left: number; top: number }
  }[] = [
    { sample: '170-colour.png', node: <StatementOfMarks key="a" doc={SAMPLE_MARKS} qrSvg={await qr(SAMPLE_MARKS.verifyUrl)} /> },
    { sample: '175.png', node: <StatementOfMarks key="b" doc={SAMPLE_MARKS_FINAL} qrSvg={await qr(SAMPLE_MARKS_FINAL.verifyUrl)} /> },
    { sample: '176.png', node: <DegreeCertificate key="c" doc={SAMPLE_DEGREE} /> },
    { sample: '177.png', node: <MigrationCertificate key="d" doc={SAMPLE_MIGRATION} /> },
    {
      sample: '178.png',
      node: <ProvisionalCertificate key="e" doc={SAMPLE_PROVISIONAL} />,
      // Cropped on every side. Recovered by matching its content width to the
      // migration's 184.4mm between the same margins; the headers then agree
      // to within a millimetre, which is what says the scale is right.
      fit: { width: 185.7, left: 8.5, top: 14.9 },
    },
  ]

  const body = sheets
    .map(
      ({ sample, node, fit }) => {
        // A cropped specimen has to be placed, not just stretched to the
        // sheet width - see the note on ProvisionalCertificate.
        const style = fit
          ? ` style="width:${fit.width}mm;left:${fit.left}mm;top:${fit.top}mm"`
          : ''
        return `<div class="pair"><img class="specimen" src="samples/${sample}" alt=""${style}>${renderToStaticMarkup(node)}</div>`
      },
    )
    .join('\n')

  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>JNU document preview</title>
<style>${FONT_CSS}${OVERLAY_CSS}</style></head>
<body>${body}
<div id="hud">overlay <b id="pct">45</b>%  —  [2190/2192] opacity  [d] difference  [h] hide</div>
<script>${OVERLAY_JS}</script></body></html>`

  if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true })
  writeFileSync(join(OUT_DIR, 'documents.html'), html, 'utf8')
  console.log(`wrote ${join(OUT_DIR, 'documents.html')} — ${sheets.length} sheet(s)`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
