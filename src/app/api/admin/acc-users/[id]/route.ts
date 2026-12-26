import { db } from '@/lib/db'
import { ok, fail, handleError } from '@/lib/api'
import { audit, body, requirePermission, s } from '@/lib/admin-route'
import { hashPassword } from '@/lib/auth'
import { MIN_ACC_PASSWORD } from '@/lib/acc-auth'

export const dynamic = 'force-dynamic'

/**
 * PATCH /api/admin/acc-users/[id] — details, disable/enable, reset password.
 *
 * The login id is not changeable. It is what every audit entry and every
 * agent's muscle memory refers to; to move a consultancy to a new id, make
 * a new account and disable this one, so the old submissions stay attached
 * to the account that actually sent them.
 */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requirePermission('acc.manage')
    const { id } = await ctx.params
    const existing = await db.accUser.findUnique({ where: { id } })
    if (!existing) return fail('No such account.', 404)

    const input = await body(req)
    const data: Record<string, unknown> = {}
    const changes: string[] = []

    if (typeof input.name === 'string') {
      const name = s(input.name, 160)
      if (!name) return fail('The consultancy name cannot be empty.')
      if (name !== existing.name) changes.push(`name → ${name}`)
      data.name = name
    }
    for (const field of ['contact', 'location', 'address'] as const) {
      if (typeof input[field] === 'string') {
        data[field] = s(input[field] as string, field === 'address' ? 300 : 120) || null
      }
    }
    if (typeof input.disabled === 'boolean' && input.disabled !== existing.disabled) {
      data.disabled = input.disabled
      changes.push(input.disabled ? 'disabled' : 're-enabled')
    }
    if (typeof input.password === 'string' && input.password) {
      const password = s(input.password, 200)
      if (password.length < MIN_ACC_PASSWORD) {
        return fail(`The password must be at least ${MIN_ACC_PASSWORD} characters.`)
      }
      data.passwordHash = await hashPassword(password)
      // Reset by someone else, so it is temporary by definition.
      data.mustChangePassword = true
      changes.push('password reset')
    }

    if (Object.keys(data).length === 0) return ok({ ok: true })

    await db.accUser.update({ where: { id }, data })
    await audit(user, 'acc.update', `${existing.username} — ${changes.join(', ') || 'details'}`)
    return ok({ ok: true })
  } catch (e) {
    return handleError(e)
  }
}

/**
 * DELETE /api/admin/acc-users/[id]
 *
 * Refused once the account has submitted anything. Those applications carry
 * its name and the office may still be working them; deleting the account
 * would cut the only link back to whoever sent them. Disable it instead —
 * that stops the sign-in immediately and leaves the record intact.
 */
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requirePermission('acc.manage')
    const { id } = await ctx.params
    const existing = await db.accUser.findUnique({
      where: { id },
      include: { _count: { select: { applications: true } } },
    })
    if (!existing) return fail('No such account.', 404)
    if (existing._count.applications > 0) {
      return fail(
        `${existing.username} has submitted ${existing._count.applications} application(s). Disable the account instead, so those applications keep their sender.`,
        409
      )
    }
    await db.accUser.delete({ where: { id } })
    await audit(user, 'acc.delete', `${existing.username} — ${existing.name}`)
    return ok({ ok: true })
  } catch (e) {
    return handleError(e)
  }
}
