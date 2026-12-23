import localFont from 'next/font/local'

/**
 * Typefaces for the four printed university documents.
 *
 * The samples the client supplied were produced on Windows with Arial, Times
 * New Roman, Nirmala UI and Monotype Corsiva. None of those four may be
 * redistributed with a web application, so each is replaced here by a
 * metrically compatible open substitute: text sets to the same width and the
 * same number of lines, which is what "exact" means on a document whose
 * layout is fixed.
 *
 *   Arial            -> Arimo       (metric-compatible, Apache-2.0)
 *   Times New Roman  -> Tinos       (metric-compatible, Apache-2.0)
 *   Nirmala UI       -> Noto Sans Devanagari (OFL)
 *   Monotype Corsiva -> URW Z003    (Chancery clone, AGPL + font exception)
 *   Edwardian Script ITC -> Updock, skewed 18deg (copperplate, OFL)
 *
 * The substitute is what actually renders, everywhere. `fallback` on
 * next/font/local is named *after* the loaded face, so the Windows original
 * is only reached if the embedded file fails to load. An earlier version of
 * this comment claimed the opposite — that the office's Windows machines
 * would print in the genuine font — and that was never true.
 *
 * For the three Latin faces it makes no difference: the substitutes are
 * metric-compatible, which is the whole reason they were chosen, so the same
 * text occupies the same width either way.
 *
 * Devanagari is the exception, and it is worth knowing about. Noto Sans
 * Devanagari is not metric-compatible with Nirmala UI or Mangal — measured
 * against the client's marks sheet, the three words of the masthead come out
 * 11%, 1% and 4% off their true relative widths, so the line reaches the
 * right total width with the wrong proportions inside it. The font the
 * original was set in has not been identified: thirty-odd Devanagari
 * families were measured against the specimen's word-width fingerprint and
 * none matched within 14%. Preferring the Windows face here would make the
 * output depend on the machine that prints it, which is a trade worth making
 * deliberately rather than by accident.
 *
 * Nothing here is downloaded at build time — see the note in
 * student/marksheet-fonts.ts for why that rule exists.
 */

export const docSans = localFont({
  src: [
    { path: './fonts/arimo-regular.woff2', weight: '400', style: 'normal' },
    { path: './fonts/arimo-bold.woff2', weight: '700', style: 'normal' },
  ],
  display: 'block',
  variable: '--doc-sans',
  fallback: ['Arial', 'Helvetica', 'sans-serif'],
})

export const docSerif = localFont({
  src: [
    { path: './fonts/tinos-regular.woff2', weight: '400', style: 'normal' },
    { path: './fonts/tinos-bold.woff2', weight: '700', style: 'normal' },
    { path: './fonts/tinos-italic.woff2', weight: '400', style: 'italic' },
    { path: './fonts/tinos-bolditalic.woff2', weight: '700', style: 'italic' },
  ],
  display: 'block',
  variable: '--doc-serif',
  fallback: ['Times New Roman', 'Times', 'serif'],
})

/**
 * The masthead title face.
 *
 * Not Times. The client's marks sheet sets "Jodhpur National University" in a
 * face whose capital J hooks well below the baseline — measured on the scan,
 * 1.86mm below a cap height of about 6mm. Tinos, Times New Roman and every
 * other Times clone tested (Nimbus Roman included) descend 0.0–0.2mm, so the
 * J was visibly wrong however the weight was tuned, and the client said so.
 *
 * Sixteen free serifs and eight Windows serifs were measured the same way:
 * each set to the title's true width of 103.8mm, then the J's drop below the
 * baseline read off the raster. EB Garamond lands on 1.86mm exactly, and its
 * x-height/cap ratio is 0.625 against the specimen's 0.629. Crimson Pro also
 * hits 1.86mm but its x-height ratio is 0.741, far too large. Constantia
 * matches on both counts and is probably what the 2017 Word document used,
 * but it is a Windows system font and cannot be redistributed.
 *
 * Only the masthead and the watermark use this. The body text measures as
 * Times and keeps Tinos.
 */
export const docTitle = localFont({
  src: [
    { path: './fonts/ebgaramond-regular.woff2', weight: '400', style: 'normal' },
    { path: './fonts/ebgaramond-bold.woff2', weight: '700', style: 'normal' },
  ],
  display: 'block',
  variable: '--doc-title',
  fallback: ['EB Garamond', 'Garamond', 'Constantia', 'serif'],
})

/**
 * The migration certificate's serial number, and nothing else.
 *
 * That one field is set in a wide lining bold serif that is not Times. Its
 * six digits measure 4.96 wide per unit of height on the client's file,
 * where Tinos Bold gives 4.375 and Times New Roman Bold 4.321 — 12% too
 * narrow, which on a 22mm number is visible. Of the faces on this machine
 * only Cambria Bold is in range at 5.086, and Cambria cannot be
 * redistributed, so this is Caladea: the metric-compatible open substitute
 * for Cambria, by the same rule that puts Arimo in for Arial and Tinos in
 * for Times New Roman.
 *
 * Caladea's own ink ratio is 4.654, still 6% under the client's. Metric
 * compatibility fixes advance widths, not side bearings, so the digits sit
 * in the right places without the ink being quite as wide. That residue is
 * accepted: the alternative was stretching Tinos horizontally, which would
 * hit the number and miss the letterforms.
 */
export const docNumeral = localFont({
  src: [{ path: './fonts/caladea-bold.woff2', weight: '700', style: 'normal' }],
  display: 'block',
  variable: '--doc-numeral',
  fallback: ['Cambria', 'Caladea', 'Georgia', 'serif'],
})

export const docDevanagari = localFont({
  src: [
    { path: './fonts/notosansdevanagari.woff2', weight: '400', style: 'normal' },
    { path: './fonts/notosansdevanagari-bold.woff2', weight: '700', style: 'normal' },
  ],
  display: 'block',
  variable: '--doc-deva',
  fallback: ['Nirmala UI', 'Mangal', 'Noto Sans Devanagari', 'sans-serif'],
})

/**
 * Note on Z003 in PDFs: its OS/2 fsType is 4, "preview and print", so
 * Chrome will not embed it and draws its glyphs as vector outlines instead.
 * The printed result is identical and the file is still self-contained; the
 * chancery text simply is not selectable or searchable in the PDF, and the
 * file runs a little larger. The web font itself loads normally — measured
 * against a deliberately broken url, the loaded face sets 88.70mm where the
 * generic cursive fallback sets 99.26 — so nothing depends on Monotype
 * Corsiva happening to be installed.
 */
export const docScript = localFont({
  src: [{ path: './fonts/Z003-MediumItalic.otf', weight: '400', style: 'italic' }],
  display: 'block',
  variable: '--doc-script',
  fallback: ['Monotype Corsiva', 'URW Chancery L', 'Apple Chancery', 'cursive'],
})

/**
 * The degree certificate's body hand, which is not a chancery at all.
 *
 * Its sentences are a copperplate — a hairline round hand with a tiny
 * x-height and tall slanted ascenders. Fitting ten faces to six lines of
 * the client's file by the ratio of reference width to rendered width (a
 * correct face gives one ratio on every line, whatever its size), the
 * original is Edwardian Script ITC: spread under 2%. Monotype Corsiva and
 * its URW Z003 clone agree with each other within 1% and are both wrong
 * here, spreading about 20%.
 *
 * Edwardian is licensed and cannot be served from the site, so this is the
 * closest free stand-in of roughly twenty tried. Updock carries the one
 * feature that gives the original away — capitals drawn with a fine second
 * hairline alongside the main stroke — which Great Vibes, the first choice
 * here, does not have at all. It needs an 18-degree skew, being upright by
 * design, and even then it is an approximation: its lowercase has more
 * stroke contrast and a taller x-height than Edwardian's. Width ratio holds
 * about 4% across the long lines against Edwardian's own 0.9%.
 *
 * It is not metric-compatible with Edwardian — no free face is — so the
 * degree's line positions are fitted to it rather than assumed.
 *
 * The chancery is still needed: this same sheet sets its all-caps runs
 * ("JODHPUR NATIONAL UNIVERSITY", the award name) in a Corsiva-like face,
 * which Z003 matches well. Two script faces on one document, as printed.
 */
export const docRound = localFont({
  src: [{ path: './fonts/updock-regular.woff2', weight: '400', style: 'normal' }],
  display: 'block',
  variable: '--doc-round',
  fallback: ['Edwardian Script ITC', 'Updock', 'cursive'],
})

/** Every document font, for the className on a sheet's root element. */
export const docFontVars = [
  docSans.variable,
  docSerif.variable,
  docTitle.variable,
  docNumeral.variable,
  docDevanagari.variable,
  docScript.variable,
  docRound.variable,
].join(' ')

/**
 * Mangal was tried for the Devanagari and rejected. Recording why, so nobody
 * repeats the experiment.
 *
 * It is almost certainly the font the client's 2017 marks sheet was set in.
 * Scaled to the same total ink, its three masthead words measure
 * 26.45 / 25.33 / 54.06mm against the specimen's 27.11 / 24.70 / 54.03 —
 * inside 0.7mm on each, where Noto Sans Devanagari and Nirmala UI are three
 * millimetres out on two of the three. Driven from the stack it reproduced
 * the line width exactly and every word inside 0.6mm.
 *
 * It still loses, on letterforms. Chrome does not form Mangal's द्य ligature:
 * विश्वविद्यालय comes out as द with a visible halant and a separate य, in the
 * default shaping and under every combination of akhn, cjct, pres and haln
 * that was tried. The specimen has the stacked ligature, and so do Noto Sans
 * Devanagari and Nirmala UI. The 2017 document was presumably shaped by
 * Uniscribe, which did form it; HarfBuzz does not, for this legacy font.
 *
 * A wrong conjunct is a letterform error a reader sees. Three millimetres of
 * word width is one a ruler finds. Noto keeps the conjunct, so Noto stays.
 */
