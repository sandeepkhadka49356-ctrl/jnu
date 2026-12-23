'use client'

import type { MigrationDoc } from '@/lib/documents/types'
import { CAPITAL_J } from './capital-j'
import { At, DevanagariMasthead, DocumentSheet, DottedRun, mm } from './sheet'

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
 * What the registrar typed in, as opposed to what the form has printed on it.
 *
 * Not the form's Times. Measured on "JNU-BCA-160926", which appears in the
 * specimen and in our own render so it can be compared character for
 * character, four independent properties agree on EB Garamond Bold at 14pt
 * and rule out every other face we ship:
 *
 *            cap     set width   J width / N   J drop / cap
 *   client   3.22mm   38.75mm       0.458         0.300
 *   EBG 14   3.21mm   38.56mm       0.542         0.300
 *   Tinos    3.37mm   37.76mm       0.619         0.000
 *   Caladea  3.21mm   35.83mm       0.526         0.350
 *
 * The J is the giveaway, as it was on the masthead: it hooks 0.96mm below
 * the baseline, which no Times clone does. Tinos was 17% too large as well
 * — that is what the client was seeing.
 */
const FILL = { font: 'title', weight: 700, size: 14 } as const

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

/**
 * Where the last dot of every leader lands.
 *
 * The same x on all three rows of the specimen, to within half a pixel, so
 * the leader grid is anchored right and the first dot falls wherever the
 * label ends. `DottedRun` relies on this to keep the three rows in phase.
 */
const DOT_LAST = 193.54

/**
 * The three filled rows, measured off the client's file.
 *
 * `labelY` and `valueY` are box tops, as everywhere else in this codebase;
 * the baselines they produce are 111.40 / 132.16 / 152.90 for the labels and
 * 110.30 / 130.89 / 151.95 for the values. The values therefore float about
 * 1mm above their labels, which is the "above the dotted line" the client
 * asked for, and `dotY` puts the dots 0.22mm above the label baseline, where
 * a typed full stop would sit.
 */
const FIELDS = [
  {
    label: 'Name of the candidate',
    pick: (d: MigrationDoc) => d.candidateName,
    labelY: 106.17,
    dotFrom: 65.18,
    dotY: 111.12,
    valueX: 78.1,
    valueY: 105.88,
  },
  {
    label: "Father's  Name",
    pick: (d: MigrationDoc) => d.fatherName,
    labelY: 126.93,
    dotFrom: 45.76,
    dotY: 131.88,
    valueX: 68.0,
    valueY: 126.47,
  },
  {
    label: 'Enrolment No.',
    pick: (d: MigrationDoc) => d.enrollmentNo,
    labelY: 147.67,
    dotFrom: 44.27,
    dotY: 152.64,
    valueX: 71.54,
    valueY: 147.53,
  },
] as const

function Field({
  field,
  doc,
}: {
  field: (typeof FIELDS)[number]
  doc: MigrationDoc
}) {
  return (
    <>
      <At x={MARGIN.left} y={field.labelY} size={17} font="serif" color={MAROON}>
        {field.label}
      </At>
      <DottedRun from={field.dotFrom} to={DOT_LAST} y={field.dotY} color={MAROON} />
      <At
        x={field.valueX}
        y={field.valueY}
        size={FILL.size}
        weight={FILL.weight}
        font={FILL.font}
        color={VALUE}
      >
        {field.pick(doc)}
      </At>
    </>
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
          backgroundImage: 'url(/images/university/jnu-crest-maroon.png)',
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
          backgroundImage: 'url(/images/university/jnu-crest-maroon.png)',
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
      {/*
       * Three parts to a row, not one: the printed label, a leader that runs
       * the full width underneath, and the typed value floating about 1mm
       * above the dots. The old `DottedField` set all three on one baseline
       * and broke the leader around the value, which is the gap the client
       * spotted — on their sheet the dots pass under the name without a
       * pause, because the form is printed first and typed into afterwards.
       *
       * The value's x is fixed per row rather than derived. On the specimen
       * the three values start at 78.3, 68.2 and 71.2mm, which is no rule at
       * all: it is where the typist set the carriage. Fixed x reproduces
       * that, and a longer name simply runs further right over the dots.
       */}
      {FIELDS.map((f) => (
        <Field key={f.label} field={f} doc={doc} />
      ))}

      <At x={MARGIN.left} y={168.58} size={17} font="serif" color={MAROON}>
        is informed that the University has no objection to his/her
      </At>
      {/* 17.4pt, not 17. The client's last line is set larger than the one
          above it — whole-line width 1.054 against 1.025, with cap height
          and x-height agreeing. Someone nudged it in a word processor. */}
      <At x={10.1} y={189.21} size={17.4} font="serif" color={MAROON}>
        migration in another University/Board.
      </At>

      {/* --------------------------------------------- seal and signature */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: mm(120.5),
          top: mm(189.2),
          width: mm(26),
          height: mm(26),
          backgroundImage: 'url(/images/university/jnu-crest-green.png)',
          backgroundSize: 'contain',
          backgroundRepeat: 'no-repeat',
        }}
      />
      {doc.signatureUrl ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={doc.signatureUrl}
          alt=""
          style={{ position: 'absolute', left: mm(154.2), top: mm(195.2), width: mm(35.05), height: mm(19.62), objectFit: 'contain' }}
        />
      ) : null}
      <At x={145.3} y={212} w={48.8} align="right" size={15} font="serif" color={MAROON}>
        {doc.signatory}
      </At>

      {/* --------------------------------------------------------- date */}
      <DateLine place={doc.place} dated={doc.dated} />
    </DocumentSheet>
  )
}

/**
 * The closing "<place>, Dated ......." line.
 *
 * Three parts, same construction as the fields above with its own numbers:
 * the leader is a 1.336mm pitch against the body's 1.493, and the date is
 * set wider still than the other fills — 30.07mm across where EB Garamond
 * at a matching 3.38mm digit height sets 25.07. The 1.10 squeeze and the
 * quarter-millimetre of tracking reproduce the client's glyph width and
 * overall length together; either alone gets one and misses the other by 9%.
 *
 * Unlike every other line on the sheet this one is laid out by flow, not by
 * absolute millimetres. The label carries `place`, which the registrar sets
 * in Admin -> Examinations, so its width is not a constant: the specimen's
 * "Jodhpur" sets 17.05mm but "Jodhpur, Rajasthan" sets 40.56mm, and against
 * fixed coordinates the longer one runs straight through the leader and the
 * date. A flex row lets the leader and the date move right with the label
 * instead. The numbers below are the specimen's own geometry, re-expressed
 * as offsets from the label's end, and reproduce it exactly for "Jodhpur":
 *
 *   label  x 9.05   y 235.07        (ends at 41.17 for the specimen)
 *   dots   41.46 -> 77.53, centred on y 239.43
 *   date   x 49.72  y 233.33
 *
 * There is 108mm of empty page to the right of the leader at this height —
 * the seal stops at y 215 — so a long place has room to push into.
 */
const DATE = {
  /** Label's own origin, as measured. */
  x: 9.05,
  y: 235.07,
  pt: 15,
  /** Gap from the label's right edge to the leader block's left edge. */
  gap: 0.284,
  /** The leader, as DottedRun would have drawn it from 42.13 to 76.86. */
  dots: { width: 36.072, pitch: 1.336, dia: 0.6, top: 4.06 },
  /** The date, relative to the leader block's own top-left corner. */
  value: { left: 8.264, top: -5.8, pt: 15, squeeze: 1.1, tracking: 0.25 },
} as const

function DateLine({ place, dated }: { place: string; dated: string }) {
  const { pitch, dia } = DATE.dots
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${pitch} ${dia}">` +
    `<circle cx="${pitch / 2}" cy="${dia / 2}" r="${dia / 2}" fill="${MAROON}"/></svg>`
  return (
    <div
      style={{
        position: 'absolute',
        left: mm(DATE.x),
        top: mm(DATE.y),
        display: 'flex',
        alignItems: 'flex-start',
        whiteSpace: 'pre',
        fontFamily: 'var(--doc-serif)',
        fontSize: `${DATE.pt}pt`,
        lineHeight: 1.15,
        color: MAROON,
      }}
    >
      <span>{`${place}, Dated`}</span>
      <div
        aria-hidden={false}
        style={{
          position: 'relative',
          flex: '0 0 auto',
          marginLeft: mm(DATE.gap),
          marginTop: mm(DATE.dots.top),
          width: mm(DATE.dots.width),
          height: mm(dia),
          backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
          backgroundSize: `${mm(pitch)} ${mm(dia)}`,
          backgroundRepeat: 'repeat-x',
          backgroundPosition: 'right bottom',
          WebkitPrintColorAdjust: 'exact',
          printColorAdjust: 'exact',
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: mm(DATE.value.left),
            top: mm(DATE.value.top),
            fontFamily: 'var(--doc-title)',
            fontSize: `${DATE.value.pt}pt`,
            fontWeight: 700,
            letterSpacing: `${DATE.value.tracking}mm`,
            color: VALUE,
            transform: `scaleX(${DATE.value.squeeze})`,
            transformOrigin: '0 0',
          }}
        >
          {dated}
        </div>
      </div>
    </div>
  )
}
