import { db } from '@/lib/db'
import { ok, fail, handleError, readJson } from '@/lib/api'
import { audit, requireAny } from '@/lib/admin-route'

export const dynamic = 'force-dynamic'

const LABELS: Record<string, string> = {
  marks: 'Statement of Marks',
  degree: 'Degree',
  migration: 'Migration certificate',
  provisional: 'Provisional certificate',
}

/**
 * POST /api/admin/documents/print — records that a document was printed.
 *
 * Called immediately before the browser's print dialog opens, so the trail
 * shows what left the office and who sent it. It is deliberately a separate
 * call from the preview: previewing is not issuing, and an audit log that
 * cannot tell them apart is one nobody reads.
 *
 * Note what this does NOT do: it does not refuse. A reprint is a legitimate
 * daily act — paper jams, a line prints crooked — and a system that blocks
 * the second attempt gets worked around. It counts them instead, which is
 * the thing an auditor can actually use.
 */
export async function POST(req: Request) {
  try {
    const user = await requireAny('certificates.issue')
    const b = await readJson<{ kind?: string; id?: string }>(req)
    if (!b?.kind || !b.id) return fail('Invalid request body.')

    const label = LABELS[b.kind]
    if (!label) return fail('Unknown document type.')

    // Resolve a human reference for the trail, so the entry reads as
    // something an auditor recognises rather than as an opaque id.
    let reference = b.id
    if (b.kind === 'marks') {
      const r = await db.result.findUnique({ where: { id: b.id } })
      if (!r) return fail('No such result.', 404)
      reference = `${r.rollNo} ${r.semester} ${r.examSession}`
    } else if (b.kind === 'degree') {
      const c = await db.certificate.findUnique({ where: { id: b.id } })
      if (!c) return fail('No such certificate.', 404)
      reference = `${c.certificateNo} (${c.rollNo ?? '—'})`
    } else {
      const d = await db.issuedDocument.findUnique({ where: { id: b.id } })
      if (!d) return fail('No such document.', 404)
      reference = `No. ${d.serialNo} (${d.rollNo})`
    }

    await audit(user, 'document.print', `${label}: ${reference}`)
    return ok({ ok: true })
  } catch (e) {
    return handleError(e)
  }
}
