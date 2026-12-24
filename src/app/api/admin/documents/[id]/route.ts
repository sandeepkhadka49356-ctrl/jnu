import { db } from '@/lib/db'
import { ok, fail, handleError, readJson } from '@/lib/api'
import { audit, requireAny, s } from '@/lib/admin-route'
import { parseYmd } from '@/lib/marksheet'

export const dynamic = 'force-dynamic'

/**
 * PATCH /api/admin/documents/[id] — cancels or reinstates a migration or
 * provisional certificate, or corrects the date it was issued on.
 *
 * { status?: 'VALID' | 'CANCELLED', notes?, issuedOn?: 'YYYY-MM-DD' }
 *
 * The row is never deleted. A document that has left the building exists
 * whatever the register says, so the register has to be able to say "we
 * issued this and it is no longer valid" — which deleting the row cannot.
 *
 * The date is editable because the printed sheet takes its "Dated" line
 * from this column, and a certificate is not always printed on the day the
 * office decides to issue it. Changing the register rather than overriding
 * the print is deliberate: the register is what /verify answers from, so a
 * paper that disagreed with it would defeat the point of having one. Both
 * changes are audited.
 */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAny('certificates.issue')
    const { id } = await ctx.params
    const b = await readJson<{ status?: string; notes?: string; issuedOn?: string }>(req)
    if (!b) return fail('Invalid request body.')

    const wantsStatus = b.status !== undefined
    const wantsDate = b.issuedOn !== undefined
    if (!wantsStatus && !wantsDate) return fail('Nothing to change.')

    const status = String(b.status ?? '').toUpperCase()
    if (wantsStatus && status !== 'VALID' && status !== 'CANCELLED') {
      return fail('Status must be VALID or CANCELLED.')
    }

    /*
     * Noon UTC, not midnight.
     *
     * The column is a DateTime but what is being recorded is a calendar
     * day, and the sheet prints it with dashedDate(), which reads the
     * date in the server's local zone. Midnight UTC is the same instant as
     * the previous evening anywhere west of Greenwich, so a date stored
     * that way can print as the day before if this ever runs outside UTC —
     * which it would not survive, since the date on a certificate is the
     * date on a certificate. Noon is twelve hours clear of either edge.
     */
    let issuedOn: Date | undefined
    if (wantsDate) {
      const ymd = parseYmd(String(b.issuedOn ?? ''))
      if (!ymd) return fail('Enter the date of issue as a valid calendar date.')
      issuedOn = new Date(`${ymd}T12:00:00.000Z`)
    }

    const row = await db.issuedDocument.findUnique({ where: { id } })
    if (!row) return fail('No such document.', 404)

    // Reinstating is refused while another valid document of the same kind
    // exists, which is the state the cancel was presumably making room for.
    if (wantsStatus && status === 'VALID') {
      const clash = await db.issuedDocument.findFirst({
        where: { rollNo: row.rollNo, kind: row.kind, status: 'VALID', NOT: { id } },
      })
      if (clash) {
        return fail(
          `No. ${clash.serialNo} is already the valid ${row.kind.toLowerCase()} certificate for this student.`,
          409
        )
      }
    }

    await db.issuedDocument.update({
      where: { id },
      data: {
        ...(wantsStatus ? { status } : {}),
        ...(issuedOn ? { issuedOn } : {}),
        notes: s(b.notes, 500) || row.notes,
      },
    })
    const what = `${row.kind} No. ${row.serialNo} (${row.rollNo})`
    if (wantsStatus) {
      await audit(user, status === 'CANCELLED' ? 'document.cancel' : 'document.reinstate', what)
    }
    if (issuedOn) {
      await audit(
        user,
        'document.redate',
        `${what}: issued on ${row.issuedOn.toISOString().slice(0, 10)} -> ${issuedOn.toISOString().slice(0, 10)}`
      )
    }
    return ok({ ok: true })
  } catch (e) {
    return handleError(e)
  }
}
