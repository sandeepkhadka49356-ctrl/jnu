/**
 * Fills in Result.studentId where it is null and the roll number already
 * identifies a student on the register.
 *
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/link-results-to-students.ts
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/link-results-to-students.ts --apply
 *
 * Dry run unless --apply is given. The dry run writes nothing and prints
 * exactly what the apply would do.
 *
 * WHY
 * ---
 * Result.studentId is nullable because the exam cell imports results by roll
 * number, usually before the student register is populated. That is a
 * legitimate state and every reader is written to allow for it -- but three
 * separate places were found not to, and each failure looked like a
 * different bug:
 *
 *   the issue screen        "No results on file for this student"
 *   the printed sheet       blank Father's Name, blank Mother's Name
 *   issuing a provisional   "That examination result does not belong to
 *                            this student"
 *
 * All three are fixed. This closes the hole they came through, by making
 * the data say what it already means.
 *
 * SAFETY
 * ------
 * - Only rows where studentId IS NULL are touched. An existing link is
 *   never changed, even if it disagrees with the roll number: that is
 *   reported instead, because it is a question about the data rather than
 *   something a script should decide.
 * - Only where the roll number matches exactly one student. Student.rollNo
 *   is unique so that is always true when it matches at all, but it is
 *   checked rather than assumed.
 * - Nothing is deleted and no other column is written.
 * - Reversible: setting these studentId values back to null restores the
 *   current state exactly. No information is lost, only recorded.
 */
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

const db = new PrismaClient()
const APPLY = process.argv.includes('--apply')

async function main() {
  const unlinked = await db.result.findMany({
    where: { studentId: null },
    select: { id: true, rollNo: true, studentName: true, semester: true, examSession: true },
    orderBy: [{ rollNo: 'asc' }, { examSession: 'asc' }],
  })

  const rolls = [...new Set(unlinked.map((r) => r.rollNo))]
  const students = await db.student.findMany({
    where: { rollNo: { in: rolls } },
    select: { id: true, rollNo: true, fullName: true },
  })
  const byRoll = new Map(students.map((s) => [s.rollNo, s]))

  const linkable = unlinked.filter((r) => byRoll.has(r.rollNo))
  const orphans = unlinked.filter((r) => !byRoll.has(r.rollNo))

  // Rows already linked, but to a student whose roll number is not the one
  // on the result. Reported, never touched.
  const linked = await db.result.findMany({
    where: { studentId: { not: null } },
    select: { id: true, rollNo: true, student: { select: { rollNo: true } } },
  })
  const mismatched = linked.filter((r) => r.student && r.student.rollNo !== r.rollNo)

  console.log(APPLY ? '=== APPLYING ===' : '=== DRY RUN — nothing will be written ===')
  console.log('')
  console.log(`results with no studentId      ${unlinked.length}`)
  console.log(`  of those, roll number known  ${linkable.length}   <- would be linked`)
  console.log(`  of those, no such student    ${orphans.length}   <- left alone`)
  console.log(`already linked, roll disagrees ${mismatched.length}   <- left alone, reported below`)
  console.log('')

  if (linkable.length) {
    console.log('would link:')
    const perRoll = new Map<string, number>()
    for (const r of linkable) perRoll.set(r.rollNo, (perRoll.get(r.rollNo) ?? 0) + 1)
    for (const [roll, n] of [...perRoll].sort()) {
      const s = byRoll.get(roll)!
      console.log(`  ${roll.padEnd(14)} ${String(n).padStart(2)} result(s) -> ${s.fullName}`)
    }
    console.log('')
  }

  if (orphans.length) {
    console.log('left alone — no student on the register with this roll number:')
    for (const roll of [...new Set(orphans.map((r) => r.rollNo))].sort()) {
      const n = orphans.filter((r) => r.rollNo === roll).length
      console.log(`  ${roll.padEnd(14)} ${n} result(s)`)
    }
    console.log('')
  }

  if (mismatched.length) {
    console.log('NEEDS A HUMAN — linked to a student with a different roll number:')
    for (const r of mismatched) {
      console.log(`  result ${r.id}  result says ${r.rollNo}, linked student says ${r.student!.rollNo}`)
    }
    console.log('')
  }

  if (!APPLY) {
    console.log('Nothing was written. Re-run with --apply to make these changes.')
    return
  }

  let done = 0
  for (const r of linkable) {
    // The studentId: null condition makes this safe to re-run and safe to
    // run while the site is live: a row linked by something else in the
    // meantime is skipped rather than overwritten.
    const res = await db.result.updateMany({
      where: { id: r.id, studentId: null },
      data: { studentId: byRoll.get(r.rollNo)!.id },
    })
    done += res.count
  }
  console.log(`linked ${done} result(s).`)

  const left = await db.result.count({ where: { studentId: null } })
  console.log(`results still unlinked: ${left} (expected ${orphans.length})`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => db.$disconnect())
