'use client'

import type { ProvisionalDoc } from '@/lib/documents/types'
import { At, DevanagariMasthead, DocumentSheet, DottedField, mm } from './sheet'

/**
 * Provisional certificate, A4 portrait.
 *
 * This one is reconstructed rather than measured straight off, because the
 * specimen photograph is cropped on every side: its content runs to x=0 and
 * to the right-hand edge, which no printed page does. The scale was recovered
 * by matching its content width to the migration certificate's (184.4mm
 * between the same margins), which put its header block within a millimetre
 * of the migration's — the two sheets clearly come from one template family,
 * so that agreement is the evidence the reconstruction is right.
 *
 * What that means in practice: horizontal positions and all type sizes are
 * sound; the vertical origin is inferred. Worth one check against a physical
 * copy before the first production run.
 *
 * Labels are serif italic and the filled values are sans-serif bold, as on
 * the original — an unusual pairing, but it is what the sheet does.
 */

const NAVY = 'rgb(21,52,72)'
const VALUE = 'rgb(29,29,29)'

const MARGIN = { left: 9.6, right: 193.9 } as const
const WIDTH = MARGIN.right - MARGIN.left

export function ProvisionalCertificate({
  doc,
  className,
}: {
  doc: ProvisionalDoc
  className?: string
}) {
  const field = {
    size: 13,
    labelColor: NAVY,
    valueColor: VALUE,
    labelItalic: true,
    valueFont: 'sans' as const,
    lead: 7,
  }
  return (
    <DocumentSheet kind="provisional" className={className}>
      {/* ------------------------------------------------------- header */}
      <At x={127} y={10.9} w={32} align="right" size={11} color={VALUE} font="serif">
        S. No. :
      </At>
      <At x={159} y={10.2} w={23.3} align="right" size={14} weight={700} color={VALUE} font="serif">
        {doc.serialNo}
      </At>

      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: mm(9.6),
          top: mm(27.5),
          width: mm(25.7),
          height: mm(25.7),
          backgroundImage: 'url(/images/brand/jnu-crest-navy.png)',
          backgroundSize: 'contain',
          backgroundRepeat: 'no-repeat',
        }}
      />
      {/*
       * Kept at this document's own box, not at the 39.86 / 15.85 / 168.54
       * measured off the client's file. The rest of this layout still comes
       * from the earlier photograph and does not agree with that file — its
       * rows are 15.9mm apart there against 14.1 here — so moving only the
       * masthead would make the sheet less consistent, not more. The glyphs
       * improve; the geometry waits for the layout to be re-derived whole.
       */}
      <DevanagariMasthead doc="provisional" x={45.5} y={25.22} w={146} color={NAVY} />
      <At x={46.5} y={42.12} w={144} align="center" size={34.83} font="title" color={NAVY}>
        Jodhpur National University
      </At>

      {/* -------------------------------------------------------- title */}
      <At
        x={MARGIN.left}
        y={63.65}
        w={WIDTH}
        align="center"
        size={17.5}
        weight={700}
        font="serif"
        color={NAVY}
        style={{ textDecoration: 'underline', textUnderlineOffset: '1.4mm' }}
      >
        PROVISIONAL CERTIFICATE
      </At>

      {/* ------------------------------------------------------- fields */}
      <DottedField {...field} x={MARGIN.left} y={80.26} w={62} label="Roll No." value={doc.rollNo} />
      <DottedField {...field} x={MARGIN.left} y={96.9} w={WIDTH} label="Certified  that" value={doc.candidateName} />

      {/*
        "Son / Daughter of ……" — the original stacks the two words at the left
        with a single rule running from "of", and the father's name on that
        rule. Reproduced as a stacked label rather than a slash, as printed.
      */}
      <At x={MARGIN.left} y={112.69} size={13} font="serif" color={NAVY} style={{ fontStyle: 'italic', textDecoration: 'underline' }}>
        Son
      </At>
      <At x={MARGIN.left} y={120.21} size={13} font="serif" color={NAVY} style={{ fontStyle: 'italic' }}>
        Daughter
      </At>
      <DottedField {...field} x={31} y={112.69} w={MARGIN.right - 31} label="of" value={doc.fatherName} />
      <DottedField {...field} x={MARGIN.left} y={128.22} w={WIDTH} label="of" value={doc.motherName} />

      <DottedField {...field} x={MARGIN.left} y={143.26} w={WIDTH} label="appeared  at  the" value={doc.programme} />
      <DottedField {...field} x={MARGIN.left} y={159.43} w={WIDTH} label="Examination  in" value={doc.examSession} />

      {/* The division line ends in a fixed word, so the dots stop short. */}
      <DottedField
        {...field}
        x={MARGIN.left}
        y={175.65}
        w={WIDTH - 22}
        label="and was declared passed in :"
        value={doc.division}
      />
      <At x={MARGIN.right - 22} y={175.65} size={13} font="serif" color={NAVY} style={{ fontStyle: 'italic' }}>
        Division.
      </At>

      {/* --------------------------------------------- seal and signature */}
      {/*
       * The green crest is shared with the migration certificate, and it was
       * regenerated as line art: the office's stamp is a ring of separate
       * saw-teeth around white paper, not the filled disc it used to be. Its
       * one flat green is baked into the asset now — rgb(192,222,195) read
       * off this sheet's own stamp, within 2 of the migration's — so the
       * 0.45 opacity that used to stand in for it is gone, and would wash
       * the new artwork out to nothing.
       *
       * Re-measured against the specimen while doing so: the stamp is 29mm
       * across here and sits at 118.8, 177.0, not the 26mm at 112, 175.6
       * this had.
       */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: mm(118.47),
          top: mm(176.65),
          width: mm(29.58),
          height: mm(29.58),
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
          style={{ position: 'absolute', left: mm(150), top: mm(180.6), width: mm(36), height: mm(13), objectFit: 'contain' }}
        />
      ) : null}
      <At x={150} y={193.1} w={43.9} align="right" size={13} font="serif" color={NAVY} style={{ fontStyle: 'italic' }}>
        {doc.signatory}
      </At>

      <DottedField
        {...field}
        x={MARGIN.left}
        y={193.1}
        w={75}
        label={`${doc.place}, Dated`}
        lead={2}
        value={doc.dated}
      />

      {/* --------------------------------------------------------- notes */}
      <div
        style={{
          position: 'absolute',
          left: mm(MARGIN.left),
          top: mm(224.47),
          width: mm(WIDTH),
          height: '0.35mm',
          background: NAVY,
        }}
      />
      <At x={46} y={231.85} size={12} font="serif" color={NAVY}>
        Notes :
      </At>
      <div
        style={{
          position: 'absolute',
          left: mm(60),
          top: mm(231.85),
          width: mm(131),
          fontFamily: 'var(--doc-serif)',
          fontSize: '12pt',
          color: NAVY,
        }}
      >
        {doc.notes.map((note, i) => (
          <div key={i} style={{ position: 'relative', paddingLeft: mm(7), lineHeight: '5.3mm', marginBottom: mm(6.85) }}>
            <span style={{ position: 'absolute', left: 0 }}>{`${i + 1}.`}</span>
            {note}
          </div>
        ))}
      </div>
    </DocumentSheet>
  )
}
