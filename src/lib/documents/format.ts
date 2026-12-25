/**
 * Date and label formatting for the printed documents.
 *
 * Every one of these exists because the specimens use a specific form and
 * the office compares a new print against twenty years of old ones. They are
 * presentation only: nothing here decides what a document says, only how a
 * value already in the record is spelled on paper.
 */

const MONTHS = [
  'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
  'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER',
]

const TITLE_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

/** `09 MARCH 2017` — the "Issued on" line of the statement of marks. */
export function issuedOnLabel(d: Date): string {
  return `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}

/** `10-11-2019` — the "Dated" line of the migration and provisional sheets. */
export function dashedDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()}`
}

/** `15/07/2020` — the degree's "Date of Issue". */
export function slashDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`
}

/** `June 2019` — the degree's "Examination held on". */
export function monthYear(d: Date): string {
  return `${TITLE_MONTHS[d.getMonth()]} ${d.getFullYear()}`
}

/**
 * Turns the semester as recorded into the form the sheet prints.
 *
 * The register holds "Semester IV"; the specimens print "IV Sem". Anything
 * that is not recognisably "Semester <something>" is passed through
 * unchanged, because annual programmes record "1st Year" and that is already
 * what the paper says.
 */
export function semesterLabel(semester: string): string {
  const m = semester.trim().match(/^semester\s+(.+)$/i)
  return m ? `${m[1].trim()} Sem` : semester.trim()
}

/**
 * Splits a programme into the two display lines the degree is designed for.
 *
 *   "BACHELOR OF MEDICAL LABORATORY TECHNOLOGY (BMLT)"
 *     -> name "BACHELOR OF MEDICAL LABORATORY TECHNOLOGY", abbr "(BMLT)"
 *
 * The specimen sets the award over its abbreviation on a line of its own —
 * "BACHELOR OF COMPUTER APPLICATIONS" above "(BCA)" — and DegreeCertificate
 * has carried both lines since it was written. The register, though, keeps
 * the abbreviation inside the programme name, because that is how the
 * prospectus writes it. Printed as one line that is 48 characters where the
 * specimen's is 33, and it ran off both edges of the sheet.
 *
 * Only a parenthesis that closes the string is taken, so "DIPLOMA IN
 * MECHANICAL ENGINEERING (EL)" splits but a name with a parenthetical in
 * the middle of it is left alone. Inner spacing is normalised: the register
 * holds "( BNYS )" for one programme and "(BMLT)" for another.
 */
export function splitAward(programme: string): { name: string; abbr: string | null } {
  const trimmed = programme.trim()
  const m = trimmed.match(/^(.*\S)\s*\(\s*([^()]+?)\s*\)$/)
  return m ? { name: m[1], abbr: `(${m[2]})` } : { name: trimmed, abbr: null }
}

/**
 * The exam line: `IV Sem Examination (EVEN 2025-26)`.
 *
 * A DEFAULT, not a rule. The examination sessions in the register
 * ("Even 2025-26") are not spelled the way the old sheets spell them
 * ("JUNE 2018"), and no transformation reconciles the two — the information
 * simply is not in the record. So the issue screen offers this and lets the
 * registrar correct it, which is the only way a reprint can match the
 * original it replaces.
 */
export function examLabel(semester: string, examSession: string): string {
  const sem = semesterLabel(semester)
  const session = examSession.trim().toUpperCase()
  return session ? `${sem} Examination (${session})` : `${sem} Examination`
}

/** `JUNE-2019` — the provisional certificate's "Examination in". */
export function sessionLabel(examSession: string): string {
  return examSession.trim().toUpperCase().replace(/\s+/g, '-')
}

/**
 * Division as the certificates print it: the bare word, upper case.
 *
 * `divisionFor` in lib/marksheet returns the full label a statement of marks
 * carries ("First Division with Distinction"). The degree and provisional
 * sheets write only the word into a ruled gap followed by the printed word
 * "Division", so "First Division" has to become "FIRST".
 */
export function divisionWord(division: string): string {
  const d = division.trim()
  if (!d || d === '—') return ''
  const m = d.match(/^(first|second|third|pass)\b/i)
  return (m ? m[1] : d.split(/\s+/)[0]).toUpperCase()
}

/**
 * A six-digit document number, drawn at random rather than counted up.
 *
 * The originals look sequential, which tells anyone holding one roughly how
 * many the university has issued and what the next one will be. Collisions
 * are settled by the unique constraint on the column and a retry, never by
 * reading the highest value and adding one — two clerks issuing at the same
 * moment would both read the same highest value.
 */
export function newSerialNo(): string {
  return String(100000 + Math.floor(Math.random() * 900000))
}
