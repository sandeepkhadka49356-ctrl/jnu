import { db } from '@/lib/db'
import { ok, fail, handleError } from '@/lib/api'
import { audit, body, requirePermission, s } from '@/lib/admin-route'
import { hashPassword } from '@/lib/auth'
import { MIN_ACC_PASSWORD, normaliseUsername } from '@/lib/acc-auth'

export const dynamic = 'force-dynamic'

/**
 * Consultancy logins for the ACC screen.
 *
 * The password is set by whoever creates the account and shown once, here,
 * in the response — there is no email on these accounts to send a reset
 * link to, so the office reads it to the agent and the account is forced to
 * change it at first sign-in. It is never retrievable afterwards.
 */

/** GET /api/admin/acc-users — the accounts, with what each has submitted. */
export async function GET() {
  try {
    await requirePermission('acc.manage')
    const rows = await db.accUser.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        username: true,
        name: true,
        contact: true,
        location: true,
        address: true,
        disabled: true,
        mustChangePassword: true,
        lastLoginAt: true,
        createdAt: true,
        _count: { select: { applications: true } },
      },
    })
    return ok({
      accounts: rows.map((r) => ({
        ...r,
        submitted: r._count.applications,
        _count: undefined,
        lastLoginAt: r.lastLoginAt?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
      })),
    })
  } catch (e) {
    return handleError(e)
  }
}

/** POST /api/admin/acc-users — { username, name, password, contact?, … } */
export async function POST(req: Request) {
  try {
    const user = await requirePermission('acc.manage')
    const input = await body(req)

    const username = normaliseUsername(s(input.username, 40))
    const name = s(input.name, 160)
    const password = s(input.password, 200)

    if (!username || !name) return fail('A login id and the consultancy name are required.')
    if (!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(username)) {
      return fail(
        'The login id must be 3–40 characters: letters, digits, dot, hyphen or underscore.'
      )
    }
    if (password.length < MIN_ACC_PASSWORD) {
      return fail(`The password must be at least ${MIN_ACC_PASSWORD} characters.`)
    }
    if (await db.accUser.findUnique({ where: { username }, select: { id: true } })) {
      return fail('That login id is already taken.', 409)
    }

    const row = await db.accUser.create({
      data: {
        username,
        name,
        passwordHash: await hashPassword(password),
        contact: s(input.contact, 40) || null,
        location: s(input.location, 120) || null,
        address: s(input.address, 300) || null,
      },
      select: { id: true, username: true, name: true },
    })
    // The password is not in the audit detail, and must not be.
    await audit(user, 'acc.create', `${row.username} — ${row.name}`)
    return ok({ account: row }, 201)
  } catch (e) {
    return handleError(e)
  }
}
