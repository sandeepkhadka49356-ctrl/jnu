'use client'

import QRCode from 'qrcode'
import { useEffect, useState } from 'react'

import { code128 } from '@/lib/documents/barcode'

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
  font?: 'sans' | 'serif' | 'deva' | 'script'
  color?: string
  letterSpacing?: number
  lineHeight?: number
  style?: React.CSSProperties
  children: React.ReactNode
}) {
  const families: Record<string, string> = {
    sans: 'var(--doc-sans)',
    serif: 'var(--doc-serif)',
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
            fontFamily: 'var(--doc-serif)',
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
      color: { dark, light: '#ffffff' },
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

/**
 * The A4 canvas every document sits on.
 *
 * `kind` becomes a data attribute so the print rules in globals.css can pick
 * the right named page without each template repeating them.
 */
export function DocumentSheet({
  kind,
  background = '#ffffff',
  className = '',
  children,
}: {
  kind: 'marks' | 'degree' | 'migration' | 'provisional'
  background?: string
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
        width: mm(A4.width),
        height: mm(A4.height),
        background,
        overflow: 'hidden',
        color: '#111',
      }}
    >
      {children}
    </div>
  )
}
