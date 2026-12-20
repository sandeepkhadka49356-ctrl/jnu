import { ok, fail, handleError } from '@/lib/api'
import { requirePermission } from '@/lib/admin-route'
import {
  buildDegree,
  buildMigration,
  buildProvisional,
  buildStatementOfMarks,
} from '@/lib/documents/build'

export const dynamic = 'force-dynamic'

/**
 * GET /api/admin/documents/render?kind=…&id=…
 *
 * The facts for one printed document, already arranged the way its template
 * takes them. Read-only and not audited: this is what the preview pane calls
 * on every keystroke, and an audit trail full of previews would bury the
 * entries that matter. Printing is recorded separately, by /print.
 *
 * Overrides are accepted as query parameters and change only how a value is
 * SPELLED — the examination line, the issue date, the award wording. Marks,
 * division and identity are not overridable and come from the record.
 */
export async function GET(req: Request) {
  try {
    await requirePermission('certificates.view')
    const q = new URL(req.url).searchParams
    const kind = q.get('kind')
    const id = q.get('id')
    if (!id) return fail('A document id is required.')

    const str = (k: string) => q.get(k)?.trim() || undefined

    switch (kind) {
      case 'marks': {
        const doc = await buildStatementOfMarks(id, {
          examLabel: str('examLabel'),
          issuedOn: str('issuedOn'),
          attempt: str('attempt'),
        })
        return doc ? ok({ kind, doc }) : fail('No such result.', 404)
      }
      case 'degree': {
        const doc = await buildDegree(id, {
          awardName: str('awardName'),
          awardAbbr: str('awardAbbr'),
          examHeldOn: str('examHeldOn'),
          dateOfIssue: str('dateOfIssue'),
        })
        return doc ? ok({ kind, doc }) : fail('No such certificate.', 404)
      }
      case 'migration': {
        const doc = await buildMigration(id)
        return doc ? ok({ kind, doc }) : fail('No such migration certificate.', 404)
      }
      case 'provisional': {
        const doc = await buildProvisional(id)
        return doc ? ok({ kind, doc }) : fail('No such provisional certificate.', 404)
      }
      default:
        return fail('Unknown document type.')
    }
  } catch (e) {
    return handleError(e)
  }
}
