import { db } from '@/lib/db'
import { ok, fail, handleError, readJson } from '@/lib/api'
import { hashPassword, verifyPassword } from '@/lib/auth'
import { MIN_ACC_PASSWORD, createAccSession, requireAcc } from '@/lib/acc-auth'

export const dynamic = 'force-dynamic'

/**
 * POST /api/acc/password — { current, next }
 *
 * The current password is required even though the caller is already signed
 * in: it is what stops someone who walks up to an unattended machine in a
 * shared office from locking the agent out of their own account.
 */
export async function POST(req: Request) {
  try {
    const session = await requireAcc()
    const body = await readJson<{ current?: string; next?: string }>(req)
    const current = body?.current ?? ''
    const next = body?.next ?? ''

    if (next.length < MIN_ACC_PASSWORD) {
      return fail(`Choose a password of at least ${MIN_ACC_PASSWORD} characters.`)
    }
    if (next === current) return fail('The new password must be different.')

    const user = await db.accUser.findUnique({ where: { id: session.id } })
    if (!user) return fail('Not signed in.', 401)
    if (!(await verifyPassword(current, user.passwordHash))) {
      return fail('That is not your current password.', 403)
    }

    await db.accUser.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(next), mustChangePassword: false },
    })
    // Re-issue the cookie so the "must change" flag in it stops nagging.
    await createAccSession({
      id: user.id,
      username: user.username,
      name: user.name,
      mustChangePassword: false,
    })
    return ok({ ok: true })
  } catch (e) {
    return handleError(e)
  }
}
