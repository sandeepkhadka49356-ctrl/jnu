'use client'

import type { ProvisionalDoc } from '@/lib/documents/types'
import { At, DevanagariMasthead, DocumentSheet, DottedRun, mm } from './sheet'

/**
 * Provisional certificate, A4 portrait.
 *
 * Re-derived from the client's specimen at 7.119 px/mm. The earlier pass
 * reconstructed this sheet at 6.248 px/mm — 1312px taken as a full 210mm
 * page — and the vertical layout inherited the resulting 14% error, which is
 * why the rows used to sit 15.8mm apart against the client's 13.8.
 *
 * The scan is not a page. It is cropped flush to the content on all four
 * sides: the leftmost ink is column 0, the rightmost is column 1311, the
 * S. No. line is clipped by the top edge and note 2's last line by the
 * bottom. No printed sheet looks like that. Two independent measurements
 * pin the true scale:
 *
 *   - The green stamp is one physical rubber stamp, printed on this sheet
 *     and on the migration certificate, where the scale IS known from real
 *     page margins. It is 25.41mm there, and 7.119 px/mm is what makes it
 *     25.4mm here.
 *   - 1312px at 7.119 spans 184.3mm, exactly the migration's content width.
 *
 * So x_mm = 9.6 + px/7.119 and y_mm = 19.04 + py/7.119.
 *
 * The horizontal origin is solid. The vertical one is not: with the top of
 * the scan cut off there is nothing to anchor against, and 19.04 carries
 * about +-2mm. Every position here is right relative to the others; the
 * block as a whole may need one uniform nudge once somebody measures a
 * physical copy from the paper's top edge down to the top of the crest.
 *
 * The sheet mixes three faces: the printed form is Times bold italic, the
 * masthead Times regular, and what the registrar typed in is Arial bold.
 */

/**
 * The form's one navy.
 *
 * rgb(21,52,72) was an earlier reading that ran dark. Eight thick-stroke
 * samples across six elements of the client's file — the Devanagari
 * shirorekha, the English masthead, the title, the crest ring, the rule
 * above the notes, and the labels — all land between rgb(29,63,83) and
 * rgb(32,64,86). Thin lettering in the same scan reads 36-38; that gradient
 * with stroke width is JPEG blur, and the thick end is the real ink.
 */
const NAVY = 'rgb(30,63,85)'
const VALUE = 'rgb(29,29,29)'

/** The printed form: Times bold italic, 14.55pt off the long labels. */
const LABEL_PT = 14.55
/** What the registrar typed in: Arial bold, 12.8pt. */
const VALUE_PT = 12.8

/**
 * Leader dots: 0.76mm across at a 1.286mm pitch.
 *
 * A CSS dotted border cannot reach that ratio — Chrome ties its pitch to the
 * border width — so these are `DottedRun`s. 0.76 rather than the measured
 * 0.745 because Chrome snaps the tile to whole pixels: of the diameters
 * tried, it is the only one whose ink holds steady across sub-pixel offsets.
 */
const DOT = { pitch: 1.286, dia: 0.76 } as const

const MARGIN = { left: 9.6, right: 193.9 } as const
const WIDTH = MARGIN.right - MARGIN.left

/**
 * The eight filled rows.
 *
 * `labelY` and `valueY` are box tops, as everywhere in this codebase. The
 * baselines they produce are the client's: labels at 85.77 / 100.09 / 113.86
 * / 127.70 / 141.54 / 155.30 / 169.20 / 196.17. `dotY` is the dots' centre
 * line, one radius above the label baseline — these are typed full stops
 * resting on it — and each value floats 1.1 to 2.0mm above that, so the
 * leader runs on underneath it unbroken.
 *
 * `valueX` is fixed per row and deliberately not derived. Five rows share a
 * tab stop near 72.4mm and three do not, while the gap from the label runs
 * anywhere from 10 to 54mm, so there is no rule to find: it is where the
 * typist set the carriage. A longer value simply runs further right over
 * the dots.
 *
 * `dotTo` is 193.37 on the five full-width rows — the same x to within a
 * tenth of a pixel on all five, so that grid is anchored right. The roll,
 * division and date rows stop early and keep their own phase.
 */
const ROWS = [
  {
    key: 'roll',
    label: () => 'Roll No.',
    pick: (d: ProvisionalDoc) => d.rollNo,
    labelX: 10.8, labelY: 81.27,
    dotFrom: 30.17, dotTo: 61.0, dotY: 85.37,
    valueX: 36.75, valueY: 79.8,
  },
  {
    key: 'candidate',
    label: () => 'Certified  that',
    pick: (d: ProvisionalDoc) => d.candidateName,
    labelX: 10.8, labelY: 95.59,
    dotFrom: 41.68, dotTo: 193.37, dotY: 99.69,
    valueX: 72.52, valueY: 94.32,
  },
  {
    key: 'father',
    label: () => 'of',
    pick: (d: ProvisionalDoc) => d.fatherName,
    labelX: 33.3, labelY: 109.36,
    dotFrom: 39.11, dotTo: 193.37, dotY: 113.46,
    valueX: 72.27, valueY: 108.19,
  },
  {
    key: 'mother',
    label: () => 'of',
    pick: (d: ProvisionalDoc) => d.motherName,
    labelX: 10.8, labelY: 123.2,
    /* This row's leader runs on its own 1.299mm grid and starts with the
       full stop after "of". Measured, not a stray: the fit is regular to
       within 0.15px across the whole run. */
    dotFrom: 15.44, dotTo: 193.37, dotY: 127.3, pitch: 1.299,
    valueX: 72.07, valueY: 121.83,
  },
  {
    key: 'programme',
    label: () => 'appeared  at  the',
    pick: (d: ProvisionalDoc) => d.programme,
    labelX: 10.75, labelY: 137.04,
    dotFrom: 46.83, dotTo: 193.37, dotY: 141.14,
    /* Rides 0.6mm higher above its dots than any other row. Measured, kept. */
    valueX: 72.38, valueY: 135.0,
  },
  {
    key: 'session',
    label: () => 'Examination  in',
    pick: (d: ProvisionalDoc) => d.examSession,
    labelX: 10.8, labelY: 150.8,
    dotFrom: 46.81, dotTo: 193.37, dotY: 154.9,
    valueX: 72.52, valueY: 149.24,
  },
  {
    key: 'division',
    label: () => 'and was declared passed in :',
    pick: (d: ProvisionalDoc) => d.division,
    labelX: 10.75, labelY: 164.7,
    /* Stops 0.72mm short of the "D" of the fixed word "Division." */
    dotFrom: 71.61, dotTo: 174.37, dotY: 168.8,
    valueX: 91.96, valueY: 163.53,
  },
  {
    key: 'date',
    label: (d: ProvisionalDoc) => `${d.place}, Dated`,
    pick: (d: ProvisionalDoc) => d.dated,
    labelX: 10.7, labelY: 191.67,
    dotFrom: 45.06, dotTo: 82.33, dotY: 195.77,
    valueX: 53.89, valueY: 190.59,
  },
] as const

function Row({ row, doc }: { row: (typeof ROWS)[number]; doc: ProvisionalDoc }) {
  return (
    <>
      <At
        x={row.labelX}
        y={row.labelY}
        size={LABEL_PT}
        weight={700}
        font="serif"
        color={NAVY}
        style={{ fontStyle: 'italic' }}
      >
        {row.label(doc)}
      </At>
      <DottedRun
        from={row.dotFrom}
        to={row.dotTo}
        y={row.dotY}
        color={NAVY}
        pitch={'pitch' in row ? row.pitch : DOT.pitch}
        dia={DOT.dia}
      />
      <At x={row.valueX} y={row.valueY} size={VALUE_PT} weight={700} font="sans" color={VALUE}>
        {row.pick(doc)}
      </At>
    </>
  )
}

/**
 * The closing "<place>, Dated ......." row.
 *
 * The one row whose label is not a fixed string: it carries `place`, which
 * the registrar sets in Admin -> Examinations, so its width is not a
 * constant. The specimen's "Jodhpur, Dated" sets 32.80mm in this face, but
 * the live setting is "Jodhpur, Rajasthan", which sets 57.05mm -- against
 * the row's fixed coordinates the label ran 22.69mm into its own leader and
 * printed the date on top of itself. The migration certificate had the
 * same fault; see its DateLine.
 *
 * So this row alone is laid out by flow, the leader and the date hanging
 * off the end of the label instead of sitting at measured millimetres. The
 * numbers are the row's own geometry re-expressed as offsets, and render
 * identically for the specimen's "Jodhpur":
 *
 *   label  x 10.70  y 191.67       (ends at 43.50 for the specimen)
 *   dots   44.393 -> 82.973, centred on y 195.77
 *   date   x 53.89  y 190.59
 */
const DATE_ROW = {
  /** Gap from the label's right edge to the leader block's left edge. */
  gap: 0.893,
  /** The leader, as DottedRun would have drawn it from 45.06 to 82.33. */
  dots: { width: 38.58, top: 3.72 },
  /** The date, relative to the leader block's own top-left corner. */
  value: { left: 9.497, top: -4.8 },
} as const

function DateRow({ row, doc }: { row: (typeof ROWS)[number]; doc: ProvisionalDoc }) {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${DOT.pitch} ${DOT.dia}">` +
    `<circle cx="${DOT.pitch / 2}" cy="${DOT.dia / 2}" r="${DOT.dia / 2}" fill="${NAVY}"/></svg>`
  return (
    <div
      style={{
        position: 'absolute',
        left: mm(row.labelX),
        top: mm(row.labelY),
        display: 'flex',
        alignItems: 'flex-start',
        whiteSpace: 'pre',
        lineHeight: 1.15,
      }}
    >
      <span
        style={{
          fontFamily: 'var(--doc-serif)',
          fontSize: `${LABEL_PT}pt`,
          fontWeight: 700,
          fontStyle: 'italic',
          color: NAVY,
        }}
      >
        {row.label(doc)}
      </span>
      <div
        style={{
          position: 'relative',
          flex: '0 0 auto',
          marginLeft: mm(DATE_ROW.gap),
          marginTop: mm(DATE_ROW.dots.top),
          width: mm(DATE_ROW.dots.width),
          height: mm(DOT.dia),
          backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
          backgroundSize: `${mm(DOT.pitch)} ${mm(DOT.dia)}`,
          backgroundRepeat: 'repeat-x',
          backgroundPosition: 'right bottom',
          WebkitPrintColorAdjust: 'exact',
          printColorAdjust: 'exact',
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: mm(DATE_ROW.value.left),
            top: mm(DATE_ROW.value.top),
            fontFamily: 'var(--doc-sans)',
            fontSize: `${VALUE_PT}pt`,
            fontWeight: 700,
            color: VALUE,
          }}
        >
          {row.pick(doc)}
        </div>
      </div>
    </div>
  )
}

export function ProvisionalCertificate({
  doc,
  className,
}: {
  doc: ProvisionalDoc
  className?: string
}) {
  return (
    <DocumentSheet kind="provisional" className={className}>
      {/* ------------------------------------------------------- header */}
      {/* Both halves are Arial here, unlike the migration certificate, where
          the label is sans and the digits a wide bold serif. Label regular
          in the form's navy, digits bold in the fill-in black. */}
      <At x={145.73} y={12.63} w={20} size={12.25} color={NAVY} font="sans">
        S. No. :
      </At>
      <At x={165.26} y={11.63} w={19} size={14.5} weight={700} color={VALUE} font="sans">
        {doc.serialNo}
      </At>

      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: mm(10.7),
          top: mm(31.6),
          width: mm(23.4),
          height: mm(23.4),
          backgroundImage: 'url(/images/university/jnu-crest-navy.png)',
          backgroundSize: 'contain',
          backgroundRepeat: 'no-repeat',
        }}
      />
      {/* Placed from the client's scan at 7.119 px/mm. The 39.86 / 15.85 /
          168.54 that an earlier comment here rejected were the right pixels
          read at the wrong 6.248, as was its "rows 15.9mm apart". */}
      <DevanagariMasthead doc="provisional" x={44.6} y={32.9} w={148.1} color={NAVY} />
      {/*
       * Times regular, and the J sits flat on the baseline.
       *
       * This line was EB Garamond, and that is what dragged a tail below the
       * J: EB Garamond drops it 0.28 of cap height. The client's J descends
       * 0.016 of cap, which is to say not at all. That is the opposite of
       * the migration certificate, whose J hooks 1.4mm down and had to be
       * drawn as an outline — do not bring `CapitalJ` here.
       *
       * Tinos Regular matches on every scale-free ratio: width/cap 17.49
       * against 16.95, J/N width 0.522 against 0.516, N/cap 1.031 against
       * 1.049, ink 1.49 against 1.54. Bold carries nearly twice the ink.
       * The line is centred under the Devanagari at 98.3% of its width, not
       * set to match it as the migration's is.
       */}
      <At
        x={46.07}
        y={45.45}
        w={144}
        align="center"
        size={36.8}
        font="serif"
        color={NAVY}
        style={{ letterSpacing: '-0.08mm', whiteSpace: 'nowrap' }}
      >
        Jodhpur National University
      </At>

      {/* -------------------------------------------------------- title */}
      {/* Sits 1.9mm right of the content centre on the client's sheet, and
          its underline is 0.3mm thick, not the 0.56 a default rule gives. */}
      <At
        x={11.54}
        y={65.53}
        w={WIDTH}
        align="center"
        size={18}
        weight={700}
        font="serif"
        color={NAVY}
        style={{
          textDecoration: 'underline',
          textDecorationThickness: '0.3mm',
          textUnderlineOffset: '0.6mm',
        }}
      >
        PROVISIONAL CERTIFICATE
      </At>

      {/* ------------------------------------------------------- fields */}
      {ROWS.map((row) =>
        row.key === 'date' ? (
          <DateRow key={row.key} row={row} doc={doc} />
        ) : (
          <Row key={row.key} row={row} doc={doc} />
        ),
      )}

      {/*
       * "Son / Daughter of ..." — the two words stack at the left margin and
       * the father's name runs on the leader from "of", which shares Son's
       * baseline. The line under "Son" is a separate 19.8mm rule, not an
       * underline: it is three times the width of the word itself and stops
       * 3.8mm short of the "of".
       */}
      <At x={10.8} y={109.36} size={LABEL_PT} weight={700} font="serif" color={NAVY} style={{ fontStyle: 'italic' }}>
        Son
      </At>
      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: mm(9.74),
          top: mm(114.42),
          width: mm(19.8),
          height: mm(0.4),
          background: NAVY,
        }}
      />
      <At x={9.6} y={114.7} size={LABEL_PT} weight={700} font="serif" color={NAVY} style={{ fontStyle: 'italic' }}>
        Daughter
      </At>

      {/* Right-aligned to the margin, where the division leader stops. */}
      <At
        x={163.9}
        y={164.7}
        w={30}
        align="right"
        size={LABEL_PT}
        weight={700}
        font="serif"
        color={NAVY}
        style={{ fontStyle: 'italic' }}
      >
        Division.
      </At>

      {/* --------------------------------------------- seal and signature */}
      {/* 25.4mm across — the same physical stamp as the migration's, which
          is how this sheet's scale was pinned. */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: mm(113.71),
          top: mm(174.47),
          width: mm(26),
          height: mm(26),
          backgroundImage: 'url(/images/university/jnu-crest-green.png)',
          backgroundSize: 'contain',
          backgroundRepeat: 'no-repeat',
        }}
      />
      {doc.signatureUrl ? (
        /* The box carries the asset's own 2.23 aspect ratio, so `contain`
           has nothing to letterbox. It was 36x13, which shrank a signature
           the extractor had already cut short. */
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={doc.signatureUrl}
          alt=""
          style={{ position: 'absolute', left: mm(152.46), top: mm(179.46), width: mm(33.15), height: mm(14.89), objectFit: 'contain' }}
        />
      ) : null}
      {/* Bold italic like the other labels, centred under the signature and
          sharing the "Dated" baseline. */}
      <At
        x={149.1}
        y={191.67}
        w={40}
        align="center"
        size={LABEL_PT}
        weight={700}
        font="serif"
        color={NAVY}
        style={{ fontStyle: 'italic' }}
      >
        {doc.signatory}
      </At>

      {/* --------------------------------------------------------- notes */}
      <div
        style={{
          position: 'absolute',
          left: mm(10.93),
          top: mm(206.7),
          width: mm(182.75),
          height: '0.55mm',
          background: NAVY,
        }}
      />
      <At x={53.65} y={213.15} size={13} font="serif" color={NAVY}>
        Notes :
      </At>
      {/* 13pt, not 12: every word measures 1.087x ours. The measure is set so
          the client's own line breaks fall where theirs do — note 1 after
          "issued to", note 2 after "preparation of" and "afterwards, the". */}
      <div
        style={{
          position: 'absolute',
          left: mm(68.03),
          top: mm(213.38),
          width: mm(125.7),
          fontFamily: 'var(--doc-serif)',
          fontSize: '13pt',
          color: NAVY,
        }}
      >
        {doc.notes.map((note, i) => (
          <div key={i} style={{ position: 'relative', paddingLeft: mm(6.4), lineHeight: '5.13mm', marginBottom: mm(4.98) }}>
            <span style={{ position: 'absolute', left: 0 }}>{`${i + 1}.`}</span>
            {note}
          </div>
        ))}
      </div>
    </DocumentSheet>
  )
}
