'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import type { DegreeDoc } from '@/lib/documents/types'
import { At, DevanagariMasthead, DocumentSheet, mm } from './sheet'

/**
 * Degree / Diploma certificate, A4 portrait.
 *
 * Measured from the client's specimen at 5.400 px/mm. Unlike the provisional,
 * this scan IS a full A4 page — its ink reaches all four edges only because
 * the header and footer colour bands are full-bleed by design, and 1134px
 * over 210mm is 5.400 exactly, with the aspect at 0.709 against A4's 0.707.
 * It is the coarsest of the four specimens, though: one pixel is 0.185mm, so
 * sizes here are good to about a fifth of a millimetre rather than a twentieth.
 *
 * This sheet is the odd one out in three ways.
 *
 * It prints in colour, and the footer is not a band but a curved swoosh —
 * the amber edge runs 273.4mm at the left margin, dips to 282.6 at x=62 and
 * rises to 273.1 at the right. A rectangle, which is what this used to draw,
 * is the one shape it is not.
 *
 * It uses two script faces at once. The flowing sentences are a copperplate
 * (Edwardian Script ITC on the original, Great Vibes here — see fonts.ts);
 * the all-caps runs, including the award name, are a chancery, which URW
 * Z003 matches well. Setting the sentences in the chancery, as this did, put
 * a face with a 1.5x too-large x-height and half the slant on the body of
 * the certificate.
 *
 * And its crest is the colour artwork rather than a single-ink tint, in a
 * brighter palette than our source file — so it gets its own variant rather
 * than sharing `jnu-crest.png`, which the site's favicons also use.
 */

/** Measured off the specimen rather than guessed from the design. */
const BLUE = 'rgb(91,191,225)'
const AMBER = 'rgb(248,171,41)'
const INK = 'rgb(32,30,31)'
/**
 * The body script is ordinary black, not the lighter grey an earlier pass
 * read off the 137dpi scan. On the client's clean rendition its darkest
 * interiors reach rgb(32,32,32), the same as the bold sans in the roll
 * number and the rule under the name; rgb(46,43,42) was JPEG blur on a
 * hairline face, nothing more.
 */
const SCRIPT_INK = INK
/** The honorific is printed in violet on the specimen; the name beside it is not. */
const VIOLET = 'rgb(62,46,120)'

const BAND = { blueTo: 37.7 } as const

/**
 * The amber swoosh's top edge, sampled every 40px across the page.
 *
 * Straight chords between these points stay within 0.03mm of the measured
 * curve, which is well inside a pixel here.
 */
const SWOOSH: [number, number][] = [
  [0, 273.4], [7.41, 275.53], [14.81, 277.41], [22.22, 278.95], [29.63, 280.17],
  [37.04, 281.15], [44.44, 281.88], [51.85, 282.4], [59.26, 282.63], [66.67, 282.6],
  [74.07, 282.42], [81.48, 282.15], [88.89, 281.81], [96.3, 281.4], [103.7, 280.9],
  [111.11, 280.35], [118.52, 279.71], [125.93, 279.07], [133.33, 278.37],
  [140.74, 277.62], [148.15, 276.91], [155.56, 276.2], [162.96, 275.52],
  [170.37, 274.84], [177.78, 274.29], [185.19, 273.79], [192.59, 273.44],
  [200, 273.24], [207.41, 273.12], [210, 273.1],
]
const SWOOSH_CLIP = `polygon(${SWOOSH.map(([x, y]) => `${x}mm ${y}mm`).join(',')},210mm 297mm,0mm 297mm)`

/** The copperplate body hand. 23.7pt fits the client's long lines. */
const SCRIPT_PT = 23.7
/**
 * ...except this one line, which the client sets about 3% larger. Measured
 * on its full extent: theirs runs 45.37 to 161.85mm, 116.5mm, where 23.7pt
 * gives 113.0. Word by word the reference wanders either side of a single
 * size, which is what a word processor's justification does; one size that
 * matches the whole line is the honest reading of it.
 */
const CONFER_PT = 24.4
/**
 * The two display lines naming the award: its full name, then its
 * abbreviation under it. Both are measured off the client's specimen,
 * which names "BACHELOR OF COMPUTER APPLICATIONS" over "(BCA)".
 *
 * Not every programme carries an abbreviation. Where the registrar leaves
 * it blank the award is named on one line -- "B.TECH ELECTRICAL
 * ENGINEERING" already says it -- and dropping the second line on its own
 * left a 12.59mm hole between the award and the line that follows it, the
 * sheet visibly lopsided. The single line is centred on the pair instead,
 * so the white space above and below the award stays even either way.
 */
const AWARD = { nameY: 163.84, abbrY: 176.43 } as const
const soloAwardY = (AWARD.nameY + AWARD.abbrY) / 2
/**
 * The all-caps runs, which are Monotype Corsiva and not the Z003 that
 * stands in for it. See the DocCapsPick face in globals.css. Corsiva is
 * horizontally stretched on this sheet — about 106% on the university
 * line, 120% on the display lines — which is a thing a word processor
 * does and a font does not.
 */
const CAPS_FONT = "'DocCapsPick', var(--doc-script)"
/** Updock's baseline inside `At` at lineHeight 1.15. */
const SCRIPT_BASE = 0.8411 * ((SCRIPT_PT * 25.4) / 72)
/**
 * Great Vibes sits 1.74mm higher in its line than the original's copperplate
 * does, so a shared baseline is not a shared position. The figure is the
 * vertical shift that maximises row-profile correlation against the client's
 * file, which five lines agree on (1.67 to 1.85mm at correlations of 0.98+).
 * It is a property of the substitution, not of the layout.
 */
const SCRIPT_FIT = 0.28
/** Box top for a copperplate line, from the baseline the specimen puts it on. */
const script = (baseline: number) => baseline - SCRIPT_BASE + SCRIPT_FIT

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

/**
 * A value written into a ruled gap.
 *
 * The value floats ABOVE the rule rather than sitting on it — 1.6mm over it
 * for the name, 2.3mm for the division — and it is not centred on the rule
 * either: the name is set left at a fixed x, the division sits about 1.2mm
 * left of its gap's centre. Both are the registrar's own chancery hand, not
 * the printed copperplate around them.
 */
function Ruled({
  ruleX,
  ruleW,
  ruleY,
  ruleH = 0.34,
  textX,
  textW,
  y,
  align = 'left',
  size,
  face,
  children,
}: {
  ruleX: number
  ruleW: number
  /** Top of the rule, in mm. */
  ruleY: number
  ruleH?: number
  textX: number
  textW?: number
  /** Box top of the value, in mm — not its baseline. */
  y: number
  align?: 'left' | 'center'
  size: number
  /** 'mtc' picks Monotype Corsiva where the machine has it, as the caps do. */
  face?: 'mtc'
  children: React.ReactNode
}) {
  return (
    <>
      <At
        x={textX}
        y={y}
        w={textW}
        align={align}
        size={size}
        font="script"
        color={INK}
        style={face === 'mtc' ? { fontFamily: CAPS_FONT } : undefined}
      >
        {children}
      </At>
      <div
        style={{
          position: 'absolute',
          left: mm(ruleX),
          top: mm(ruleY),
          width: mm(ruleW),
          height: mm(ruleH),
          background: INK,
        }}
      />
    </>
  )
}

/** Shrink a value rather than let it run past its rule. */
const fit = (text: string, full: number, maxChars: number) =>
  text.length > maxChars ? Math.max(full * (maxChars / text.length), full * 0.55) : full

/** Below this the award would be smaller than the body of the certificate. */
const MIN_AWARD_FIT = 0.6

/**
 * The enrollment line, top right.
 *
 * `right` is where the specimen ends the number — the same margin the award
 * lines and the colour bands use. `left` only bounds how far the pair may
 * travel leftwards; no real number reaches it.
 *
 * `gap` is a CSS gap between two boxes, not the white you see: side bearings
 * add to it. 0.96 here renders 1.48mm of white between the colon and the
 * following glyph, which is what the two fixed boxes left with the
 * specimen's own "JNU-BCA-160926". Measured, and worth re-measuring rather
 * than "correcting" to 1.48 — with that value the label lands a pixel left
 * of where the specimen has it.
 */
const ENROLMENT = {
  left: 120,
  right: 199.44,
  y: 38.61,
  gap: 0.96,
  labelDrop: 0.72,
} as const

const useFitEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

/**
 * A display line that shrinks to its box rather than running off the sheet.
 *
 * The specimen's award is "BACHELOR OF COMPUTER APPLICATIONS" and 24pt was
 * measured against it. "BACHELOR OF MEDICAL LABORATORY TECHNOLOGY" is a
 * quarter longer and, with `whiteSpace: 'pre'` and a 20% horizontal stretch
 * on top, ran off both edges of the page — the leading B and the closing
 * OGY were simply not on the paper.
 *
 * Measured in the browser rather than estimated from the character count,
 * as `fit` above does, because the width genuinely cannot be computed here.
 * DocCapsPick is `local('Monotype Corsiva')` and falls back to Z003, so the
 * same string is a different width on the registrar's Windows machine than
 * on the Linux box, and a table of glyph widths baked in at build time
 * would be wrong on one of them. Every one of these documents reaches paper
 * through `window.print()` from the admin screen, so there is always a real
 * browser with the real font to ask.
 *
 * Server-side `k` is 1, which is the specimen's own size: a name that fits
 * renders identically with no second pass, and one that does not is
 * corrected before the first paint in the browser.
 */
function FitLine({
  x, y, w, size, stretch, children,
}: {
  x: number
  y: number
  w: number
  size: number
  /** The horizontal stretch a word processor applied to the specimen. */
  stretch: number
  children: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLSpanElement>(null)
  const [k, setK] = useState(1)

  useFitEffect(() => {
    let live = true
    const measure = () => {
      if (!live || !box.current || !text.current) return
      const available = box.current.getBoundingClientRect().width
      // getBoundingClientRect is fractional and already includes the span's
      // own scaleX, so this is the real inked width; dividing by k gives
      // what it would be at the specimen's size. offsetWidth would round to
      // whole pixels, and the specimen's own award line is 183.7mm in a
      // 184mm box — close enough that a pixel of rounding decides it.
      const natural = text.current.getBoundingClientRect().width / k
      if (!available || !natural) return
      const want = natural > available ? Math.max(available / natural, MIN_AWARD_FIT) : 1
      if (Math.abs(want - k) > 0.002) setK(want)
    }
    measure()
    // The caps face is font-display: block, so the first layout can happen
    // against fallback metrics; re-measure once the real one has loaded.
    void document.fonts?.ready.then(measure)
    return () => {
      live = false
    }
  }, [children, k, stretch])

  return (
    <div
      ref={box}
      style={{
        position: 'absolute',
        left: mm(x),
        top: mm(y),
        width: mm(w),
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
      }}
    >
      <span
        ref={text}
        style={{
          whiteSpace: 'pre',
          fontFamily: CAPS_FONT,
          fontStyle: 'italic',
          fontSize: `${size * k}pt`,
          lineHeight: 1.15,
          color: INK,
          transform: `scaleX(${stretch})`,
          transformOrigin: '50% 0',
        }}
      >
        {children}
      </span>
    </div>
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
          inset: 0,
          background: AMBER,
          clipPath: SWOOSH_CLIP,
          WebkitPrintColorAdjust: 'exact',
          printColorAdjust: 'exact',
        }}
      />

      {/* ---------------------------------------------- header, in band */}
      {/* The crest is an ellipse here, 32.3 by 25.6mm — the artwork is
          stretched on the original, so `100% 100%` rather than `contain`. */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: mm(11.7),
          top: mm(0.93),
          width: mm(32.3),
          height: mm(25.6),
          backgroundImage: 'url(/images/university/jnu-crest-degree.png)',
          backgroundSize: '100% 100%',
          backgroundRepeat: 'no-repeat',
        }}
      />
      <DevanagariMasthead doc="degree" x={50.95} y={1.27} w={159.3} color="#fff" />
      {/*
       * EB Garamond Bold, stretched, not Arial Bold.
       *
       * Of eight faces probed, only the Garamonds carry both this line's deep
       * J (0.30 of cap, where Arimo and Tinos drop 0.02) and its low x-height
       * (0.605 of cap against Arimo's 0.755). Per-glyph widths then run 1.10
       * to 1.17 times EB Garamond's, uniformly, which is a stretch rather
       * than letter-spacing. The hairline stroke in the band colour erodes
       * the bold back toward the specimen's lighter stems.
       */}
      <At
        x={30.65}
        y={13.6}
        w={190}
        align="center"
        size={28.5}
        weight={700}
        font="title"
        color="#fff"
        style={{
          transform: 'scaleX(1.146)',
          transformOrigin: '50% 0',
          WebkitTextStroke: `0.07mm ${BLUE}`,
        }}
      >
        Jodhpur National University
      </At>
      {/* White, not near-black, and set about 1.12x wide with tracking —
          both lines agree on that ratio to within 0.2%. */}
      {ESTABLISHMENT_LINES.map((line, i) => (
        <At
          key={i}
          x={i === 0 ? 3.75 : 2.54}
          y={27.36 + i * 5.17}
          w={204}
          align="center"
          size={11}
          weight={700}
          color="#fff"
          letterSpacing={0.179}
          style={{ transform: 'scaleX(1.12)', transformOrigin: '50% 0' }}
        >
          {line}
        </At>
      ))}

      {/* ------------------------------------------- numbers under band */}
      {/* Both bold, and the label is set in a different face from the digits
          — a sans label against Cambria-like figures, as on the migration. */}
      <At x={9.7} y={38.45} size={11.5} font="numeral" weight={700} color={INK}>
        {doc.rollAndYear}
      </At>
      {/*
        Label and number as one right-anchored pair.

        They were two fixed boxes: the label ending at 170.4mm and the number
        right-aligned in 170–199.44. That holds only while the number is
        narrower than 29.44mm. "JNU/2021/LLB/01023" is 34.8mm, and a box of
        `whiteSpace: pre` text that overruns does not keep its right edge —
        it starts at the box's left and runs out of the other side. The
        result read "Enrollment No. :JNU/2021/LLB/01023", colon against
        digits with no gap, the number ending 5.4mm past the margin the rest
        of the sheet respects.

        Anchored on the right instead, which is where the specimen puts the
        number, the gap between the two is fixed and a longer number pushes
        the label leftwards into empty space rather than through it. Twenty
        characters still leaves 100mm before the roll number on the left.
      */}
      <div
        style={{
          position: 'absolute',
          left: mm(ENROLMENT.left),
          top: mm(ENROLMENT.y),
          width: mm(ENROLMENT.right - ENROLMENT.left),
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'flex-start',
          gap: mm(ENROLMENT.gap),
          whiteSpace: 'pre',
          lineHeight: 1.15,
          color: INK,
        }}
      >
        {/* The label sits 0.72mm lower than the number, as it did when the
            two were separate boxes — they are different sizes and faces and
            this is what put them on a shared baseline. */}
        <span
          style={{
            marginTop: mm(ENROLMENT.labelDrop),
            fontFamily: 'var(--doc-sans)',
            fontSize: '9pt',
            fontWeight: 700,
          }}
        >
          Enrollment No. :
        </span>
        <span style={{ fontFamily: 'var(--doc-numeral)', fontSize: '11pt', fontWeight: 700 }}>
          {doc.enrollmentNo}
        </span>
      </div>

      {/* ------------------------------------------------------ the body */}
      <At x={12.07} y={script(51.04)} w={184} align="center" size={SCRIPT_PT} font="round" color={SCRIPT_INK}>
        We, the Chancellor, the Vice- Chancellor
      </At>
      <At x={12.07} y={script(66.1)} w={184} align="center" size={SCRIPT_PT} font="round" color={SCRIPT_INK}>
        and
      </At>
      <At x={12.07} y={script(81.06)} w={184} align="center" size={SCRIPT_PT} font="round" color={SCRIPT_INK}>
        the Members of Academic Council
      </At>
      <At x={12.07} y={script(96.13)} w={184} align="center" size={SCRIPT_PT} font="round" color={SCRIPT_INK}>
        do hereby certify that
      </At>

      <At x={27.8} y={script(110.98)} size={SCRIPT_PT} font="round" color={VIOLET}>
        Mr. / Ms.
      </At>
      <Ruled
        ruleX={59.1} ruleW={120.7} ruleY={112.22} ruleH={0.55}
        textX={77.6} y={110.98 - 0.8928 * ((20.3 * 25.4) / 72)} align="left"
        size={fit(doc.candidateName, 20.3, 33)}
      >
        {doc.candidateName}
      </Ruled>

      <At x={12.07} y={script(126.31)} w={184} align="center" size={SCRIPT_PT} font="round" color={SCRIPT_INK}>
        has undergone the prescribed programme of study at
      </At>

      {/* One printed line with a ruled gap in it. The university's name is
          the chancery, the words around it the copperplate, and all three
          pieces share a baseline. */}
      <At
        x={14.3}
        y={137.31}
        size={16.75}
        font="script"
        color={SCRIPT_INK}
        style={{ fontFamily: CAPS_FONT, transform: 'scaleX(1.056)', transformOrigin: '0 0' }}
      >
        JODHPUR NATIONAL UNIVERSITY
      </At>
      <At x={109.6} y={script(142.17)} size={SCRIPT_PT} font="round" color={SCRIPT_INK}>
        and was placed in
      </At>
      <Ruled
        ruleX={149.4} ruleW={24.6} ruleY={143.08} ruleH={0.32}
        textX={147.43} textW={24.5} y={141.33 - 0.8928 * ((17 * 25.4) / 72)} align="center"
        size={fit(doc.division, 17, 7)} face="mtc"
      >
        {doc.division}
      </Ruled>
      <At x={174.5} y={script(142.17)} size={SCRIPT_PT} font="round" color={SCRIPT_INK}>
        Division.
      </At>

      <At x={12.07} y={script(156.31)} w={184} align="center" size={SCRIPT_PT} font="round" color={SCRIPT_INK}>
        He / She has been found eligible for the Award of The Degree of
      </At>

      {/* The three display lines are all at one size — the specimen does not
          set the date smaller, as this used to — and all stretched to 120%. */}
      <FitLine
        x={12.34}
        y={doc.awardAbbr ? AWARD.nameY : soloAwardY}
        w={184}
        size={24}
        stretch={1.204}
      >
        {doc.awardName}
      </FitLine>
      {doc.awardAbbr ? (
        <FitLine x={8.85} y={AWARD.abbrY} w={184} size={24} stretch={1.244}>
          {doc.awardAbbr}
        </FitLine>
      ) : null}

      <At
        x={11.05}
        y={195.43 - 0.8411 * ((CONFER_PT * 25.4) / 72) + 0.28}
        w={184}
        align="center"
        size={CONFER_PT}
        font="round"
        color={SCRIPT_INK}
      >
        and conferred the same at the Examination held on
      </At>
      <At
        x={7.16} y={201.62} w={184} align="center" size={24} font="script" color={INK}
        style={{ fontFamily: CAPS_FONT, transform: 'scaleX(1.204)', transformOrigin: '50% 0' }}
      >
        {doc.examHeldOn}
      </At>

      {/* ----------------------------------------- seal and signatories */}
      {/* Far larger and far fainter than it was: 57mm across at 0.14, where
          this had 34mm at 0.5. */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: mm(72.33),
          top: mm(219.42),
          width: mm(57.66),
          height: mm(59.44),
          opacity: 0.23,
          backgroundImage: 'url(/images/university/jnu-crest-degree.png)',
          backgroundSize: '100% 100%',
          backgroundRepeat: 'no-repeat',
        }}
      />

      {doc.chancellorSignatureUrl ? (
        /* Both boxes carry their asset's own aspect ratio, so `contain` has
           nothing to letterbox. The Chancellor's was being shrunk to 0.86 by
           a box 5mm too narrow; the Vice-Chancellor's asset was cropped by
           its extraction window and then blown up 1.46x to fill one. */
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={doc.chancellorSignatureUrl}
          alt=""
          style={{ position: 'absolute', left: mm(13.33), top: mm(242.78), width: mm(45.19), height: mm(12.78), objectFit: 'contain' }}
        />
      ) : null}
      {doc.viceChancellorSignatureUrl ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={doc.viceChancellorSignatureUrl}
          alt=""
          style={{ position: 'absolute', left: mm(149.81), top: mm(252.41), width: mm(32.78), height: mm(7.41), objectFit: 'contain' }}
        />
      ) : null}

      {/* A condensed, right-leaning bold sans. Arimo cannot match its width
          and its height at once — 12pt fits the width and misses the cap by
          1.43x — so it is set at the true height and squeezed to the width. */}
      <At
        x={12.6}
        y={258.36}
        size={17}
        weight={700}
        color={INK}
        style={{ transform: 'skewX(-11deg) scaleX(0.711)', transformOrigin: `0 ${mm(5.46)}` }}
      >
        Chancellor/Chairperson
      </At>
      <At
        x={119.5}
        y={258.83}
        w={73.99}
        align="right"
        size={17}
        weight={700}
        color={INK}
        style={{ transform: 'skewX(-11deg) scaleX(0.706)', transformOrigin: `100% ${mm(5.46)}` }}
      >
        Vice-Chancellor/President
      </At>
      {/* Two faces again: a sans label and serif figures, and both bigger
          than the 8.5pt this carried. */}
      <At x={12.45} y={268.28} size={9} weight={700} color={INK}>
        Date of Issue :
      </At>
      <At x={36} y={267.78} size={10.2} weight={700} font="numeral" color={INK} letterSpacing={0.27}>
        {doc.dateOfIssue}
      </At>
    </DocumentSheet>
  )
}
