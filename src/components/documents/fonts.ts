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
 * Each stack still names the original first. The examination office prints
 * from Windows, where the genuine font is installed and will be used; every
 * other machine falls back to the embedded substitute and still paginates
 * identically. Nothing here is downloaded at build time — see the note in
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
