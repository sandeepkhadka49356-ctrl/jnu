'use client'

import type { MigrationDoc } from '@/lib/documents/types'
import { CAPITAL_J } from './capital-j'
import { At, DevanagariMasthead, DocumentSheet, DottedField, mm } from './sheet'

/**
 * Migration certificate, A4 portrait.
 *
 * Measured from the client's specimen at 6.219 px/mm (1306px across a 210mm
 * page). That scan keeps its side margins — content runs 9.6mm to 193.9mm —
 * so unlike the provisional it needed no reconstruction.
 *
 * The whole sheet is printed in one brick-maroon, except the filled values,
 * which are near-black. That contrast is deliberate on the original: the form
 * is coloured, what the registrar typed into it is not.
 */

/**
 * The form's one red, re-measured off the client's file.
 *
 * rgb(140,44,32) came from an earlier reading that included antialiased
 * edge pixels and so ran dark and brown. Taking only stroke interiors —
 * pixels whose four neighbours are also ink — the masthead, the Devanagari,
 * the title and the crest ring all land within 2 of each other, on
 * rgb(161,44,40) / rgb(161,45,40) / rgb(160,45,40) / rgb(159,45,40), over
 * 11,000 core pixels for each of the first two. One ink, not four.
 */
const MAROON = 'rgb(160,45,40)'
const VALUE = 'rgb(32,30,31)'

/**
 * The masthead line's own geometry, measured off the client's file.
 *
 * The J is drawn and the rest is set, so both need the same baseline and
 * cap height to sit on. Keeping them here means the two cannot drift apart.
 */
const MASTHEAD = {
  /** Baseline of 'Jodhpur National University', from the top of the page. */
  baseline: 54.69,
  /** Cap height of that line. */
  cap: 10.42,
  /** Left edge of the J's ink. */
  inkLeft: 41.04,
} as const

const MARGIN = { left: 9.6, right: 193.9 } as const
const WIDTH = MARGIN.right - MARGIN.left

/**
 * The masthead's capital J, drawn rather than set.
 *
 * Everything else on this line is Tinos Bold condensed and matches the
 * client's file; only the J is wrong, because its tail hooks 1.4mm below
 * the baseline and no Times-like face has that. See
 * scripts/trace-capital-j.ts for the search that established it and for how
 * this outline was taken off the client's own glyph.
 *
 * Scaled by cap height and hung off MASTHEAD.baseline, so it tracks the
 * text if that ever moves. Not condensed: the outline was traced from the
 * client's already-condensed J, so the proportion is baked into the path.
 */
function CapitalJ() {
  const unit = MASTHEAD.cap / (CAPITAL_J.baseline - CAPITAL_J.capTop)
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${CAPITAL_J.width} ${CAPITAL_J.height}`}
      style={{
        position: 'absolute',
        left: mm(MASTHEAD.inkLeft - unit),
        top: mm(MASTHEAD.baseline - CAPITAL_J.baseline * unit),
        width: mm(CAPITAL_J.width * unit),
        height: mm(CAPITAL_J.height * unit),
      }}
    >
      <path fill={MAROON} d={CAPITAL_J.path} />
    </svg>
  )
}

export function MigrationCertificate({
  doc,
  className,
}: {
  doc: MigrationDoc
  className?: string
}) {
  return (
    <DocumentSheet kind="migration" className={className}>
      {/* The crest again, very pale, behind the body — the original's only
          anti-copy device on this sheet. */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: mm(68),
          top: mm(96),
          width: mm(74),
          height: mm(74),
          opacity: 0.17,
          backgroundImage: 'url(/images/brand/jnu-crest-maroon.png)',
          backgroundSize: 'contain',
          backgroundRepeat: 'no-repeat',
        }}
      />

      {/* ------------------------------------------------------- header */}
      {/*
       * Two faces, two colours, on one line — as the client's file has it.
       * The label is sans and maroon (part of the printed form); the number
       * is a wide bold serif in near-black (what the registrar filled in).
       * Both halves were undersized: the digits measured 14.5mm against the
       * client's 22.8mm, and the gap between colon and first digit was
       * 8.9mm against 4.4mm, which disguised how small they were.
       */}
      <At x={130} y={17.85} w={28.5} align="right" size={12.3} color={MAROON} font="sans">
        S. No. :
      </At>
      <At
        x={162}
        y={16.3}
        w={23.5}
        align="right"
        size={18.6}
        weight={700}
        color={VALUE}
        font="numeral"
        style={{ transform: 'scaleX(1.09)', transformOrigin: '100% 0' }}
      >
        {doc.serialNo}
      </At>

      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: mm(9.33),
          top: mm(29.76),
          width: mm(26.31),
          height: mm(26.31),
          backgroundImage: 'url(/images/brand/jnu-crest-maroon.png)',
          backgroundSize: 'contain',
          backgroundRepeat: 'no-repeat',
        }}
      />
      <DevanagariMasthead doc="migration" x={41} y={27.66} w={153.08} color={MAROON} />
      {/*
       * Times Bold squeezed to 76%, not Garamond.
       *
       * This line was switched to EB Garamond by analogy with the statement
       * of marks and never checked against this document. It fails on every
       * measure: ink coverage 0.234 against the client's 0.281, x-height
       * over cap 0.662 against 0.705, and a J dropping 0.28 of cap where
       * the client's drops 0.115. Tinos Bold gives 0.273 and 0.718.
       *
       * The giveaway is the proportion. The client sets this line exactly
       * as wide as the Devanagari above it — both span 152.92mm — on a
       * 10.77mm cap, so width over cap is 14.2. No normal serif is that
       * narrow: Tinos Bold and EB Garamond Bold both sit near 18.6. It is
       * a face condensed to about 76%, which is a thing a word processor
       * does and a font does not, so it is scaleX here.
       *
       * No width, and the transform is anchored left. Unscaled, the line
       * is 195.6mm — wider than the column — so centring it inside a box
       * pushes the overflow off the page and the sheet clips it. Anchored
       * left at the ink's own x and squeezed, it lands on 152.75mm.
       *
       * The J still sits nearly flat. The client's drops 1.2mm, and of 19
       * bold serifs measured none combines a Times-like letterform with
       * that descent, so matching it would mean drawing the glyph. Noted,
       * not done.
       */}
      <CapitalJ />
      <At
        x={47.01}
        y={40.4}
        size={45.44}
        weight={700}
        font="serif"
        color={MAROON}
        style={{ transform: 'scaleX(0.781)', transformOrigin: '0 0' }}
      >
        odhpur National University
      </At>

      {/* -------------------------------------------------------- title */}
      <At
        x={MARGIN.left}
        y={81.83}
        w={WIDTH}
        align="center"
        size={20}
        weight={700}
        font="serif"
        color={MAROON}
        style={{
          textDecoration: 'underline',
          textDecorationThickness: '0.4mm',
          textUnderlineOffset: '0.35mm',
        }}
      >
        MIGRATION CERTIFICATE
      </At>

      {/* ------------------------------------------------------- fields */}
      <DottedField
        x={MARGIN.left} y={105.4} w={WIDTH}
        label="Name of the candidate" lead={9} value={doc.candidateName}
        size={16.5} labelColor={MAROON} valueColor={VALUE}
      />
      <DottedField
        x={MARGIN.left} y={126.0} w={WIDTH}
        label="Father's  Name" lead={9} value={doc.fatherName}
        size={16.5} labelColor={MAROON} valueColor={VALUE}
      />
      <DottedField
        x={MARGIN.left} y={146.9} w={WIDTH}
        label="Enrolment No." lead={9} value={doc.enrollmentNo}
        size={16.5} labelColor={MAROON} valueColor={VALUE}
      />

      <At x={MARGIN.left} y={168.5} size={16.5} font="serif" color={MAROON}>
        is informed that the University has no objection to his/her
      </At>
      <At x={10.1} y={189.3} size={16.5} font="serif" color={MAROON}>
        migration in another University/Board.
      </At>

      {/* --------------------------------------------- seal and signature */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: mm(116),
          top: mm(190),
          width: mm(26),
          height: mm(26),
          opacity: 0.45,
          backgroundImage: 'url(/images/brand/jnu-crest-green.png)',
          backgroundSize: 'contain',
          backgroundRepeat: 'no-repeat',
        }}
      />
      {doc.signatureUrl ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={doc.signatureUrl}
          alt=""
          style={{ position: 'absolute', left: mm(154.7), top: mm(199.5), width: mm(33), height: mm(12), objectFit: 'contain' }}
        />
      ) : null}
      <At x={145} y={211.3} w={48.8} align="right" size={15} font="serif" color={MAROON}>
        {doc.signatory}
      </At>

      {/* --------------------------------------------------------- date */}
      <DottedField
        x={9.2} y={234.4} w={78}
        label={`${doc.place}, Dated`} lead={2} value={doc.dated}
        size={15} labelColor={MAROON} valueColor={VALUE}
      />
    </DocumentSheet>
  )
}
