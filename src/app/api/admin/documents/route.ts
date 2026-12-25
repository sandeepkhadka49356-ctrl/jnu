import { db } from '@/lib/db'
import { bySemester } from '@/lib/grading'
import { ok, fail, handleError, readJson } from '@/lib/api'
import { audit, requireAny, requirePermission } from '@/lib/admin-route'
import { newSerialNo } from '@/lib/documents/format'
import { divisionFor, percentageOf } from '@/lib/marksheet'

export const dynamic = 'force-dynamic'

/**
 * What the examination office can print for one student, and the register
 * for the two documents that have no home anywhere else.
 *
 * Statements of marks and degrees are NOT issued here: a published result
 * and a certificate register entry are already the record, and printing one
 * creates nothing new. Migration and provisional certificates have no such
 * record, so issuing one writes a row before anything printable exists —
 * the same rule the degree register follows, for the same reason.
 */

const KINDS = ['MIGRATION', 'PROVISIONAL'] as const
type Kind = (typeof KINDS)[number]

/** GET /api/admin/documents?rollNo=… — everything printable for a student. */
export async function GET(req: Request) {
  try {
    await requirePermission('certificates.view')
    const rollNo = new URL(req.url).searchParams.get('rollNo')?.trim().toUpperCase()
    if (!rollNo) return fail('A roll number is required.')

    const student = await db.student.findUnique({ where: { rollNo } })
    if (!student) return fail('No student on the register with that roll number.', 404)

    const [results, certificates, issued] = await Promise.all([
      db.result.findMany({
        // Match on the relation when it is set, and fall back to the roll
        // number for rows the exam cell imported before the register was
        // populated -- which is most of them. Result.studentId is nullable
        // precisely for that case, and every other query that reads results
        // already allows for it; this one did not, so a student whose
        // results predate their registration looked to the examination
        // office like a student with no results at all, and their statement
        // of marks could not be printed.
        where: { OR: [{ studentId: student.id }, { studentId: null, rollNo }] },
      }),
      db.certificate.findMany({ where: { rollNo }, orderBy: { issuedOn: 'desc' } }),
      db.issuedDocument.findMany({ where: { rollNo }, orderBy: { issuedOn: 'desc' } }),
    ])

    return ok({
      student: {
        id: student.id,
        rollNo: student.rollNo,
        enrollmentNo: student.enrollmentNo,
        fullName: student.fullName,
        fatherName: student.fatherName,
        motherName: student.motherName,
        programme: student.programme,
        status: student.status,
      },
      // Semester I first; see bySemester.
      results: bySemester(results).map((r) => ({
        id: r.id,
        /*
         * The date the sheet will print, as YYYY-MM-DD for a date input.
         * Same precedence buildStatementOfMarks uses, so the picker opens
         * showing what the paper actually says rather than a blank box.
         */
        issuedOn: (r.issuedOn ?? r.publishedAt ?? r.updatedAt).toISOString().slice(0, 10),
        semester: r.semester,
        examSession: r.examSession,
        published: r.published,
        status: r.status,
        marksObtained: r.marksObtained,
        marksMax: r.marksMax,
      })),
      certificates: certificates.map((c) => ({
        id: c.id,
        certificateNo: c.certificateNo,
        programme: c.programme,
        awardYear: c.awardYear,
        division: c.division,
        status: c.status,
      })),
      issued: issued.map((d) => ({
        id: d.id,
        kind: d.kind,
        serialNo: d.serialNo,
        status: d.status,
        issuedOn: d.issuedOn,
      })),
    })
  } catch (e) {
    return handleError(e)
  }
}

/**
 * POST /api/admin/documents — issues a migration or provisional certificate.
 *
 * { kind, rollNo, resultId? }
 *
 * Identity is read from the student register, never from the request: the
 * caller says WHO and WHICH, not WHAT IT SAYS. The same rule the degree
 * register enforces, and for the same reason — a document this system
 * produces must describe a student it already knows about.
 *
 * A provisional certificate needs a result, because it states a programme,
 * a session and a division. A migration certificate does not.
 */
export async function POST(req: Request) {
  try {
    const user = await requireAny('certificates.issue')
    const b = await readJson<{ kind?: string; rollNo?: string; resultId?: string }>(req)
    if (!b) return fail('Invalid request body.')

    const kind = String(b.kind ?? '').toUpperCase() as Kind
    if (!KINDS.includes(kind)) return fail('Document type must be MIGRATION or PROVISIONAL.')

    const rollNo = b.rollNo?.trim().toUpperCase()
    if (!rollNo) return fail('Enter the roll number of the student receiving the document.')

    const student = await db.student.findUnique({ where: { rollNo } })
    if (!student) return fail('No student on the register with that roll number.', 404)
    if (student.status === 'WITHDRAWN') {
      return fail('This student is recorded as withdrawn. A document cannot be issued.')
    }

    let examSession = ''
    let division = ''
    let programme = student.programme

    if (kind === 'PROVISIONAL') {
      if (!b.resultId) return fail('Choose the examination this provisional certificate is for.')
      const result = await db.result.findUnique({ where: { id: b.resultId } })
      /*
       * Owned by the relation where it is set, and by the roll number where
       * it is not.
       *
       * Result.studentId is nullable because the exam cell imports results
       * by roll number, usually before the register is populated, and on
       * this database nearly every row is in that state. Comparing the
       * relation alone refused every genuine student: the panel offered the
       * examination in its own dropdown and then said the result was not
       * theirs.
       *
       * A row whose studentId is set and points elsewhere is still refused.
       * Falling back only when it is null keeps this a fallback rather than
       * a loosening -- a result that has been linked to another student is
       * that student's, whatever roll number it carries.
       */
      const belongs =
        result != null &&
        (result.studentId === student.id ||
          (result.studentId === null &&
            result.rollNo.toUpperCase() === student.rollNo.toUpperCase()))
      if (!belongs || !result) {
        return fail('That examination result does not belong to this student.')
      }
      if (!result.published) {
        return fail('That result has not been published. A provisional certificate cannot state it.')
      }
      if (result.status !== 'PASS') {
        return fail('A provisional certificate states that the candidate passed. This result does not.')
      }
      examSession = result.examSession
      programme = result.programme
      division = divisionFor('PASS', percentageOf(result.marksObtained, result.marksMax))
    }

    // Refuse a second valid document of the same kind. Reissuing a lost one
    // is a real need, but it should be a deliberate act: cancel the old
    // entry first, so the register says which one is current.
    const existing = await db.issuedDocument.findFirst({
      where: { rollNo, kind, status: 'VALID' },
    })
    if (existing) {
      return fail(
        `A ${kind.toLowerCase()} certificate (No. ${existing.serialNo}) is already valid for this student. Cancel it before issuing another.`,
        409
      )
    }

    // The serial is random, so a collision is possible and the unique index
    // is what settles it — never a read of the highest value, which two
    // clerks issuing at the same moment would both win.
    let row = null
    for (let attempt = 0; attempt < 8 && !row; attempt += 1) {
      try {
        row = await db.issuedDocument.create({
          data: {
            kind,
            serialNo: newSerialNo(),
            rollNo,
            studentId: student.id,
            studentName: student.fullName,
            fatherName: student.fatherName,
            motherName: student.motherName,
            enrollmentNo: student.enrollmentNo,
            programme,
            examSession,
            division,
            issuedByEmail: user.email,
          },
        })
      } catch (e) {
        const code = (e as { code?: string }).code
        if (code !== 'P2002') throw e
      }
    }
    if (!row) return fail('Could not allocate a document number. Try again.', 503)

    await audit(user, 'document.issue', `${kind} ${row.serialNo} to ${rollNo} (${student.fullName})`)
    return ok({ document: { id: row.id, kind: row.kind, serialNo: row.serialNo } }, 201)
  } catch (e) {
    return handleError(e)
  }
}
