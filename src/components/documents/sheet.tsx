'use client'

import QRCode from 'qrcode'
import { useEffect, useState } from 'react'

import { code128 } from '@/lib/documents/barcode'

import { MASTHEAD_DEVA, type MastheadDoc } from './masthead-deva'

/**
 * Shared furniture for the four printed university documents.
 *
 * Everything is laid out in millimetres on a true A4 canvas. The samples the
 * client supplied are fixed-position documents — a field sits where it sits,
 * and the office compares a new print against a twenty-year run of old ones —
 * so this is deliberately absolute positioning rather than flow layout. A
 * reflow that moved a field two millimetres would be a defect here, not a
 * responsive nicety.
 *
 * Printing: see the `jnu-doc` rules in globals.css. The sheet is designed at
 * 210 x 297 mm and scaled into the printable area, because office printers
 * cannot reach the paper edge.
 */

export const A4 = { width: 210, height: 297 } as const

/** Millimetres to a CSS length. Keeps the templates free of unit noise. */
export const mm = (value: number) => `${value}mm`

/**
 * Absolutely positioned text. `x`/`y` are the millimetre offsets of the box;
 * `align` moves the anchor so centred headings can be positioned by their
 * centre line rather than by a left edge nobody measured.
 */
export function At({
  x,
  y,
  w,
  align = 'left',
  size,
  weight,
  font = 'sans',
  color,
  letterSpacing,
  lineHeight,
  style,
  children,
}: {
  x: number
  y: number
  w?: number
  align?: 'left' | 'center' | 'right'
  /** Point size, as a document is specified in points. */
  size?: number
  weight?: 400 | 700
  font?: 'sans' | 'serif' | 'title' | 'numeral' | 'deva' | 'script'
  color?: string
  letterSpacing?: number
  lineHeight?: number
  style?: React.CSSProperties
  children: React.ReactNode
}) {
  const families: Record<string, string> = {
    sans: 'var(--doc-sans)',
    serif: 'var(--doc-serif)',
    title: 'var(--doc-title)',
    numeral: 'var(--doc-numeral)',
    deva: 'var(--doc-deva)',
    script: 'var(--doc-script)',
  }
  return (
    <div
      style={{
        position: 'absolute',
        left: mm(x),
        top: mm(y),
        width: w === undefined ? undefined : mm(w),
        textAlign: align,
        fontFamily: families[font],
        fontSize: size === undefined ? undefined : `${size}pt`,
        fontWeight: weight,
        fontStyle: font === 'script' ? 'italic' : undefined,
        color,
        letterSpacing: letterSpacing === undefined ? undefined : `${letterSpacing}mm`,
        lineHeight: lineHeight ?? 1.15,
        whiteSpace: 'pre',
        ...style,
      }}
    >
      {children}
    </div>
  )
}

/**
 * The tiled university-name watermark that covers the statement of marks.
 *
 * This is the sheet's own anti-copy device, and the reason the specimen
 * overlay this codebase used to print is not needed: the genuine documents
 * have always carried it. Rows are offset alternately so the pattern does not
 * form vertical channels, exactly as on the samples.
 */
export function TiledWatermark({
  text,
  color = '#c9cfe0',
  size = 8.5,
  rowGap = 5.1,
  opacity = 0.75,
}: {
  text: string
  color?: string
  size?: number
  rowGap?: number
  opacity?: number
}) {
  const rows = Math.ceil(A4.height / rowGap) + 1
  return (
    <div
      aria-hidden
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
        opacity,
      }}
    >
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            top: mm(i * rowGap - 2),
            left: mm(i % 2 === 0 ? -34 : -62),
            width: mm(A4.width + 80),
            whiteSpace: 'nowrap',
            fontFamily: 'var(--doc-title)',
            fontSize: `${size}pt`,
            color,
            letterSpacing: '0.18mm',
          }}
        >
          {`${text}\u2003`.repeat(9)}
        </div>
      ))}
    </div>
  )
}

/** The QR code, rendered as SVG so it prints at the printer's resolution. */
export function QrBlock({
  value,
  size,
  x,
  y,
  dark = '#111111',
  initialSvg = null,
}: {
  value: string | null
  /** Side length in millimetres. */
  size: number
  x: number
  y: number
  dark?: string
  /**
   * A pre-rendered QR, for callers that already have one — a server render,
   * or the offline preview script. Avoids a frame with an empty square where
   * the code belongs.
   */
  initialSvg?: string | null
}) {
  const [svg, setSvg] = useState<string | null>(initialSvg)

  useEffect(() => {
    if (!value || initialSvg) return
    let cancelled = false
    QRCode.toString(value, {
      type: 'svg',
      margin: 0,
      errorCorrectionLevel: 'M',
      color: { dark, light: '#0000' },
    })
      .then((out) => {
        if (!cancelled) setSvg(out)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [value, dark, initialSvg])

  if (!svg) return null
  return (
    <div
      style={{ position: 'absolute', left: mm(x), top: mm(y), width: mm(size), height: mm(size) }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}

/**
 * The vertical Code 128 barcode down the right edge of the statement.
 *
 * Drawn as SVG rects rather than a barcode font: a font would be subject to
 * the printer substituting it, and a substituted barcode scans as whatever
 * the substitute happens to look like. Rects cannot be substituted.
 */
export function VerticalBarcode({
  value,
  x,
  y,
  length,
  thickness,
  color = '#111111',
}: {
  value: string | null
  x: number
  y: number
  /** Run of the symbol along the page, in millimetres. */
  length: number
  /** How far the bars stand out from the edge, in millimetres. */
  thickness: number
  color?: string
}) {
  if (!value) return null
  let encoded
  try {
    encoded = code128(value)
  } catch {
    // An unencodable serial must not take the whole sheet down; the QR code
    // and the printed number still carry it.
    return null
  }
  const { modules, totalModules } = encoded
  const unit = length / totalModules

  let cursor = 0
  const bars = modules.map((m, i) => {
    const at = cursor
    cursor += m.width
    if (!m.bar) return null
    return <rect key={i} x={0} y={at * unit} width={thickness} height={m.width * unit} fill={color} />
  })

  return (
    <svg
      aria-hidden
      style={{ position: 'absolute', left: mm(x), top: mm(y) }}
      width={mm(thickness)}
      height={mm(length)}
      viewBox={`0 0 ${thickness} ${length}`}
    >
      {bars}
    </svg>
  )
}

/** A page size in millimetres. */
export type PageSize = { width: number; height: number }

/**
 * The canvas every document sits on. A4 unless a size is given.
 *
 * Why the size is a parameter at all: the migration and provisional specimens
 * photograph at a 0.82 width-to-height ratio against A4's 0.707, which looks
 * at first like a smaller sheet. It is not. In the provisional scan the
 * content runs to x=0 AND to the right-hand edge, which cannot happen on a
 * printed page with margins — that image is cropped on every side, so its
 * ratio says nothing about the paper. The migration scan keeps its side
 * margins and is consistent with A4 width.
 *
 * So both are built at A4, and every position is measured from the top-left
 * of the printed area, which is the part a crop cannot move. If the office
 * measures a physical copy and it turns out shorter, only `height` changes —
 * nothing on any of these sheets is positioned from the bottom edge.
 *
 * `kind` becomes a data attribute so the print rules in globals.css can pick
 * the right named page without each template repeating them.
 */
export function DocumentSheet({
  kind,
  background = '#ffffff',
  className = '',
  size = A4,
  children,
}: {
  kind: 'marks' | 'degree' | 'migration' | 'provisional'
  background?: string
  /** Page size in millimetres. Defaults to A4; see the note above. */
  size?: PageSize
  /**
   * Font-variable classes for the sheet. Supplied by the caller rather than
   * imported here, because next/font/local only runs inside a Next build —
   * keeping it out lets the templates be rendered by a plain script for
   * visual checking. See scripts/render-documents.tsx.
   */
  className?: string
  children: React.ReactNode
}) {
  return (
    <div
      className={`jnu-doc ${className}`}
      data-doc={kind}
      style={{
        position: 'relative',
        width: mm(size.width),
        height: mm(size.height),
        background,
        overflow: 'hidden',
        color: '#111',
      }}
    >
      {children}
    </div>
  )
}

/**
 * A label, a dotted leader, a value, and more dots to the right margin.
 *
 * Both the migration and provisional certificates are forms of this shape.
 * The leader is a dotted bottom border rather than a run of typed periods,
 * so a long name pushes the trailing dots along instead of overrunning them —
 * which is what the typed originals did badly and what the registrar notices.
 */
export function DottedField({
  x,
  y,
  w,
  label,
  /** Width of the dotted run between the label and the value, in millimetres. */
  lead,
  value,
  size,
  labelColor,
  valueColor,
  font = 'serif',
  labelWeight = 400,
  valueWeight = 700,
  labelItalic = false,
  valueFont,
}: {
  x: number
  y: number
  w: number
  label: string
  lead: number
  value: React.ReactNode
  size: number
  labelColor: string
  valueColor: string
  font?: 'sans' | 'serif'
  labelWeight?: 400 | 700
  valueWeight?: 400 | 700
  /** The provisional certificate sets its labels in serif italic. */
  labelItalic?: boolean
  /** Defaults to the label's font; the provisional sets values in sans. */
  valueFont?: 'sans' | 'serif'
}) {
  const dots = {
    borderBottom: `0.35mm dotted ${labelColor}`,
    alignSelf: 'flex-end' as const,
    marginBottom: '0.7mm',
  }
  return (
    <div
      style={{
        position: 'absolute',
        left: mm(x),
        top: mm(y),
        width: mm(w),
        display: 'flex',
        alignItems: 'baseline',
        fontFamily: font === 'sans' ? 'var(--doc-sans)' : 'var(--doc-serif)',
        fontSize: `${size}pt`,
        lineHeight: 1.15,
        color: labelColor,
        fontWeight: labelWeight,
        fontStyle: labelItalic ? 'italic' : undefined,
        whiteSpace: 'pre',
      }}
    >
      <span>{label}</span>
      <span style={{ ...dots, flex: '0 0 auto', width: mm(lead) }} />
      <span
        style={{
          color: valueColor,
          fontWeight: valueWeight,
          fontStyle: 'normal',
          fontFamily:
            valueFont === undefined
              ? undefined
              : valueFont === 'sans'
                ? 'var(--doc-sans)'
                : 'var(--doc-serif)',
        }}
      >
        {value}
      </span>
      <span style={{ ...dots, flex: '1 1 auto' }} />
    </div>
  )
}

/**
 * A leader of separate round dots, positioned by the dots themselves.
 *
 * `DottedField` draws its leader as a CSS `dotted` border, which Chrome
 * renders at a pitch of about twice the border width. The migration
 * certificate's leader is typed periods: 0.68mm across at a 1.49mm pitch,
 * a ratio of 2.2 that no border can produce. It also has to run *under* the
 * filled-in value rather than stopping for it, which a border in a flex row
 * cannot do either.
 *
 * So the dots are a repeating image and the value is a separate `At`. The
 * grid is anchored on the right, because that is where the client's own
 * leaders line up: on every row of the specimen the last dot sits at the
 * same x, while the first falls wherever the label happens to end.
 *
 * `from` and `to` are the centres of the first and last dot. The box is
 * widened to a whole number of tiles so the left end cannot show a dot
 * sliced in half.
 */
export function DottedRun({
  from,
  to,
  /** Centre line of the dots. On the specimen this is 0.22mm above the label's baseline. */
  y,
  color,
  pitch = 1.493,
  dia = 0.7,
}: {
  from: number
  to: number
  y: number
  color: string
  pitch?: number
  dia?: number
}) {
  const gaps = Math.max(0, Math.round((to - from) / pitch))
  const width = (gaps + 1) * pitch
  const left = to + pitch / 2 - width
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${pitch} ${dia}">` +
    `<circle cx="${pitch / 2}" cy="${dia / 2}" r="${dia / 2}" fill="${color}"/></svg>`
  return (
    <div
      aria-hidden
      style={{
        position: 'absolute',
        left: mm(left),
        top: mm(y - dia / 2),
        width: mm(width),
        height: mm(dia),
        backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
        backgroundSize: `${mm(pitch)} ${mm(dia)}`,
        backgroundRepeat: 'repeat-x',
        backgroundPosition: 'right bottom',
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}
    />
  )
}

/**
 * The Devanagari masthead, drawn from the client's own outlines.
 *
 * Not set as text, because no available font is right. Mangal is what the
 * specimens were set in and Chrome will not form its द्य ligature; Noto Sans
 * Devanagari forms the ligature but puts the three words 11%, 1% and 4% off
 * their true widths. Traced, the line matches the specimen exactly on width,
 * on height and on stem weight — 1114µm, the same figure at the median and
 * both quartiles — because the shapes are a copy rather than an imitation.
 *
 * See scripts/trace-devanagari.ts. Give the ink's left edge and top and the
 * width it should occupy; the height follows the traced aspect.
 */
/**
 * Pen width added to the traced Devanagari outlines, in viewBox units.
 *
 * The trace was calibrated while every counter was still filling solid (see
 * the note inside the component), so its stroke weight was tuned against the
 * wrong total. With the counters open the masthead measures one scan pixel
 * thin: the shirorekha integrates to 928µm against the specimen's 1114µm, at
 * the same peak density, so it is width and not ink. At 1217 units across
 * 112.71mm a unit is 0.0926mm, and 186µm of missing width is 2.0 units.
 *
 * Stroking rather than re-tracing because the client's source scans are no
 * longer on disk. Stroke follows the counter subpaths too, which is right:
 * a heavier pen thickens the strokes and shrinks the holes together.
 *
 * One constant serves all four documents even though a unit is a different
 * number of millimetres in each (185µm on the marks sheet, 139µm on the
 * provisional), and that is not an oversight. A viewBox unit is half a
 * source-scan pixel: the marks band is 607px wide at 5.386px/mm and traces
 * to 1217 units, because the tracer supersamples at SS=2. Every masthead
 * was eroded by ERODE=1 at that same SS, so each lost one source pixel of
 * width — two units — whatever its scan's resolution. The deficit is
 * constant in units, so the correction is too, and the millimetres differ
 * only because the four scans do. Do not "fix" this into a mm value.
 */
const DEVA_STROKE = 2.0

export function DevanagariMasthead({
  doc,
  x,
  y,
  w,
  color,
}: {
  /** Which document's outline: the four are not set at the same weight. */
  doc: MastheadDoc
  x: number
  y: number
  w: number
  color: string
}) {
  const art = MASTHEAD_DEVA[doc]
  const h = (w * art.height) / art.width
  return (
    <svg
      role="img"
      aria-label="जोधपुर राष्ट्रीय विश्वविद्यालय"
      viewBox={`0 0 ${art.width} ${art.height}`}
      style={{ position: 'absolute', left: mm(x), top: mm(y), width: mm(w), height: mm(h) }}
    >
      {/*
       * One path, not one per loop.
       *
       * The tracer emits every contour separately: 16 loops for the marks
       * sheet, of which 5 are outer and 11 are counters — the holes inside
       * ध, श्व, द्या and the rest. evenodd only cancels a hole against the
       * shape enclosing it when both are subpaths of the same `d`, so drawn
       * as 16 sibling <path> elements each hole filled solid and the
       * masthead came out as blobs. Joining them into one `d` is what makes
       * the rule apply. Every emitted loop is a single closed subpath
       * ending in Z, so a bare join is safe.
       */}
      <path
        fill={color}
        fillRule="evenodd"
        stroke={color}
        strokeWidth={DEVA_STROKE}
        strokeLinejoin="round"
        d={art.paths.join('')}
      />
    </svg>
  )
}
