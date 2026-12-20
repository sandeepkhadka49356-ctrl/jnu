/**
 * Shapes for the four documents the examination office prints.
 *
 * Every field here is something that appears on paper. Nothing is computed
 * inside the templates: totals, divisions and grand totals arrive already
 * worked out, so the sheet on screen is the sheet in the register and a
 * rendering change can never alter a mark. The templates are dumb on purpose.
 *
 * Strings rather than numbers or dates wherever the paper shows a specific
 * format ("09 MARCH 2017", "JUNE-2019", "10-11-2019"): the office is copying
 * decades of existing documents and the exact rendering is part of what the
 * client asked for. Formatting lives in one place, in documents/format.ts.
 */

/** One row of the marks table. `null` prints as N/A, as on the samples. */
export type PaperRow = {
  code: string
  name: string
  theory: number | null
  practical: number | null
  totalMax: number
  totalObtained: number
}

/** The running strip printed on the final semester's statement only. */
export type MarksSummary = {
  columns: { label: string; obtained: number; max: number }[]
  grandTotal: { obtained: number; max: number }
  /** PASS | FAIL — as printed, not a status code. */
  result: string
}

export type StatementOfMarksDoc = {
  serialNo: string
  programme: string
  /** As printed: "I Sem Examination (DEC 2016)". */
  examLabel: string
  candidateName: string
  fatherName: string
  motherName: string
  rollNo: string
  enrollmentNo: string
  attempt: string
  /**
   * Column headings for maximum and pass marks.
   *
   * Null prints an empty heading. A marks scheme belongs to an examination,
   * not to a candidate, and has never been recorded for older sessions — a
   * pass mark of "0" on a statement of marks is a false statement, where a
   * blank is merely silent.
   */
  theoryMax: number | null
  theoryMin: number | null
  practicalMax: number | null
  practicalMin: number | null
  papers: PaperRow[]
  totals: { theory: number; practical: number; max: number; obtained: number }
  /** "First Division", "Second Division", "Pass", … */
  remark: string
  summary?: MarksSummary
  /** As printed: "09 MARCH 2017". */
  issuedOn: string
  place: string
  /**
   * Absolute URL the QR code and the barcode both resolve to. Null while a
   * result is unpublished — an unverifiable sheet must not carry a code that
   * looks verifiable.
   */
  verifyUrl: string | null
  /** Scanned signature of the Controller of Examination, or null. */
  signatureUrl: string | null
}

export type DegreeDoc = {
  /** Top-left of the sample: roll number and year, "1962410/2019". */
  rollAndYear: string
  enrollmentNo: string
  candidateName: string
  /** "FIRST", "SECOND" — printed into the ruled gap. */
  division: string
  awardName: string
  /** "(BCA)", or null for awards printed without an abbreviation. */
  awardAbbr: string | null
  /** "June 2019". */
  examHeldOn: string
  /** "15/07/2020". */
  dateOfIssue: string
  /**
   * The establishment and recognition sentence in the header band. Held as
   * data, not hard-coded, because it is a legal claim: it is printed only
   * from what the registrar has recorded, and an empty value prints nothing.
   */
  establishmentLine: string | null
  chancellorSignatureUrl: string | null
  viceChancellorSignatureUrl: string | null
}

export type MigrationDoc = {
  serialNo: string
  candidateName: string
  fatherName: string
  enrollmentNo: string
  place: string
  /** "10-11-2019". */
  dated: string
  signatureUrl: string | null
  /** "Asstt. Registrar" on the sample. */
  signatory: string
}

export type ProvisionalDoc = {
  serialNo: string
  rollNo: string
  candidateName: string
  fatherName: string
  motherName: string
  programme: string
  /** "JUNE-2019". */
  examSession: string
  division: string
  place: string
  dated: string
  signatureUrl: string | null
  /** "Registrar" on the sample. */
  signatory: string
  notes: string[]
}

export type DocumentKind = 'marks' | 'degree' | 'migration' | 'provisional'

export const DOCUMENT_LABELS: Record<DocumentKind, string> = {
  marks: 'Statement of Marks',
  degree: 'Degree Certificate',
  migration: 'Migration Certificate',
  provisional: 'Provisional Certificate',
}
