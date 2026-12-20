'use client'

import type { MigrationDoc } from '@/lib/documents/types'
import { At, DocumentSheet, DottedField, mm } from './sheet'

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

const MAROON = 'rgb(140,44,32)'
const VALUE = 'rgb(32,30,31)'

const MARGIN = { left: 9.6, right: 193.9 } as const
const WIDTH = MARGIN.right - MARGIN.left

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
          backgroundImage: 'url(/images/brand/jnu-crest.png)',
          backgroundSize: 'contain',
          backgroundRepeat: 'no-repeat',
        }}
      />

      {/* ------------------------------------------------------- header */}
      <At x={130} y={17.3} w={32} align="right" size={11} color={VALUE} font="serif">
        S. No. :
      </At>
      <At x={162} y={16.6} w={23.2} align="right" size={14} weight={700} color={VALUE} font="serif">
        {doc.serialNo}
      </At>

      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: mm(9.5),
          top: mm(30.4),
          width: mm(25.7),
          height: mm(25.7),
          backgroundImage: 'url(/images/brand/jnu-crest.png)',
          backgroundSize: 'contain',
          backgroundRepeat: 'no-repeat',
        }}
      />
      <At x={41} y={26.3} w={153.4} align="center" size={41} weight={700} font="deva" color={MAROON}>
        जोधपुर राष्ट्रीय विश्वविद्यालय
      </At>
      <At x={41} y={43.6} w={153.4} align="center" size={35.5} weight={700} font="serif" color={MAROON}>
        Jodhpur National University
      </At>

      {/* -------------------------------------------------------- title */}
      <At
        x={MARGIN.left}
        y={83.1}
        w={WIDTH}
        align="center"
        size={20}
        weight={700}
        font="serif"
        color={MAROON}
        style={{ textDecoration: 'underline', textUnderlineOffset: '1.4mm' }}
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
          backgroundImage: 'url(/images/brand/jnu-crest.png)',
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
