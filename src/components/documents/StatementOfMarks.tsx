'use client'

import { Fragment } from 'react'

import type { StatementOfMarksDoc } from '@/lib/documents/types'
import { A4, At, DevanagariMasthead, DocumentSheet, QrBlock, TiledWatermark, VerticalBarcode, mm } from './sheet'

/**
 * Statement of Marks, A4 portrait.
 *
 * Positions are measured from the samples the client supplied, which scan at
 * 5.357 px/mm, and are kept here as named millimetre constants so a future
 * adjustment is a number in one table rather than a hunt through JSX.
 *
 * Nothing on this sheet is calculated. Totals, the remark and the grand total
 * arrive from the record already worked out — see lib/documents/types.ts.
 */

/**
 * The university prints these documents in one violet ink, not in black.
 *
 * Measured off the client's 2017 marks sheet, which scans at exactly A4 so
 * pixels map to millimetres: the densest strokes of the Devanagari and
 * English titles sit at rgb(56,40,128) across 2,275 sampled pixels, and the
 * crest's ring is the same ink. An earlier #15216b was read from a poor
 * greyscale photograph and is both too dark and too blue.
 *
 * Only the masthead is violet. The body, the table rules and the headings
 * measure neutral — a blue cast of about zero against the title's +71 — so
 * they stay near-black.
 */
const VIOLET = 'rgb(56,40,128)'
const RULE = '#111'

/** The crest as the documents print it: the same artwork in one violet ink.
 *  Built by scripts/make-violet-crest.ts; the website keeps the colour one. */
const CREST = '/images/university/jnu-crest-violet.png'

/** Column boundaries of the marks table, in millimetres from the left edge. */
const COL = {
  left: 11.1,
  /** Divider that creates the narrow Max/Min label cell, header rows only. */
  label: 103.4,
  theory: 121.8,
  practical: 140.2,
  totalMax: 158.9,
  totalMo: 177.5,
  right: 195.7,
} as const

const ROW = {
  tableTop: 79.1,
  headA: 83.2,
  headB: 86.7,
  headC: 90.2,
  /** First data row baseline block. */
  dataTop: 90.7,
  dataHeight: 6.1,
  totalTop: 134.1,
  remarkTop: 138.1,
  tableBottom: 142.6,
} as const

/**
 * The Paper Name cell of a data row — the one place on this sheet that is
 * laid out by flow rather than by absolute millimetres.
 *
 * Subject names are not a fixed-width field. "ATOMIC STRUCTURE, BONDING,
 * GENERAL ORGANIC CHEMISTRY AND ALIPHATIC HYDROCARBONS" is 133mm of 8.1pt
 * type in a cell 93mm wide, and with `whiteSpace: 'pre'` it simply ran out
 * across THEORY, PRACTICAL and TOTAL and printed on top of the marks. The
 * name has to wrap, and a wrapped name has to push the rows below it down,
 * which an absolute y per row cannot express.
 *
 * The 103.4mm Max/Min divider only exists between headA and headC, so below
 * the header a name's cell runs the full width from the code column to the
 * THEORY rule. `gutter` keeps the wrap clear of that rule.
 *
 * The code is not a fixed-width field either. `nameX` is where the specimen
 * starts the name, and 12.95mm of code column is enough for "BCA-101" but
 * not for "BMLT-101", which printed as "BMLT-101HUMAN ANATOMY - I" with the
 * two running together. So the code and the name are a flex pair: the code
 * box is `nameX - codeX` wide at minimum, which puts a short code's name at
 * exactly the specimen's 27.05mm, and a code too wide for it pushes the
 * name right rather than printing underneath it. `codeGap` is the least
 * space that may ever separate the two.
 */
const PAPER = {
  codeX: 14.1,
  nameX: 27.05,
  size: 8.1,
  /** Matches `At`'s default, so a name shares its code's first baseline. */
  lineHeight: 1.15,
  gutter: 1.8,
  codeGap: 1.0,
} as const

const PT = 0.3527777778
/** Code and name together: the whole cell, from the code to the THEORY rule. */
const PAPER_CELL_WIDTH = COL.theory - PAPER.codeX - PAPER.gutter
/** One line box of paper-name type, in millimetres: 3.286. */
const PAPER_LINE = PAPER.size * PAPER.lineHeight * PT
/**
 * The slack between one row's text and the next, so an unwrapped table keeps
 * the specimen's exact 6.1mm pitch. It is a flex item rather than a margin
 * because it is the part that gives: see PAPER_BOX_HEIGHT.
 */
const PAPER_GAP = ROW.dataHeight - PAPER_LINE

/**
 * The rows get the full height between the first baseline block and the
 * Total rule, and the gaps are allowed to shrink inside it.
 *
 * With the usual six single-line papers the natural height is 33.8mm, well
 * under the box, so the gaps stay at their full 2.81mm and the table is
 * pixel-identical to the fixed-pitch version. Past that the gaps tighten —
 * eight papers, which is the most the register holds, close to a 5.4mm
 * pitch — rather than the last row crossing the Total rule.
 *
 * Capacity is 12 lines of paper name: 41.4mm of box over a 3.286mm line.
 * Beyond that the gaps are already at zero and the rows do overflow the
 * Total rule. Nothing below moves when they do — the rules, the strip and
 * the footnotes are all absolute — and nothing is clipped, so an overflow
 * is visible on the sheet rather than silently losing a paper.
 *
 * Measured against the register rather than guessed: the most papers on
 * any result is 8, the longest name is 105 characters, and the worst real
 * sheet (six papers, two of them chemistry titles that wrap to two and
 * three lines) comes to 9 lines. Programmes that outgrow 12 need either a
 * smaller type size for the whole table or a continuation sheet, and that
 * is the university's decision, not a default to pick here.
 */
const PAPER_BOX_HEIGHT = ROW.totalTop - (ROW.dataTop + 1.4) - 0.6

const centreOf = (a: number, b: number) => (a + b) / 2

function Rule({ x1, x2, y }: { x1: number; x2: number; y: number }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: mm(x1),
        top: mm(y),
        width: mm(x2 - x1),
        height: '0.18mm',
        background: RULE,
      }}
    />
  )
}

function VRule({ x, y1, y2 }: { x: number; y1: number; y2: number }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: mm(x),
        top: mm(y1),
        width: '0.18mm',
        height: mm(y2 - y1),
        background: RULE,
      }}
    />
  )
}

/** A value centred inside one of the numeric columns. */
function Cell({ from, to, y, children, weight, size = 7.6 }: {
  from: number
  to: number
  y: number
  children: React.ReactNode
  weight?: 400 | 700
  /** The specimen sets the numeric cells at 7.6pt and the headings at 7.8. */
  size?: number
}) {
  return (
    <At x={from} y={y} w={to - from} align="center" size={size} weight={weight}>
      {children}
    </At>
  )
}

export function StatementOfMarks({
  doc,
  className,
  qrSvg = null,
}: {
  doc: StatementOfMarksDoc
  className?: string
  /** Pre-rendered QR, when the caller already has one. */
  qrSvg?: string | null
}) {
  const { summary } = doc
  // The running-totals strip pushes the footnotes down the page.
  // Measured on the client's final-semester sheet: the strip's three rules
  // land on 148.92, 158.78 and 168.62mm. It was 13mm tall and 2.8mm high,
  // which is why two lines of 7.5pt label did not fit between its rules.
  const summaryTop = ROW.tableBottom + 6.3
  const summaryHeight = 19.7
  /*
   * The final-semester sheet carries 19.7mm of running-totals strip that
   * the others do not, so its footnotes end 4.9mm below where the QR
   * starts. The footnotes keep their pitch and the footer moves instead.
   *
   * The pitch was briefly tightened to 3.5mm to fit, and that was the
   * wrong trade: measured on the client's first-semester sheet the notes
   * run at 4.15mm with no extra gap between numbered points (within-item
   * gaps average 4.02mm, between-item 4.27, and the 3.34-4.64 spread is
   * scan noise at 0.19mm per pixel). Cramming them was visible; the page
   * has 60mm of unused margin below the footer, so the footer gives.
   */
  const notesTop = summary ? summaryTop + summaryHeight + 2.4 : ROW.tableBottom + 6.45
  /*
   * 21.5mm, so the final sheet keeps the same air between the last
   * footnote and the footer that the client's own sheet has. On theirs the
   * notes end at 190.4mm and the QR starts at 206.9 — a 16.5mm gap, which
   * our first-semester sheet already reproduces at 16.9. The final sheet
   * ends its notes at 211.8, so the footer belongs at 228.3.
   */
  const footerShift = summary ? 21.5 : 0

  return (
    <DocumentSheet kind="marks" className={className}>
      {/*
       * Watermark, matched to the specimen rather than left on the defaults.
       *
       *   tone     its strokes core at rgb(192,192,201); a render at
       *            rgb(177,179,185) lands there once antialiasing lightens it
       *   rowGap   4.46mm, from the autocorrelation of the row profile in a
       *            clear strip — the 5.1mm default left it visibly sparse
       *   size     8.15pt, from the 40.66mm column pitch against 42.15mm
       *
       * Given at full opacity: the tone above is already the printed result,
       * not a colour to be faded by the 0.75 default. The other documents
       * keep the defaults, which were measured from their own specimens.
       */}
      <TiledWatermark
        text="Jodhpur National University"
        color="rgb(177,179,185)"
        opacity={1}
        size={8.37}
        rowGap={4.46}
      />

      {/*
       * Embossed seal. Sits above the watermark and below the data, as on
       * the samples, where the table reads straight through it.
       *
       * Box measured from the disc, not guessed: on the scan the violet ring
       * spans x 64.9→140.8 and y 131.1→207.4mm, a 76.1mm disc centred on
       * 102.8, 169.3. The artwork carries transparent margins and is laid in
       * with background-size: contain, so the box has to be 78.8mm for the
       * disc inside it to come out at 76.1. The earlier 73mm box at 71.5,
       * 131.5 put the disc 4.9mm right, 2.0mm high and 7% small.
       *
       * Opacity is set by mean blue-minus-red over the disc, which ignores
       * the black text and grey watermark crossing it: 16.25 on the scan
       * against 15.00 at opacity 0.33.
       */}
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

      {/* ---------------------------------------------------------- header */}
      {/*
       * Regular, not bold. The specimen's `S.NO. 219035` integrates to 368
       * units of ink; Arimo 400 at this size gives 384 for the same string
       * and Arimo 700 gives 582. 9.8pt is right either way — the string
       * measures 21.54mm in both — so the weight was the whole defect.
       *
       * The number now matches the specimen's form: six digits, as
       * `S.NO. 219035`. It did not used to.
       *
       * This line used to print the 22-character verifiable serial,
       * `JNU-SOM-XXXX-XXXX-XXXX`, because that serial was also the
       * credential -- the public verify endpoint resolved it and nothing
       * else, so a six-digit number simply would not have worked. The
       * client was asked at the time and chose the verifiable one.
       *
       * That choice was revisited: the sheet now carries both numbers, each
       * doing one job. Result.serialNo is the six digits printed here, a
       * human-readable handle for an office counter. Result.verifyToken is
       * still issued, is still 60 random bits, and is still what the QR
       * code encodes, so scanning the sheet verifies it in one step exactly
       * as before. Typing the six digits asks for the roll number and the
       * date of birth as well, because 900,000 values is a reference and
       * not a secret and the response carries the candidate's parents'
       * names. See api/results/verify and lib/marksheet-token.
       *
       * The box can be the specimen's width again as a result. It is still
       * right-aligned and still ends where the specimen's does, so nothing
       * below it moved.
       */}
      <At x={118} y={7.1} w={77} align="right" size={9.8} weight={400}>
        {`S.NO. ${doc.serialNo}`}
      </At>

      <div
        aria-hidden
        style={{
          position: 'absolute',
          /*
           * 20.8mm, not the 12.5mm this was. Measured off the client's marks
           * sheet with a violet-only filter — the earlier figure came from a
           * bounding box the lavender watermark had leaked into, which made
           * the crest look narrower than it is. The circle is square to
           * within a pixel at 20.8 x 20.8mm, starting at (10.58, 13.55).
           */
          left: mm(10.58),
          top: mm(13.55),
          width: mm(20.8),
          height: mm(20.8),
          backgroundImage: `url(${CREST})`,
          backgroundSize: 'contain',
          backgroundRepeat: 'no-repeat',
        }}
      />

      {/*
       * The masthead, calibrated on stroke weight as well as size.
       *
       * An earlier pass matched only the ink bounding box, which does not
       * identify a setting: bold at a smaller size fills the same box as
       * regular at a larger one. It picked bold Devanagari and a regular
       * title, and the specimen is the other way round. Measuring stem width
       * — the median run of ink across a row — separates them. The scan does
       * not need a blur allowance: its table rules measure 186µm, exactly as
       * ours do, so the two images are directly comparable.
       *
       *   specimen   Devanagari 1114µm   title 1114µm   Jodhpur 557µm
       *   before     Devanagari 1485µm   title  743µm   Jodhpur 743µm
       *
       * Devanagari at 33pt regular gives w112.88 against the specimen's
       * 112.71 and a 1114µm stem — bold is 1671µm at any size that fits.
       *
       * The title is EB Garamond, not Tinos — see fonts.ts. Times clones put
       * the capital J on the baseline; the specimen's hooks 1.86mm below it,
       * and the client could see that even when the weight was right.
       *
       * The title needs a weight neither face has as a cut. 400 alone is 9.1%
       * under the specimen's ink; an outline stroke in the fill colour fills
       * the gap, and 0.19mm was read off a four-point sweep (0.14 → -6.2%,
       * 0.17 → -2.6%, 0.20 → +1.1%, 0.23 → +4.6%). Measured by ink coverage
       * over the title's box, not stroke run-length: at 5.39px/mm one pixel
       * is 186µm, so a run-length reading cannot see a sub-pixel error, and
       * an earlier pass calling the stroke "exactly 1114µm" was reading the
       * scan's resolution rather than the setting.
       *
       * Size and y are both consequences of the face. 26.58 puts the ink at
       * 103.9mm against the specimen's 103.8; the baseline moved 0.36mm when
       * the font changed, because EB Garamond's ascent is not Tinos's, so y
       * came back from 24.57 to 24.21. The same correction is applied to the
       * migration and provisional mastheads, which have no uncropped scan to
       * check against and are therefore pinned to the position they already
       * held rather than re-derived.
       *
       * "Jodhpur" is regular, not the bold the bounding-box pass produced.
       */}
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
        style={{
          WebkitTextStrokeWidth: '0.19mm',
          WebkitTextStrokeColor: VIOLET,
          paintOrder: 'stroke fill',
        }}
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
        style={{
          WebkitTextStrokeWidth: '0.1mm',
          WebkitTextStrokeColor: VIOLET,
          paintOrder: 'stroke fill',
        }}
      >
        Jodhpur
      </At>

      <At x={11.15} y={47.5} w={184.6} align="center" size={9.7}>
        Statements Of Marks
      </At>
      <At x={8.7} y={52.8} w={184.6} align="center" size={10.1}>
        {doc.programme}
      </At>
      <At x={10.4} y={57.4} w={184.6} align="center" size={9.9}>
        {doc.examLabel}
      </At>

      {/* ------------------------------------------------- candidate block */}
      {([
        ["Candidate's Name", doc.candidateName, 'Roll No', doc.rollNo],
        ["Father's Name", doc.fatherName, 'Enrollment No', doc.enrollmentNo],
        ["Mother's Name", doc.motherName, 'Attempt', doc.attempt],
      ] as const).map(([leftLabel, leftValue, rightLabel, rightValue], i) => {
        // 5.2mm pitch, not 5.0: the specimen's three rows ink at 65.92,
        // 71.12 and 76.32mm. At 5.0 the error compounded down the block —
        // the third row landed 0.9mm high, which read as a cramped header.
        const y = 65.28 + i * 5.2
        return (
          <div key={leftLabel}>
            <At x={12} y={y} size={7.75}>{leftLabel}</At>
            <At x={42.5} y={y} size={7.75}>{leftValue}</At>
            <At x={134.9} y={y} size={7.75}>{rightLabel}</At>
            <At x={165.85} y={y} size={7.75}>{rightValue}</At>
          </div>
        )
      })}

      {/* ------------------------------------------------------ marks table */}
      <Rule x1={COL.left} x2={COL.right} y={ROW.tableTop} />
      {/*
       * headA starts at the Max/Min divider, not at the table's left edge:
       * the specimen draws no rule under "Paper Name". headB stops at
       * totalMax, because the TOTAL Max/MO cells have no Min row.
       */}
      <Rule x1={COL.label} x2={COL.right} y={ROW.headA} />
      <Rule x1={COL.label} x2={COL.totalMax} y={ROW.headB} />
      <Rule x1={COL.left} x2={COL.right} y={ROW.headC} />
      <Rule x1={COL.left} x2={COL.right} y={ROW.totalTop} />
      <Rule x1={COL.left} x2={COL.right} y={ROW.remarkTop} />
      <Rule x1={COL.left} x2={COL.right} y={ROW.tableBottom} />

      <VRule x={COL.left} y1={ROW.tableTop} y2={ROW.tableBottom} />
      <VRule x={COL.label} y1={ROW.headA} y2={ROW.headC} />
      <VRule x={COL.theory} y1={ROW.tableTop} y2={ROW.remarkTop} />
      <VRule x={COL.practical} y1={ROW.tableTop} y2={ROW.remarkTop} />
      <VRule x={COL.totalMax} y1={ROW.tableTop} y2={ROW.remarkTop} />
      <VRule x={COL.totalMo} y1={ROW.headA} y2={ROW.remarkTop} />
      <VRule x={COL.right} y1={ROW.tableTop} y2={ROW.tableBottom} />

      <At x={COL.left - 0.45} y={ROW.tableTop + 0.89} w={COL.label - COL.left} align="center" size={7.8}>
        Paper Name
      </At>
      <Cell from={COL.theory} to={COL.practical} y={ROW.tableTop + 0.89} size={7.8}>THEORY</Cell>
      <Cell from={COL.practical} to={COL.totalMax} y={ROW.tableTop + 0.89} size={7.8}>PRACTICAL</Cell>
      <Cell from={COL.totalMax} to={COL.right} y={ROW.tableTop + 0.89} size={7.8}>TOTAL</Cell>

      {/*
        * 5.9pt. This band is the smallest type on the sheet and we had it at
        * 7pt for the labels and 8.5 for the values — "100" measured 25px
        * against the specimen's 18. Baselines land on 85.90 and 89.40mm.
        */}
      <At x={COL.label + 0.6} y={83.98} size={5.9}>Max</At>
      <Cell from={COL.theory} to={COL.practical} y={83.98} size={5.9}>{doc.theoryMax}</Cell>
      <Cell from={COL.practical} to={COL.totalMax} y={83.98} size={5.9}>{doc.practicalMax}</Cell>
      <Cell from={COL.totalMax} to={COL.totalMo} y={83.98} size={5.9}>Max</Cell>
      <Cell from={COL.totalMo} to={COL.right} y={83.98} size={5.9}>MO</Cell>

      <At x={COL.label + 0.6} y={87.48} size={5.9}>Min</At>
      <Cell from={COL.theory} to={COL.practical} y={87.48} size={5.9}>{doc.theoryMin}</Cell>
      <Cell from={COL.practical} to={COL.totalMax} y={87.48} size={5.9}>{doc.practicalMin}</Cell>

      {/*
        * Data rows. Each row is a positioned box whose height comes from its
        * paper name, so a name that wraps carries the rows below it down with
        * it; the code and the four numerics are absolute within the row and
        * stay on the name's first line. See PAPER above.
        */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: mm(ROW.dataTop + 1.4),
          width: '100%',
          height: mm(PAPER_BOX_HEIGHT),
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {doc.papers.map((paper, i) => (
          <Fragment key={`${paper.code}-${i}`}>
            {i > 0 ? (
              <div style={{ flex: `0 1 ${mm(PAPER_GAP)}`, minHeight: 0 }} />
            ) : null}
            <div style={{ position: 'relative', flex: '0 0 auto' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  marginLeft: mm(PAPER.codeX),
                  width: mm(PAPER_CELL_WIDTH),
                  fontFamily: 'var(--doc-sans)',
                  fontSize: `${PAPER.size}pt`,
                  lineHeight: PAPER.lineHeight,
                }}
              >
                <div
                  style={{
                    flex: '0 0 auto',
                    boxSizing: 'border-box',
                    minWidth: mm(PAPER.nameX - PAPER.codeX),
                    paddingRight: mm(PAPER.codeGap),
                    whiteSpace: 'pre',
                  }}
                >
                  {paper.code}
                </div>
                <div style={{ flex: '1 1 auto', minWidth: 0, overflowWrap: 'break-word' }}>
                  {paper.name}
                </div>
              </div>
              {/* The numerics are smaller than the names, so they sit 0.17mm lower
                  to share a baseline with them. */}
              <Cell from={COL.theory} to={COL.practical} y={0.17}>
                {paper.theory === null ? 'N/A' : paper.theory}
              </Cell>
              <Cell from={COL.practical} to={COL.totalMax} y={0.17}>
                {paper.practical === null ? 'N/A' : paper.practical}
              </Cell>
              <Cell from={COL.totalMax} to={COL.totalMo} y={0.17}>{paper.totalMax}</Cell>
              <Cell from={COL.totalMo} to={COL.right} y={0.17}>{paper.totalObtained}</Cell>
            </div>
          </Fragment>
        ))}
      </div>

      <At x={11.85} y={ROW.totalTop + 0.96} size={7.7}>Total</At>
      <Cell from={COL.theory} to={COL.practical} y={ROW.totalTop + 0.95}>{doc.totals.theory}</Cell>
      <Cell from={COL.practical} to={COL.totalMax} y={ROW.totalTop + 0.95}>{doc.totals.practical}</Cell>
      <Cell from={COL.totalMax} to={COL.totalMo} y={ROW.totalTop + 0.95}>{doc.totals.max}</Cell>
      <Cell from={COL.totalMo} to={COL.right} y={ROW.totalTop + 0.95}>{doc.totals.obtained}</Cell>

      <At x={11.85} y={ROW.remarkTop + 0.72} size={7.9}>Remark</At>
      <At x={104.1} y={ROW.remarkTop + 0.79} size={7.7}>{doc.remark}</At>

      {/* ------------------------------------- running totals, final sheet */}
      {summary ? <SummaryStrip summary={summary} top={summaryTop} height={summaryHeight} /> : null}

      {/* ------------------------------------------------------- footnotes */}
      <Notes top={notesTop} />

      {/* ---------------------------------------------------------- footer */}
      <QrBlock value={doc.verifyUrl} x={128.1} y={206.8 + footerShift} size={16.5} initialSvg={qrSvg} />
      <VerticalBarcode
        value={doc.verifyUrl ? doc.serialNo : null}
        x={203.9}
        y={114}
        length={61.5}
        thickness={5.2}
      />

      {doc.signatureUrl ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={doc.signatureUrl}
          alt=""
          /*
           * Sized so the strokes themselves land where the specimen's do —
           * x 166.4→191.4mm, y 209.6→221.0mm. The box is larger than that
           * because object-fit: contain letterboxes the image inside it and
           * the PNG carries a 3px margin of its own, so the ink ends up
           * about 2.4mm in from the left edge and 0.6mm down.
           */
          style={{
            position: 'absolute',
            left: mm(163.5),
            top: mm(209 + footerShift),
            width: mm(31.2),
            height: mm(12.55),
            objectFit: 'contain',
          }}
        />
      ) : null}
      <At x={140} y={225.56 + footerShift} w={55.15} align="right" size={9.8}>Controller of Examination</At>

      <At x={11.9} y={225.74 + footerShift} size={7.8}>{`Issued on: ${doc.issuedOn}`}</At>
      <At x={11.8} y={230.5 + footerShift} size={9.8}>{doc.place}</At>
    </DocumentSheet>
  )
}

/** The per-semester strip printed under the table on the final statement. */
function SummaryStrip({
  summary,
  top,
  height,
}: {
  summary: NonNullable<StatementOfMarksDoc['summary']>
  top: number
  height: number
}) {
  /*
   * Nine equal columns, not three widths and a remainder. The client's
   * strip divides at 11.1 + 20.5k across all nine — label, six semesters,
   * GRAND TOTAL, RESULT — so every interior rule was in the wrong place
   * when the label took 26.3 and the semesters 17.5.
   */
  const labelWidth = 20.5
  const grandWidth = 20.5
  const resultWidth = 20.5
  const spanWidth = COL.right - COL.left - labelWidth - grandWidth - resultWidth
  const colWidth = spanWidth / Math.max(summary.columns.length, 1)

  // Left edge of every vertical division, so rules and cells agree.
  const edges = [COL.left, COL.left + labelWidth]
  summary.columns.forEach((_, i) => edges.push(COL.left + labelWidth + (i + 1) * colWidth))
  edges.push(edges[edges.length - 1] + grandWidth, COL.right)

  const mid = top + height / 2
  /** Left inset of every cell in this strip, measured off the client's sheet. */
  const CELL_PAD = 1.0
  return (
    <>
      <Rule x1={COL.left} x2={COL.right} y={top} />
      <Rule x1={COL.left} x2={COL.right} y={mid} />
      <Rule x1={COL.left} x2={COL.right} y={top + height} />
      {edges.map((x) => <VRule key={x} x={x} y1={top} y2={top + height} />)}

      {/* Second line sits tight under its rule on the client's sheet: the
          MARKS cap top is 0.35mm below the mid rule, where YEAR has 1.15mm
          of air above it. Pitch is 3.0mm, not the 3.31mm of 7.5pt at 1.25. */}
      <At x={COL.left + 0.85} y={top + 0.7} size={7.6} lineHeight={1.12}>{'YEAR\nAPPEARED'}</At>
      <At x={COL.left + 0.85} y={mid - 0.1} size={7.6} lineHeight={1.12}>{'MARKS\nOBTAINED'}</At>

      {/*
        * Left-aligned, not centred — unlike the marks table above, whose
        * cells the first-semester reference does centre. On the client's
        * final-semester sheet every cell in this strip starts 0.5-1.4mm
        * after its rule and leaves 7-12.7mm of air on the right, which is
        * a left margin and not a centring. Measured on I SEM, II SEM,
        * III SEM, GRAND TOTAL, RESULT and their values.
        */}
      {summary.columns.map((col, i) => (
        <div key={col.label}>
          <At x={edges[i + 1] + CELL_PAD} y={top + 0.6} size={7.6}>{col.label}</At>
          <At x={edges[i + 1] + CELL_PAD} y={mid + 1.05} size={7.6}>{`${col.obtained}/${col.max}`}</At>
        </div>
      ))}

      {/*
       * `edges` ends [..., semestersEnd, semestersEnd + grandWidth,
       * COL.right], so GRAND TOTAL is the last-but-two to last-but-one gap
       * and RESULT is the final one. Indexing both one place further right
       * put GRAND TOTAL in the RESULT column, left the real GRAND TOTAL cell
       * empty, and collapsed RESULT to zero width between COL.right and
       * itself — where the text still painted, just outside its own box.
       */}
      <At x={edges[edges.length - 3] + CELL_PAD} y={top + 0.6} size={7.6}>GRAND TOTAL</At>
      <At x={edges[edges.length - 3] + CELL_PAD} y={mid + 1.05} size={7.6}>
        {`${summary.grandTotal.obtained}/${summary.grandTotal.max}`}
      </At>
      <At x={edges[edges.length - 2] + CELL_PAD} y={top + 0.6} size={7.6}>RESULT</At>
      <At x={edges[edges.length - 2] + CELL_PAD} y={mid + 1.05} size={7.6}>{summary.result}</At>
    </>
  )
}

/**
 * The seven footnotes. Fixed text, identical on every sample from 2016 to
 * 2022, so they live here rather than in the database — they are part of the
 * form, not part of the record.
 */
const NOTES = [
  'Marks written with in against a paper denote failure in that paper, marks with underline denote failure in that part of paper.',
  'Application for scrutiny of marks and /or re-evaluation of answer books as permissible under the rules should be made to the Registrar on the prescribed form along with requisite fee within 15 days from the date of issue of the marks sheet.',
  'Answer books are not subjected to any inspection or production before any external or internal agency except at the instance\nof the chancellor',
  'If any error in the result or the marks sheet is detected after declaration of the result or the issue of the marks sheet , the university reserves the right to correct the same.',
  'All court cases are subject to the jurisdiction of the University Headquarters only i.e.  Jodhpur',
  'For detailed instructions candidates are advised to see Rules, Regulations and Ordinance of the University.',
  'AB Absent | Max Maximum Marks | Min Minimum Marks | MO Marks Obtained | TH Theory | PR Practical | N/A Not Applicable',
]

/**
 * The footnote block.
 *
 * One flowing column with a hanging indent, not seven absolutely positioned
 * notes. The first attempt guessed how many lines each note would take from
 * its character count and advanced by that much; note 3 wrapped to two lines
 * while the guess said one, and note 4 printed on top of it. Letting the text
 * wrap and fixing the line height instead makes the block the same depth as
 * the specimen (ten lines, 4.147mm apart) without anyone having to predict
 * where a line breaks.
 *
 * Three details come straight off the scan. Notes 1-4 indent to 4.75mm and
 * notes 5 onwards to 5.45mm — the specimen is not consistent and neither is
 * this. And note 3 breaks after "instance",
 * which the natural wrap does not do at this width, so the string carries a
 * newline and the text renders with pre-wrap; that also preserves the double
 * space in note 5's "i.e.  Jodhpur", which the specimen shows.
 */
function Notes({ top, pitch = 4.15 }: { top: number; pitch?: number }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: mm(10.9),
        top: mm(top),
        width: mm(161),
        fontFamily: 'var(--doc-sans)',
        /* 7.75pt, not 8: at 8 the glossary note 7 spills one word onto a
           second line and the block runs eleven lines deep instead of the
           specimen's ten. */
        fontSize: '7.75pt',
        color: '#111',
      }}
    >
      {NOTES.map((note, i) => (
        <div
          key={i}
          style={{
            position: 'relative',
            paddingLeft: mm(i < 4 ? 4.75 : 5.45),
            lineHeight: mm(pitch),
          }}
        >
          <span style={{ position: 'absolute', left: 0, width: mm(3.3), textAlign: 'right' }}>
            {i + 1}.
          </span>
          <span style={{ whiteSpace: 'pre-wrap' }}>{note}</span>
        </div>
      ))}
    </div>
  )
}

export { A4 }
