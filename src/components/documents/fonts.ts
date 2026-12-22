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

export const docDevanagari = localFont({
  src: [
    { path: './fonts/notosansdevanagari.woff2', weight: '400', style: 'normal' },
    { path: './fonts/notosansdevanagari-bold.woff2', weight: '700', style: 'normal' },
  ],
  display: 'block',
  variable: '--doc-deva',
  fallback: ['Nirmala UI', 'Mangal', 'Noto Sans Devanagari', 'sans-serif'],
})

export const docScript = localFont({
  src: [{ path: './fonts/Z003-MediumItalic.otf', weight: '400', style: 'italic' }],
  display: 'block',
  variable: '--doc-script',
  fallback: ['Monotype Corsiva', 'URW Chancery L', 'Apple Chancery', 'cursive'],
})

/** Every document font, for the className on a sheet's root element. */
export const docFontVars = [
  docSans.variable,
  docSerif.variable,
  docDevanagari.variable,
  docScript.variable,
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
