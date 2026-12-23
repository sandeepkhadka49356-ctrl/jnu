'use client'

import { At, DevanagariMasthead, DocumentSheet, TiledWatermark, mm } from './sheet'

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
 * The watermarks come across too, at the marks sheet's own values: the
 * tiled name at 8.37pt on a 4.46mm pitch in rgb(177,179,185), and the
 * 78.8mm crest at 0.36 opacity centred on the page. They are anti-copy
 * devices rather than decoration, so a letter on this paper carries the
 * same protection an issued record does.
 *
 * There is no footer. One was tried — a rule and three lines of contact
 * details — and the client removed it: they want the paper to carry the
 * masthead and nothing else, as the marks sheet's own blank area does.
 * It is in the history if it is ever wanted back.
 *
 * Everything below the rule is deliberately empty: the writing area runs
 * 48mm to 272mm, 224mm deep, over the watermark, as the marks sheet's own
 * table is.
 */

/** The documents' one violet ink, measured off the client's marks sheet. */
const VIOLET = 'rgb(56,40,128)'

const CREST = '/images/brand/jnu-crest-violet.png'

const MARGIN = { left: 10, right: 200 } as const
const WIDTH = MARGIN.right - MARGIN.left

/**
 * Where the writing area begins and ends. Exported so a future letter
 * template can place its body without re-deriving them.
 */
export const LETTERHEAD_BODY = { top: 48, bottom: 272 } as const

export function Letterhead({ className }: { className?: string }) {
  return (
    <DocumentSheet kind="letterhead" className={className}>
      {/* ------------------------------------------------------- watermarks */}
      {/* Identical to the statement of marks, including the order: the tile
          first, the crest over it, both behind everything else. */}
      <TiledWatermark
        text="Jodhpur National University"
        color="rgb(177,179,185)"
        opacity={1}
        size={8.37}
        rowGap={4.46}
      />
      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: mm(63.7),
          top: mm(130.6),
          width: mm(78.8),
          height: mm(78.8),
          opacity: 0.36,
          backgroundImage: `url(${CREST})`,
          backgroundSize: 'contain',
          backgroundRepeat: 'no-repeat',
        }}
      />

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
    </DocumentSheet>
  )
}
