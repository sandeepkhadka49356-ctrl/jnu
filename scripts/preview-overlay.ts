/**
 * Shared chrome for the document preview scripts.
 *
 * Overlay controls, and the @font-face block a Next build would normally
 * generate. Used by scripts/render-documents.tsx (specimen comparison) and
 * scripts/render-live.tsx (real records).
 *
 * Superimposes the client's specimen photograph on the rendered sheet. The
 * specimen is scaled to exactly 210mm wide — the marksheet and degree samples
 * are true A4 ratio, so width alone registers them — and the keyboard toggles
 * between a plain overlay and a difference blend, which turns a
 * one-millimetre offset into a visible ghost. Matching a layout from a
 * photograph by eye does not converge; this does.
 *
 * Local tooling only. Never imported by the application.
 */

export const OVERLAY_CSS = `
.pair { position: relative; width: 210mm; margin: 0 auto 12mm; }
.pair .jnu-doc { margin: 0; }
.specimen {
  position: absolute; left: 0; top: 0; width: 210mm; z-index: 5;
  opacity: .45; pointer-events: none;
}
body.diff .specimen { mix-blend-mode: difference; opacity: 1; }
body.diff .pair { background: #fff; }
body.hide .specimen { display: none; }
#hud {
  position: fixed; left: 8px; bottom: 8px; z-index: 50;
  font: 12px ui-monospace, monospace; background: #111; color: #eee;
  padding: 6px 10px; border-radius: 4px; opacity: .9;
}
`

export const OVERLAY_JS = `
let pct = 45
const paint = () => {
  document.querySelectorAll('.specimen').forEach(el => { el.style.opacity = pct / 100 })
  document.getElementById('pct').textContent = pct
}
addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft')  { pct = Math.max(0, pct - 5); paint() }
  if (e.key === 'ArrowRight') { pct = Math.min(100, pct + 5); paint() }
  if (e.key === 'd') document.body.classList.toggle('diff')
  if (e.key === 'h') document.body.classList.toggle('hide')
})
paint()
`

/**
 * The @font-face block the Next build would normally generate. Kept in step
 * with src/components/documents/fonts.ts by hand — it is only ever used by
 * this preview, so a drift shows up as a visibly wrong preview and nothing
 * worse.
 */
export const FONT_CSS = `
@font-face { font-family: 'DocSans'; src: url('fonts/arimo-regular.woff2') format('woff2'); font-weight: 400; font-display: block; }
@font-face { font-family: 'DocSans'; src: url('fonts/arimo-bold.woff2') format('woff2'); font-weight: 700; font-display: block; }
@font-face { font-family: 'DocSerif'; src: url('fonts/tinos-regular.woff2') format('woff2'); font-weight: 400; font-style: normal; font-display: block; }
@font-face { font-family: 'DocSerif'; src: url('fonts/tinos-bold.woff2') format('woff2'); font-weight: 700; font-style: normal; font-display: block; }
@font-face { font-family: 'DocSerif'; src: url('fonts/tinos-italic.woff2') format('woff2'); font-weight: 400; font-style: italic; font-display: block; }
@font-face { font-family: 'DocSerif'; src: url('fonts/tinos-bolditalic.woff2') format('woff2'); font-weight: 700; font-style: italic; font-display: block; }
@font-face { font-family: 'DocTitle'; src: url('fonts/ebgaramond-regular.woff2') format('woff2'); font-weight: 400; font-display: block; }
@font-face { font-family: 'DocTitle'; src: url('fonts/ebgaramond-bold.woff2') format('woff2'); font-weight: 700; font-display: block; }
@font-face { font-family: 'DocNumeral'; src: url('fonts/caladea-bold.woff2') format('woff2'); font-weight: 700; font-display: block; }
@font-face { font-family: 'DocDeva'; src: url('fonts/notosansdevanagari.woff2') format('woff2'); font-weight: 400; font-display: block; }
@font-face { font-family: 'DocDeva'; src: url('fonts/notosansdevanagari-bold.woff2') format('woff2'); font-weight: 700; font-display: block; }
@font-face { font-family: 'DocScript'; src: url('fonts/Z003-MediumItalic.otf') format('opentype'); font-weight: 400; font-style: italic; font-display: block; }
@font-face { font-family: 'DocRound'; src: url('fonts/updock-regular.woff2') format('woff2'); font-weight: 400; font-style: normal; font-display: block; }
@font-face { font-family: 'DocRoundPick'; src: local('Edwardian Script ITC'); font-style: italic; size-adjust: 96.6%; font-display: block; }
:root {
  --doc-sans: 'DocSans', Arial, Helvetica, sans-serif;
  --doc-serif: 'DocSerif', 'Times New Roman', Times, serif;
  --doc-title: 'DocTitle', 'EB Garamond', Garamond, Constantia, serif;
  --doc-numeral: 'DocNumeral', Cambria, Caladea, Georgia, serif;
  --doc-deva: 'DocDeva', 'Nirmala UI', sans-serif;
  --doc-script: 'DocScript', 'Monotype Corsiva', cursive;
  --doc-round: 'DocRound', cursive;
}
html, body { margin: 0; padding: 0; background: #666; }
.jnu-doc { color: #111; background: #fff; margin: 0 auto 10mm; box-shadow: 0 2px 18px rgba(0,0,0,.45); font-family: var(--doc-sans); }
`
