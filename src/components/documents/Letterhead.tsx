'use client'

import { At, DevanagariMasthead, DocumentSheet, mm } from './sheet'

/**
 * University letterhead, A4 portrait.
 *
 * The masthead is lifted unchanged from the statement of marks — same crest
 * at the same 20.8mm, same Devanagari at the same width, same EB Garamond
 * name at the same 26.58pt — because it is the same masthead, and a letter
 * that sits beside a marks sheet in a file should not look like it came
 * from a different office. Those positions were measured off the client's
 * 2017 sheet; see the comments in StatementOfMarks.tsx for how.
 *
 * What is NOT inherited: the tiled watermark and the large centre crest.
 * Those are anti-copy devices for an issued record, and a letterhead gets
 * written on. Adding a faint centre crest is one line if the client wants
 * one.
 *
 * Everything between the rule under the masthead and the rule above the
 * footer is deliberately empty — that is the writing area, 48mm to 262mm,
 * which is 214mm of usable depth.
 */

/** The documents' one violet ink, measured off the client's marks sheet. */
const VIOLET = 'rgb(56,40,128)'
/** Footer text is near-black, as the marks sheet's body is. */
const INK = 'rgb(32,30,31)'

const CREST = '/images/brand/jnu-crest-violet.png'

const MARGIN = { left: 10, right: 200 } as const
const WIDTH = MARGIN.right - MARGIN.left

/**
 * Where the writing area begins and ends. Exported so a future letter
 * template can place its body without re-deriving them.
 */
export const LETTERHEAD_BODY = { top: 48, bottom: 262 } as const

export type LetterheadDoc = {
  /** Campus address, one line per element. */
  campusLines: string[]
  /** Administrative office address, one line per element. Omit to hide. */
  officeLines?: string[]
  email?: string
  /** Left blank in site settings at the time of writing; omitted if empty. */
  phone?: string
  website?: string
}

export const LETTERHEAD_DEFAULTS: LetterheadDoc = {
  campusLines: ['Jhanwar Road, Boranada, Jodhpur, Rajasthan, India'],
  officeLines: ['A-301, Anchal Complex, Residency Road, Jodhpur 342003, Rajasthan, India'],
  email: 'info@jodhpurnationaluniversityjodhpur.org',
  website: 'www.jodhpurnationaluniversityjodhpur.org',
}

export function Letterhead({
  doc = LETTERHEAD_DEFAULTS,
  className,
}: {
  doc?: LetterheadDoc
  className?: string
}) {
  /* Only the lines that have content, so an unset phone leaves no gap. */
  const contact = [
    doc.phone ? `Phone: ${doc.phone}` : '',
    doc.email ?? '',
    doc.website ?? '',
  ].filter(Boolean)

  return (
    <DocumentSheet kind="letterhead" className={className}>
      {/* --------------------------------------------------------- masthead */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: mm(10.58),
          top: mm(13.55),
          width: mm(20.8),
          height: mm(20.8),
          backgroundImage: `url(${CREST})`,
          backgroundSize: 'contain',
          backgroundRepeat: 'no-repeat',
        }}
      />
      <DevanagariMasthead doc="marks" x={45.86} y={13.0} w={112.71} color={VIOLET} />
      <At
        x={10.0}
        y={24.21}
        w={184.6}
        align="center"
        size={26.58}
        weight={400}
        font="title"
        color={VIOLET}
        style={{ WebkitTextStrokeWidth: '0.19mm' }}
      >
        Jodhpur National University
      </At>
      <At
        x={10.0}
        y={33.87}
        w={184.6}
        align="center"
        size={15.15}
        weight={400}
        font="title"
        color={VIOLET}
        style={{ WebkitTextStrokeWidth: '0.1mm' }}
      >
        Jodhpur
      </At>

      {/* A rule closes the masthead and opens the writing area. 0.5mm, which
          is the weight the marks sheet gives its own heavy rules. */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: mm(MARGIN.left),
          top: mm(43.2),
          width: mm(WIDTH),
          height: '0.5mm',
          background: VIOLET,
        }}
      />

      {/* ----------------------------------------------------------- footer */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: mm(MARGIN.left),
          top: mm(LETTERHEAD_BODY.bottom + 4),
          width: mm(WIDTH),
          height: '0.3mm',
          background: VIOLET,
        }}
      />
      <At x={MARGIN.left} y={LETTERHEAD_BODY.bottom + 6.4} w={WIDTH} align="center" size={8.4} color={INK}>
        {doc.campusLines.join('  ·  ')}
      </At>
      {doc.officeLines?.length ? (
        <At x={MARGIN.left} y={LETTERHEAD_BODY.bottom + 10.3} w={WIDTH} align="center" size={8.4} color={INK}>
          {`Administrative Office: ${doc.officeLines.join(', ')}`}
        </At>
      ) : null}
      {contact.length ? (
        <At
          x={MARGIN.left}
          y={LETTERHEAD_BODY.bottom + 14.2}
          w={WIDTH}
          align="center"
          size={8.4}
          color={VIOLET}
        >
          {contact.join('  ·  ')}
        </At>
      ) : null}
    </DocumentSheet>
  )
}
