import { ok, handleError } from '@/lib/api'
import { destroyAccSession } from '@/lib/acc-auth'

export const dynamic = 'force-dynamic'

/** POST /api/acc/logout — clears the consultancy session cookie. */
export async function POST() {
  try {
    await destroyAccSession()
    return ok({ ok: true })
  } catch (e) {
    return handleError(e)
  }
}
