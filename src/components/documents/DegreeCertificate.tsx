'use client'

import type { DegreeDoc } from '@/lib/documents/types'
import { At, DocumentSheet, mm } from './sheet'

/**
 * Degree / Diploma certificate, A4 portrait.
 *
 * Positions and colours are measured from the client's specimen at
 * 5.400 px/mm — see scripts/measure-specimen.ts. Unlike the statement of
 * marks, this sheet IS centred on the page's own axis (105mm), and it is the
 * only one of the four that prints colour: a sky-blue header band and an
 * amber footer band, both full-bleed on the original.
 *
 * The body is set in a chancery italic, as the specimen is. Two fields are
 * written into ruled gaps rather than onto a line of their own — the
 * candidate's name and the division — because that is how the original
 * reads, and a registrar comparing a new print against an old one is
 * checking exactly that kind of detail.
 */

/** Measured off the specimen rather than guessed from the design. */
const BLUE = 'rgb(90,190,224)'
const AMBER = 'rgb(248,169,38)'
const INK = 'rgb(32,30,31)'
/** The honorific is printed in violet on the specimen; the name beside it is not. */
const VIOLET = 'rgb(64,53,113)'

const BAND = { blueTo: 37.6, amberFrom: 273.3 } as const

/**
 * The establishment and recognition sentence in the header band.
 *
 * Hard-coded, at the client's instruction: the wording is identical on every
 * certificate the university issues, so it is part of the form rather than
 * part of a record. It is a recognition claim on a legal document — if the
 * university's status ever changes, this constant is the single place to
 * change it, and nothing else needs touching.
 */
const ESTABLISHMENT_LINES = [
  'The University has been established by the Jodhpur National University, Jodhpur Act, 2009',
  'of Govt. of Rajasthan and is recognised as per Sec.2(f) of the U.G.C. Act,1956',
]

/** A value written into a ruled gap, with the rule drawn under it. */
function Ruled({
  x,
  y,
  w,
  ruleY,
  children,
  size,
  font = 'script',
}: {
  x: number
  y: number
  w: number
  /** Measured off the specimen, not derived from the font size. */
  ruleY: number
  children: React.ReactNode
  size: number
  font?: 'script' | 'serif'
}) {
  return (
    <>
      <At x={x} y={y} w={w} align="center" size={size} font={font} color={INK}>
        {children}
      </At>
      <div
        style={{
          position: 'absolute',
          left: mm(x),
          top: mm(ruleY),
          width: mm(w),
          height: '0.3mm',
          background: INK,
        }}
      />
    </>
  )
}

export function DegreeCertificate({
  doc,
  className,
}: {
  doc: DegreeDoc
  className?: string
}) {
  return (
    <DocumentSheet kind="degree" className={className}>
      {/* ------------------------------------------------- colour bands */}
      <div style={{ position: 'absolute', inset: 0, height: mm(BAND.blueTo), background: BLUE }} />
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: mm(BAND.amberFrom),
          bottom: 0,
          background: AMBER,
        }}
      />

      {/* ---------------------------------------------- header, in band */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: mm(8),
          top: mm(2.4),
          width: mm(22),
          height: mm(22),
          backgroundImage: 'url(/images/brand/jnu-crest.png)',
          backgroundSize: 'contain',
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'center',
        }}
      />
      <At x={30} y={2.6} w={172} align="center" size={25} weight={700} font="deva" color="#fff">
        जोधपुर राष्ट्रीय विश्वविद्यालय
      </At>
      <At x={30} y={13.4} w={172} align="center" size={23} weight={700} font="sans" color="#fff">
        Jodhpur National University
      </At>
      {ESTABLISHMENT_LINES.map((line, i) => (
        <At key={i} x={3} y={27.3 + i * 5.2} w={204} align="center" size={9.5} weight={700} color="#1b1b1b">
          {line}
        </At>
      ))}

      {/* ------------------------------------------- numbers under band */}
      <At x={9.6} y={39.3} size={9} color={INK}>
        {doc.rollAndYear}
      </At>
      <At x={120} y={39.3} w={79.4} align="right" size={9} color={INK}>
        {`Enrollment No. : ${doc.enrollmentNo}`}
      </At>

      {/* ------------------------------------------------------ the body */}
      <At x={13} y={43.6} w={184} align="center" size={17} font="script" color={INK}>
        We, the Chancellor, the Vice- Chancellor
      </At>
      <At x={13} y={63.1} w={184} align="center" size={17} font="script" color={INK}>
        and
      </At>
      <At x={13} y={73.8} w={184} align="center" size={17} font="script" color={INK}>
        the Members of Academic Council
      </At>
      <At x={13} y={91.1} w={184} align="center" size={17} font="script" color={INK}>
        do hereby certify that
      </At>

      <At x={30.7} y={104.6} size={17} font="script" color={VIOLET}>
        Mr.  /  Ms.
      </At>
      <Ruled x={59.1} y={104.6} w={120.7} ruleY={112.4} size={17}>
        {doc.candidateName}
      </Ruled>

      <At x={13} y={121.1} w={184} align="center" size={17} font="script" color={INK}>
        has undergone the prescribed programme of study at
      </At>

      {/* "… and was placed in [FIRST] Division." — one line, gap in the middle. */}
      <At x={14.3} y={136.4} size={17} font="script" color={INK}>
        JODHPUR NATIONAL UNIVERSITY and was placed in
      </At>
      <Ruled x={149.4} y={136.4} w={24.5} ruleY={143.4} size={17} font="serif">
        {doc.division}
      </Ruled>
      <At x={176} y={136.4} size={17} font="script" color={INK}>
        Division.
      </At>

      <At x={13} y={149.8} w={184} align="center" size={17} font="script" color={INK}>
        He / She has been found eligible for the Award of The Degree of
      </At>

      <At x={13} y={164.3} w={184} align="center" size={26} font="serif" color={INK} style={{ fontStyle: 'italic' }}>
        {doc.awardName}
      </At>
      {doc.awardAbbr ? (
        <At x={13} y={177.4} w={184} align="center" size={26} font="serif" color={INK} style={{ fontStyle: 'italic' }}>
          {doc.awardAbbr}
        </At>
      ) : null}

      <At x={13} y={190.1} w={184} align="center" size={17} font="script" color={INK}>
        and conferred the same at the Examination held on
      </At>
      <At x={13} y={202.6} w={184} align="center" size={22} font="serif" color={INK} style={{ fontStyle: 'italic' }}>
        {doc.examHeldOn}
      </At>

      {/* ----------------------------------------- seal and signatories */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: mm(88),
          top: mm(226),
          width: mm(34),
          height: mm(34),
          opacity: 0.5,
          backgroundImage: 'url(/images/brand/jnu-crest.png)',
          backgroundSize: 'contain',
          backgroundRepeat: 'no-repeat',
        }}
      />

      {doc.chancellorSignatureUrl ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={doc.chancellorSignatureUrl}
          alt=""
          style={{ position: 'absolute', left: mm(14), top: mm(244), width: mm(40), height: mm(11), objectFit: 'contain' }}
        />
      ) : null}
      {doc.viceChancellorSignatureUrl ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={doc.viceChancellorSignatureUrl}
          alt=""
          style={{ position: 'absolute', left: mm(152), top: mm(244), width: mm(42), height: mm(11), objectFit: 'contain' }}
        />
      ) : null}

      <At x={13.1} y={255.4} size={12} weight={700} color={INK}>
        Chancellor/Chairperson
      </At>
      <At x={120} y={255.4} w={73.9} align="right" size={12} weight={700} color={INK}>
        Vice-Chancellor/President
      </At>
      <At x={12.6} y={268.2} size={8.5} weight={700} color={INK}>
        {`Date of Issue :  ${doc.dateOfIssue}`}
      </At>
    </DocumentSheet>
  )
}
