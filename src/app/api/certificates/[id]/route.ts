import { db } from '@/lib/db'
import { requireRole, audit } from '@/lib/auth'
import { ok, fail, handleError, readJson } from '@/lib/api'

export const dynamic = 'force-dynamic'

const STATUSES = ['VERIFIED', 'REVOKED', 'WITHHELD']

/**
 * PATCH /api/certificates/:id — REGISTRAR ONLY. Revoke, withhold or reinstate.
 *
 * Revocation requires a reason, which is stored and shown publicly on the
 * verification page. A credential withdrawn silently would still read as valid
 * to anyone checking it, which defeats the point of keeping a register.
 */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    // Reinstating a revoked degree makes it verify as valid again, so it is
    // the same authority as issuing one.
    const user = await requireRole('registrar')
    const { id } = await ctx.params
    const body = await readJson<{ status?: string; registrarRemarks?: string }>(req)

    const status = body?.status?.toUpperCase()
    if (!status || !STATUSES.includes(status)) {
      return fail(`Status must be one of ${STATUSES.join(', ')}.`)
    }
    if (status === 'REVOKED' && !body?.registrarRemarks?.trim()) {
      return fail('A reason is required when revoking a certificate.')
    }

    const existing = await db.certificate.findUnique({ where: { id } })
    if (!existing) return fail('No such certificate.', 404)

    const row = await db.certificate.update({
      where: { id },
      data: {
        status,
        registrarRemarks: body?.registrarRemarks?.trim() || null,
      },
    })

    const reason = body?.registrarRemarks?.trim()
    await audit(
      user,
      `certificate.${status.toLowerCase()}`,
      reason ? `${row.certificateNo} — ${reason}` : row.certificateNo
    )
    return ok({ certificate: row })
  } catch (e) {
    return handleError(e)
  }
}

/**
 * DELETE /api/certificates/:id — REGISTRAR ONLY. For entries made in error.
 *
 * Deleting is not revoking, and the difference is what the public
 * verification page then says. A revoked degree answers "issued, and
 * withdrawn, for this reason". A deleted one answers "no such certificate
 * was issued by this university" — which is a true statement about a row
 * typed by mistake and a false one about a degree that exists on paper.
 *
 * So this refuses once the degree has been printed onto stationery. Every
 * print is logged (see the print route), and a logged print means a physical
 * document is out there which this row is the only record of. Revoke that;
 * do not erase it.
 *
 * The audit entry is the whole safety net afterwards — the row itself is
 * gone — so it carries enough to reconstruct what was removed.
 */
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole('registrar')
    const { id } = await ctx.params

    const existing = await db.certificate.findUnique({ where: { id } })
    if (!existing) return fail('No such certificate.', 404)

    const printed = await db.auditLog.count({
      where: { action: 'certificate.print', detail: { startsWith: existing.certificateNo } },
    })
    if (printed > 0) {
      return fail(
        `${existing.certificateNo} has been printed onto stationery ${printed} time(s), so a physical degree exists. Deleting it would make that degree verify as never issued. Revoke it instead.`,
        409
      )
    }

    await db.certificate.delete({ where: { id } })
    await audit(
      user,
      'certificate.delete',
      `${existing.certificateNo} — ${existing.studentName}, ${existing.programme} ${existing.awardYear}` +
        `${existing.rollNo ? `, roll ${existing.rollNo}` : ''} (${existing.status})`
    )
    return ok({ ok: true })
  } catch (e) {
    return handleError(e)
  }
}
