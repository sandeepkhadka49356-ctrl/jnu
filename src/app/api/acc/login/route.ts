import { db } from '@/lib/db'
import { ok, fail, handleError, readJson } from '@/lib/api'
import { verifyPassword } from '@/lib/auth'
import { createAccSession, normaliseUsername } from '@/lib/acc-auth'
import { clientIp, rateLimit } from '@/lib/ratelimit'

export const dynamic = 'force-dynamic'

/**
 * POST /api/acc/login — { username, password }
 *
 * Rate limited per address. These accounts are handed out by the office and
 * the ids are guessable by design — a consultancy's own name, more often
 * than not — so the password is the only secret and an unthrottled form here
 * would be a free guessing machine.
 *
 * One message for every failure. "No such account" and "wrong password" told
 * apart is a way to enumerate who the university's agents are.
 */
export async function POST(req: Request) {
  try {
    const limit = await rateLimit('acc-login', clientIp(req), 10, 15 * 60)
    if (!limit.allowed) {
      return fail(
        `Too many attempts. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minute(s).`,
        429
      )
    }

    const body = await readJson<{ username?: string; password?: string }>(req)
    const username = normaliseUsername(body?.username ?? '')
    const password = body?.password ?? ''
    if (!username || !password) return fail('Enter your id and password.')

    const user = await db.accUser.findUnique({ where: { username } })
    const wrong = 'That id and password do not match an account.'

    /*
     * Hash a throwaway when there is no such row, so a missing account and a
     * wrong password take about the same time. Without it the difference is
     * measurable and the form answers "does this id exist" to anyone timing
     * it.
     */
    if (!user) {
      await verifyPassword(password, '$2a$12$' + 'x'.repeat(53))
      return fail(wrong, 401)
    }
    if (!(await verifyPassword(password, user.passwordHash))) return fail(wrong, 401)
    if (user.disabled) return fail('This account has been disabled. Contact the university.', 403)

    await db.accUser.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } })
    await createAccSession({
      id: user.id,
      username: user.username,
      name: user.name,
      mustChangePassword: user.mustChangePassword,
    })

    return ok({
      account: {
        username: user.username,
        name: user.name,
        mustChangePassword: user.mustChangePassword,
      },
    })
  } catch (e) {
    return handleError(e)
  }
}
