import { db } from '@/lib/db'
import { ok, handleError } from '@/lib/api'
import { getAccSession, requireAcc } from '@/lib/acc-auth'

export const dynamic = 'force-dynamic'

const PAGE_SIZE = 25

/**
 * GET /api/acc/me — the signed-in consultancy, its totals and its own
 * submissions. Returns `{ account: null }` when not signed in, so the page
 * can render a login form without treating "signed out" as an error.
 *
 * Scoped to the session's own id in every query. A consultancy sees what it
 * sent and nothing else: not another agent's candidates, and not the
 * university's own direct applicants.
 */
export async function GET(req: Request) {
  try {
    const session = await getAccSession()
    if (!session) return ok({ account: null })

    const page = Math.max(
      1,
      Number.parseInt(new URL(req.url).searchParams.get('page') ?? '1', 10) || 1
    )
    const where = { accUserId: session.id }

    const [user, total, byStatus, rows] = await Promise.all([
      db.accUser.findUnique({
        where: { id: session.id },
        select: { username: true, name: true, contact: true, location: true, address: true, mustChangePassword: true },
      }),
      db.application.count({ where }),
      db.application.groupBy({ by: ['status'], where, _count: { _all: true } }),
      db.application.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        select: {
          id: true,
          applicationNo: true,
          fullName: true,
          programme: true,
          courseFee: true,
          status: true,
          createdAt: true,
        },
      }),
    ])

    return ok({
      account: user,
      total,
      // The office's decisions, so an agent can see what came of what they
      // sent without having to ring and ask.
      counts: Object.fromEntries(byStatus.map((r) => [r.status, r._count._all])),
      pageSize: PAGE_SIZE,
      applications: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
    })
  } catch (e) {
    return handleError(e)
  }
}

/** Kept so a route that must have a session can say so. */
export async function POST() {
  try {
    await requireAcc()
    return ok({ ok: true })
  } catch (e) {
    return handleError(e)
  }
}
