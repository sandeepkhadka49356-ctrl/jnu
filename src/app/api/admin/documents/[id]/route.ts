import { db } from '@/lib/db'
import { ok, fail, handleError, readJson } from '@/lib/api'
import { audit, requireAny, s } from '@/lib/admin-route'

export const dynamic = 'force-dynamic'

/**
 * PATCH /api/admin/documents/[id] — cancels or reinstates a migration or
 * provisional certificate.
 *
 * { status: 'VALID' | 'CANCELLED', notes? }
 *
 * The row is never deleted. A document that has left the building exists
 * whatever the register says, so the register has to be able to say "we
 * issued this and it is no longer valid" — which deleting the row cannot.
 */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAny('certificates.issue')
    const { id } = await ctx.params
    const b = await readJson<{ status?: string; notes?: string }>(req)
    if (!b) return fail('Invalid request body.')

    const status = String(b.status ?? '').toUpperCase()
    if (status !== 'VALID' && status !== 'CANCELLED') {
      return fail('Status must be VALID or CANCELLED.')
    }

    const row = await db.issuedDocument.findUnique({ where: { id } })
    if (!row) return fail('No such document.', 404)

    // Reinstating is refused while another valid document of the same kind
    // exists, which is the state the cancel was presumably making room for.
    if (status === 'VALID') {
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
      data: { status, notes: s(b.notes, 500) || row.notes },
    })
    await audit(
      user,
      status === 'CANCELLED' ? 'document.cancel' : 'document.reinstate',
      `${row.kind} No. ${row.serialNo} (${row.rollNo})`
    )
    return ok({ ok: true })
  } catch (e) {
    return handleError(e)
  }
}
