import { db } from '@/lib/db'
import { ok, fail, handleError } from '@/lib/api'
import { isShortSerial, parseYmd, parseSerial } from '@/lib/marksheet'
import { ensureShortSerials } from '@/lib/marksheet-token'
import { issuedOnLabel } from '@/lib/documents/format'
import { clientIp, rateLimit } from '@/lib/ratelimit'

export const dynamic = 'force-dynamic'

/**
 * GET /api/results/verify?sn=JNU-SOM-XXXX-XXXX-XXXX — public.
 *
 * What the QR code on a printed statement of marks points at. Anyone holding
 * the sheet — an employer, another university — can confirm that the marks
 * printed on it are the marks on record. A sheet edited before printing
 * returns different figures from this, which is the whole point.
 *
 * Two ways in, because the sheet carries two numbers.
 *
 *   ?sn=JNU-SOM-XXXX-XXXX-XXXX     the 60-bit token the QR code encodes.
 *                                  Unguessable, so it stands on its own.
 *   ?sn=219035&rollNo=…&dob=…      the six-digit S.NO. a human reads off
 *                                  the page. 900,000 values is a reference
 *                                  and not a secret, so it is only accepted
 *                                  together with the roll number and the
 *                                  date of birth.
 *
 * The distinction matters because the response carries what the sheet shows,
 * and the sheet shows the candidate's parents' names and -- through the
 * register -- their date of birth. Walking six digits must not hand those
 * out. (An earlier version of this comment claimed no date of birth or
 * parents' names were returned; that stopped being true when the identity
 * fields were added so the paper could be checked against the record.)
 *
 * Rate limited either way.
 *
 * A result the exam cell has since unpublished is reported as WITHDRAWN, not
 * as unknown. A printed sheet for it may still be in circulation, and whoever
 * is checking it needs to know it no longer stands — the same reasoning as a
 * REVOKED certificate.
 */
export async function GET(req: Request) {
  try {
    const limit = await rateLimit('marksheet-verify', clientIp(req), 20, 15 * 60)
    if (!limit.allowed) {
      return fail(
        `Too many verification attempts. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`,
        429
      )
    }

    const params = new URL(req.url).searchParams
    const raw = (params.get('sn') ?? '').trim()

    /*
     * Which of the two numbers is this? The six-digit form is checked first
     * because parseSerial() would otherwise never match it anyway, and the
     * failure message should tell the reader what is actually missing.
     */
    let where: { verifyToken: string } | { serialNo: string }
    let requiredDob: string | null = null
    let requiredRollNo: string | null = null

    if (isShortSerial(raw)) {
      const rollNo = (params.get('rollNo') ?? '').trim().toUpperCase()
      const dob = parseYmd(params.get('dob') ?? '')
      if (!rollNo || !dob) {
        return fail(
          'The six-digit number on its own is not enough. Enter the roll number and the date of birth printed on the statement as well.'
        )
      }
      where = { serialNo: raw }
      requiredRollNo = rollNo
      requiredDob = dob
    } else {
      const token = parseSerial(raw)
      if (!token) return fail('Enter the serial number exactly as printed on the statement.')
      where = { verifyToken: token }
    }

    const row = await db.result.findFirst({
      where,
      select: {
        id: true,
        serialNo: true,
        issuedOn: true,
        updatedAt: true,
        rollNo: true,
        studentName: true,
        programme: true,
        semester: true,
        examSession: true,
        subjects: true,
        marksObtained: true,
        marksMax: true,
        status: true,
        published: true,
        publishedAt: true,
        // The identity fields PRINTED on the sheet. Verification means
        // checking the paper against the record, so anything printed has to
        // be checkable — otherwise an employer can confirm the marks but not
        // that this is the same candidate. Nothing beyond what is on the
        // document: no photograph, no contact details, no address.
        student: {
          select: { enrollmentNo: true, fatherName: true, motherName: true, dob: true },
        },
      },
    })

    if (!row) return ok({ marksheet: null })
    if (!row.published) return ok({ marksheet: null, withdrawn: true })

    // The printed identity fields are returned so the paper can be checked
    // against the record. Results imported before the student link was set
    // have no relation, so fall back to the register by roll number — one
    // query for all four fields rather than one each.
    const identity =
      row.student ??
      (await db.student.findUnique({
        where: { rollNo: row.rollNo },
        select: { enrollmentNo: true, fatherName: true, motherName: true, dob: true },
      }))

    /*
     * For the six-digit path, the number alone proved nothing: the roll
     * number and the date of birth have to match the record too.
     *
     * Deliberately the same answer as an unknown serial. Saying "that serial
     * exists but the date of birth is wrong" would turn the range into a
     * directory -- walk it, collect the hits, and you know every serial in
     * use and the roll number attached to each.
     */
    if (requiredRollNo !== null || requiredDob !== null) {
      const rollMatches = row.rollNo.toUpperCase() === requiredRollNo
      const dobMatches = identity?.dob != null && identity.dob === requiredDob
      if (!rollMatches || !dobMatches) return ok({ marksheet: null })
    }

    // After the identity check, never before: issuing a serial for a row the
    // caller has not proved they may see would be a write on a failed guess.
    const shortSerial =
      (await ensureShortSerials([{ id: row.id, serialNo: row.serialNo }])).get(row.id) ?? null

    return ok({
      marksheet: {
        /*
         * What the sheet prints, so the reader can compare it to the paper.
         *
         * Always the six-digit S.NO., never the QR's token. This used to
         * fall back to the formatted token when the row had no short serial
         * yet, which put a `JNU-SOM-…` code on screen beside a sheet reading
         * `S.NO. 219035` — two different numbers under one name, and the
         * reader has no way to tell that both are right. A row reaches this
         * point already found, so issuing its serial here costs one write
         * and makes the number match whatever the sheet prints, now or on a
         * later reprint. Twelve of the register's rows had none.
         */
        serial: shortSerial ?? '—',
        rollNo: row.rollNo,
        enrollmentNo: identity?.enrollmentNo ?? null,
        studentName: row.studentName,
        fatherName: identity?.fatherName ?? null,
        motherName: identity?.motherName ?? null,
        dob: identity?.dob ?? null,
        programme: row.programme,
        semester: row.semester,
        examSession: row.examSession,
        subjects: JSON.parse(row.subjects),
        marksObtained: row.marksObtained,
        marksMax: row.marksMax,
        status: row.status,
        publishedAt: row.publishedAt?.toISOString() ?? null,
        /*
         * The date as the SHEET prints it, not as this route would format
         * it independently.
         *
         * Verification is a line-by-line comparison of the page against the
         * paper, so a reader should not have to work out that 21.12.2026
         * and "21 DECEMBER 2026" are the same day -- and should not be left
         * wondering whether they are. Same expression as
         * buildStatementOfMarks: issuedOnLabel(publishedAt ?? updatedAt),
         * so the fallback agrees too, rather than this showing a dash where
         * the paper shows a date.
         */
        issuedOn: issuedOnLabel(row.issuedOn ?? row.publishedAt ?? row.updatedAt),
      },
    })
  } catch (e) {
    return handleError(e)
  }
}
