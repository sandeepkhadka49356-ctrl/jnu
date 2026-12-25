import 'server-only'

import { db } from '@/lib/db'
import { readSetting } from '@/lib/content'
import { semesterIndex } from '@/lib/grading'
import { divisionFor, formatSerial, percentageOf } from '@/lib/marksheet'
import { ensureShortSerials } from '@/lib/marksheet-token'
import { pickVariant, parseVariants } from '@/lib/media-shared'
import { SITE_URL } from '@/lib/site-url'
import type { Subject } from '@/lib/store'

import {
  divisionWord,
  examLabel,
  issuedOnLabel,
  monthYear,
  semesterLabel,
  sessionLabel,
  slashDate,
  splitAward,
  dashedDate,
} from './format'
import type {
  DegreeDoc,
  MigrationDoc,
  PaperRow,
  ProvisionalDoc,
  StatementOfMarksDoc,
} from './types'

/**
 * Turns records into the shapes the printed templates take.
 *
 * This is where the documents get their facts, and it is the only place that
 * reads the database for them. The templates themselves compute nothing —
 * see the note in types.ts — so every number that reaches paper is decided
 * here, once, against the record.
 *
 * Every builder takes an `overrides` bag. The registrar can correct the
 * printed wording of a few fields before issuing, because a reprint has to
 * match the document it replaces and the register does not hold the old
 * spellings: examination sessions were recorded as "Even 2025-26" and the
 * sheets have always said "JUNE 2018". Overrides change how a value is
 * spelled, never what it is — marks, division and identity come from the
 * record and are not editable here.
 */

async function mediaUrl(id: string | null, width: number): Promise<string | null> {
  if (!id) return null
  const m = await db.media.findUnique({ where: { id } })
  return m ? (pickVariant(parseVariants(m.variants), width)?.path ?? null) : null
}

/**
 * The officers' facsimile signatures, as shipped.
 *
 * These are the signatures the university already prints on every document
 * — lifted from the client's own specimens by scripts/extract-signatures.ts,
 * reproduced with permission relayed on 22 Dec 2026 — so they are the right
 * default rather than a placeholder. Without them a freshly deployed site
 * issues unsigned certificates, which is worse than any argument for making
 * an administrator upload them first.
 *
 * An upload still wins: `signatureUrl` only falls back when the setting
 * holds no media id, so choosing a file in Admin -> Examinations replaces
 * the facsimile for good. Clearing it returns to the facsimile rather than
 * to nothing.
 */
const FACSIMILE = {
  controller: '/images/university/signature-controller.png',
  chancellor: '/images/university/signature-chancellor.png',
  viceChancellor: '/images/university/signature-vice-chancellor.png',
  registrar: '/images/university/signature-registrar.png',
  asstRegistrar: '/images/university/signature-asst-registrar.png',
} as const

/** An uploaded signature if the office has set one, else the facsimile. */
async function signatureUrl(
  id: string | null,
  fallback: (typeof FACSIMILE)[keyof typeof FACSIMILE],
): Promise<string> {
  return (await mediaUrl(id, 640)) ?? fallback
}

function parseSubjects(json: string): Subject[] {
  try {
    const v: unknown = JSON.parse(json)
    return Array.isArray(v) ? (v as Subject[]) : []
  } catch {
    return []
  }
}

/**
 * One table row.
 *
 * A paper with no practical component is stored without the split and prints
 * its whole total under Theory, with N/A under Practical — which is what the
 * specimens do. A practical-only paper is the mirror of that.
 */
function paperRow(s: Subject): PaperRow {
  const hasSplit = s.theory !== undefined || s.practical !== undefined
  return {
    code: s.code,
    name: s.name,
    theory: hasSplit ? (s.theory ?? null) : s.obtained,
    practical: hasSplit ? (s.practical ?? null) : null,
    totalMax: s.max,
    totalObtained: s.obtained,
  }
}

/**
 * Print-time corrections the registrar may type into the preview.
 *
 * issuedOn is deliberately NOT here any more. A print-time override is fine
 * for wording -- the examination line, the attempt -- because nothing else
 * claims to know it. A date is different: the QR code on the same sheet
 * resolves to a page that states the issue date, and that page can only
 * read the record. An override therefore printed one date and verified as
 * another. It lives on Result.issuedOn now.
 */
export type MarksOverrides = {
  examLabel?: string
  attempt?: string
}

/**
 * The statement of marks for one published result.
 *
 * The running-totals strip is built from every published result for the
 * same student and printed only on the sheet for the highest semester among
 * them — "highest", not "most recently published", because results are
 * entered out of order often enough.
 *
 * Note that this makes the strip appear as soon as the highest semester so
 * far is printed, which on a part-published programme is not yet the final
 * one. The register records no programme length — Result.programme is free
 * text, not a relation to Programme.durationMonths — so there is nothing
 * here to check "sixth of six" against.
 */
export async function buildStatementOfMarks(
  resultId: string,
  overrides: MarksOverrides = {}
): Promise<StatementOfMarksDoc | null> {
  const result = await db.result.findUnique({
    where: { id: resultId },
    include: { student: true },
  })
  if (!result) return null

  const exams = await readSetting('examinations')
  const signature = await signatureUrl(exams.signatureId, FACSIMILE.controller)

  /*
   * The candidate's register entry, by relation where it is set and by roll
   * number where it is not.
   *
   * Result.studentId is nullable because the exam cell imports results by
   * roll number, usually before the register is populated, and on this
   * database almost every row is in that state. Reading the relation alone
   * meant the printed sheet carried an empty Father's Name, an empty
   * Mother's Name and an em dash for the enrollment number -- on a document
   * whose whole purpose is to identify a candidate. /api/results/verify
   * already falls back this way; the printed sheet did not, so the paper and
   * the page that verifies it disagreed about the same student.
   */
  const student =
    result.student ??
    (await db.student.findUnique({ where: { rollNo: result.rollNo } }))

  /*
   * The six-digit S.NO. the sheet prints, issued on first read so older
   * rows get one without a backfill. See lib/marksheet-token.
   */
  const shortSerial =
    (await ensureShortSerials([{ id: result.id, serialNo: result.serialNo }])).get(result.id) ?? null

  const subjects = parseSubjects(result.subjects)
  const papers = subjects.map(paperRow)

  const totals = papers.reduce(
    (a, p) => ({
      theory: a.theory + (p.theory ?? 0),
      practical: a.practical + (p.practical ?? 0),
      max: a.max + p.totalMax,
      obtained: a.obtained + p.totalObtained,
    }),
    { theory: 0, practical: 0, max: 0, obtained: 0 }
  )

  // Every published result for this student.
  const history = await db.result.findMany({
    where: { published: true, ...(result.studentId ? { studentId: result.studentId } : { rollNo: result.rollNo }) },
  })

  /*
   * Ordered by semester, not by examination session.
   *
   * This used to order by `examSession` and then `semester`, both as text.
   * examSession is free-form — "NOVEMBER 2023", "JUNE 2025" — so sorting it
   * as a string is alphabetical, not chronological. A candidate who sat
   * Semesters I to VI came back in the order DECEMBER 2024, JUNE 2022,
   * JUNE 2023, JUNE 2025, NOVEMBER 2022, NOVEMBER 2023; the strip printed
   * its columns V, I, III, VI, II, IV, and because the sheet carrying the
   * strip was chosen as the *last* of that list, the running totals printed
   * on the Semester IV sheet and the Semester VI sheet carried none.
   *
   * lib/grading already avoids this trap for the student portal and says
   * why: roman numerals do not sort as text either. Reuse its ordering
   * rather than keep a second, different answer in the codebase.
   *
   * A label outside the known eight sorts last and is still counted, so an
   * unusual programme loses its place in the row but never loses its marks
   * from the grand total.
   */
  const rank = (semester: string) => {
    const i = semesterIndex(semester)
    return i < 0 ? Number.MAX_SAFE_INTEGER : i
  }
  const ordered = [...history].sort(
    (a, b) => rank(a.semester) - rank(b.semester) || a.examSession.localeCompare(b.examSession)
  )

  /*
   * One column per semester, at its better total where a semester has been
   * filed twice — a re-sit entered alongside the original, which the unique
   * key on (rollNo, semester, examSession) permits across two sessions.
   * lib/grading's cumulative() already counts a repeat once and at its best
   * for the student portal, and a printed grand total that disagreed with
   * the portal's would be worse than either answer alone. No such pair is
   * in the register today; this is so the strip cannot one day claim 1,200
   * marks for a 600-mark semester.
   *
   * Map keeps its keys in insertion order and `ordered` is already sorted,
   * so the surviving rows stay in semester order.
   */
  const best = new Map<string, (typeof history)[number]>()
  for (const r of ordered) {
    const i = semesterIndex(r.semester)
    const key = i < 0 ? r.id : String(i)
    const seen = best.get(key)
    if (!seen || r.marksObtained > seen.marksObtained) best.set(key, r)
  }
  const counted = [...best.values()]

  // The strip is printed only on the last sheet of a programme, as on the
  // specimens — on any earlier one it would state a grand total that is not
  // yet the student's total.
  const isFinal = counted.length > 1 && counted[counted.length - 1]?.id === result.id
  // The grand total is every published semester summed, including this one —
  // not lib/grading's cumulative(), which deliberately counts only semesters
  // BELOW the current one because it answers a different question.
  const grandTotal = counted.reduce(
    (a, r) => ({ obtained: a.obtained + r.marksObtained, max: a.max + r.marksMax }),
    { obtained: 0, max: 0 }
  )

  const summary = isFinal
    ? {
        columns: counted.map((r) => ({
          // 'Semester IV' -> 'IV SEM'. A label that is not of that form, such
          // as an annual scheme, prints as it stands rather than as 'ANNUAL SEM'.
          label: semesterLabel(r.semester).toUpperCase(),
          obtained: r.marksObtained,
          max: r.marksMax,
        })),
        grandTotal,
        result: counted.every((r) => r.status === 'PASS') ? 'PASS' : 'FAIL',
      }
    : undefined

  // Maxima fall back to what the subject rows already imply; minima do not
  // fall back at all. An invented pass mark on a marks sheet is a false
  // statement where a blank is merely silent, so a scheme the exam cell has
  // not recorded prints nothing in that heading.
  const widest = (rows: PaperRow[]) => {
    const max = Math.max(0, ...rows.map((p) => p.totalMax))
    return max > 0 ? max : null
  }
  const theoryPapers = papers.filter((p) => p.theory !== null)
  const practicalPapers = papers.filter((p) => p.practical !== null)

  return {
    /*
     * The six digits, as the specimens carry. The verifiable 12-character
     * token is still issued and still what the QR and the side barcode
     * encode -- it is simply no longer the thing a human reads off the
     * page. Verifying by these six digits asks for the roll number and the
     * date of birth as well, because 900,000 values is a reference and not
     * a secret. See api/results/verify.
     */
    serialNo: shortSerial ?? '—',
    programme: result.programme.toUpperCase(),
    examLabel: overrides.examLabel?.trim() || examLabel(result.semester, result.examSession),
    candidateName: (student?.fullName ?? result.studentName).toUpperCase(),
    fatherName: (student?.fatherName ?? '').toUpperCase(),
    motherName: (student?.motherName ?? '').toUpperCase(),
    rollNo: result.rollNo,
    enrollmentNo: student?.enrollmentNo ?? '—',
    attempt: overrides.attempt?.trim() || String(result.attempt),
    theoryMax: result.theoryMax ?? widest(theoryPapers),
    theoryMin: result.theoryMin,
    practicalMax: result.practicalMax ?? widest(practicalPapers),
    practicalMin: result.practicalMin,
    papers,
    totals,
    remark: divisionFor(
      result.status as 'PASS' | 'FAIL' | 'ATKT' | 'WITHHELD',
      percentageOf(result.marksObtained, result.marksMax)
    ),
    summary,
    /*
     * From the record. This used to accept a free-text override, which
     * printed a date that was stored nowhere -- so the QR code on the very
     * same sheet resolved to a page showing a different one. The office
     * sets Result.issuedOn instead, and /api/results/verify reads the same
     * expression, so the paper and the page cannot disagree.
     */
    issuedOn: issuedOnLabel(result.issuedOn ?? result.publishedAt ?? result.updatedAt),
    place: exams.place || 'Jodhpur',
    // Only a published result carries a code anyone can resolve. An
    // unpublished sheet must not print one that looks verifiable.
    verifyUrl:
      result.published && result.verifyToken
        ? `${SITE_URL}/verify/marksheet/?sn=${encodeURIComponent(formatSerial(result.verifyToken, 'SOM'))}`
        : null,
    signatureUrl: signature,
  }
}

export type DegreeOverrides = {
  awardName?: string
  awardAbbr?: string
  examHeldOn?: string
  dateOfIssue?: string
}

/** The degree, for an entry already in the certificate register. */
export async function buildDegree(
  certificateId: string,
  overrides: DegreeOverrides = {}
): Promise<DegreeDoc | null> {
  const cert = await db.certificate.findUnique({
    where: { id: certificateId },
    include: { student: true },
  })
  if (!cert) return null

  const exams = await readSetting('examinations')
  const chancellorSignatureUrl = await signatureUrl(exams.chancellorSignatureId, FACSIMILE.chancellor)
  const viceChancellorSignatureUrl = await signatureUrl(
    exams.viceChancellorSignatureId,
    FACSIMILE.viceChancellor,
  )
  const award = splitAward(cert.programme)

  return {
    rollAndYear: `${cert.rollNo ?? cert.student?.rollNo ?? '—'}/${cert.awardYear}`,
    enrollmentNo: cert.enrollmentNo,
    candidateName: cert.studentName,
    division: divisionWord(cert.division),
    /*
     * The register writes the abbreviation into the programme name —
     * "BACHELOR OF MEDICAL LABORATORY TECHNOLOGY (BMLT)" — and the degree
     * has a line of its own for it, as the specimen does. Split them, and
     * let either override win over what the split produced.
     */
    awardName: (overrides.awardName?.trim() || award.name).toUpperCase(),
    awardAbbr: overrides.awardAbbr?.trim() || award.abbr,
    examHeldOn: overrides.examHeldOn?.trim() || monthYear(cert.issuedOn),
    dateOfIssue: overrides.dateOfIssue?.trim() || slashDate(cert.issuedOn),
    // Printed from a constant in the template, at the client's instruction —
    // the wording is the same on every certificate the university issues.
    establishmentLine: null,
    chancellorSignatureUrl,
    viceChancellorSignatureUrl,
  }
}

/** Migration certificate, from its register entry. */
export async function buildMigration(documentId: string): Promise<MigrationDoc | null> {
  const row = await db.issuedDocument.findUnique({ where: { id: documentId } })
  if (!row || row.kind !== 'MIGRATION') return null

  const exams = await readSetting('examinations')
  return {
    serialNo: row.serialNo,
    candidateName: row.studentName.toUpperCase(),
    fatherName: row.fatherName.toUpperCase(),
    enrollmentNo: row.enrollmentNo,
    place: exams.place || 'Jodhpur',
    dated: dashedDate(row.issuedOn),
    signatureUrl: await signatureUrl(exams.asstRegistrarSignatureId, FACSIMILE.asstRegistrar),
    signatory: 'Asstt. Registrar',
  }
}

/** The two fixed notes printed under the rule on the provisional sheet. */
export const PROVISIONAL_NOTES = [
  'The printed degree of passing the examination will be issued to him/her later on.',
  'In case of any mistake being detected during the preparation of the Provisional Certificate or brought to notice afterwards, the University will be fully empowered to correct the same.',
]

/** Provisional certificate, from its register entry. */
export async function buildProvisional(documentId: string): Promise<ProvisionalDoc | null> {
  const row = await db.issuedDocument.findUnique({ where: { id: documentId } })
  if (!row || row.kind !== 'PROVISIONAL') return null

  const exams = await readSetting('examinations')
  return {
    serialNo: row.serialNo,
    rollNo: row.rollNo,
    candidateName: row.studentName.toUpperCase(),
    fatherName: row.fatherName.toUpperCase(),
    motherName: row.motherName.toUpperCase(),
    programme: row.programme.toUpperCase(),
    examSession: sessionLabel(row.examSession),
    division: divisionWord(row.division),
    place: exams.place || 'Jodhpur',
    dated: dashedDate(row.issuedOn),
    signatureUrl: await signatureUrl(exams.registrarSignatureId, FACSIMILE.registrar),
    signatory: 'Registrar',
    notes: PROVISIONAL_NOTES,
  }
}
