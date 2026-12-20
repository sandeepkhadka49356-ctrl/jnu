/**
 * Overlay chrome for the document preview (scripts/render-documents.tsx).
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
