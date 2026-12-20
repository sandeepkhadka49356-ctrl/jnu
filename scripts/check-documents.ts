/**
 * Exercises the document builders against the live database.
 *
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/check-documents.ts
 *
 * Typechecking proves the shapes line up; this proves the data does. It
 * builds all four documents from real rows, reports the values that reach
 * paper, and flags anything that would print as a placeholder. Migration and
 * provisional certificates are created and then deleted, so the register is
 * left exactly as it was found.
 *
 * Local tooling. Not imported by the application.
 */

import { PrismaClient } from '@prisma/client'

import {
  buildDegree,
  buildMigration,
  buildProvisional,
  buildStatementOfMarks,
} from '../src/lib/documents/build'
import { newSerialNo } from '../src/lib/documents/format'

const db = new PrismaClient()

let problems = 0
function report(label: string, value: unknown) {
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  const bad = text === '' || text === '—' || text === 'undefined' || text === 'null'
  if (bad) problems += 1
  console.log(`   ${bad ? '!!' : '  '} ${label.padEnd(22)} ${text}`)
}

async function main() {
  // ---------------------------------------------------- statement of marks
  const result = await db.result.findFirst({ where: { published: true }, orderBy: { rollNo: 'asc' } })
  if (!result) {
    console.log('no published result on file — skipping the statement of marks')
  } else {
    const doc = await buildStatementOfMarks(result.id)
    console.log(`\nStatement of Marks  (result ${result.id})`)
    if (!doc) {
      problems += 1
      console.log('   !! builder returned null')
    } else {
      report('serial', doc.serialNo)
      report('programme', doc.programme)
      report('exam line', doc.examLabel)
      report('candidate', doc.candidateName)
      report("father's name", doc.fatherName)
      report("mother's name", doc.motherName)
      report('roll / enrollment', `${doc.rollNo} / ${doc.enrollmentNo}`)
      report('attempt', doc.attempt)
      report('papers', doc.papers.length)
      report('totals', `${doc.totals.obtained} / ${doc.totals.max}`)
      report('remark', doc.remark)
      report('issued on', doc.issuedOn)
      console.log(`      scheme                 theory ${doc.theoryMax}/${doc.theoryMin}  practical ${doc.practicalMax}/${doc.practicalMin}`)
      console.log(`      summary strip          ${doc.summary ? `${doc.summary.columns.length} columns` : 'none (not the final sheet)'}`)
      console.log(`      verify url             ${doc.verifyUrl ?? '(none — unpublished)'}`)
      console.log(`      signature              ${doc.signatureUrl ?? '(none set)'}`)
    }
  }

  // ------------------------------------------------------------- degree
  const cert = await db.certificate.findFirst({ orderBy: { issuedOn: 'desc' } })
  if (!cert) {
    console.log('\nno certificate on file — skipping the degree')
  } else {
    const doc = await buildDegree(cert.id)
    console.log(`\nDegree  (certificate ${cert.certificateNo})`)
    if (!doc) {
      problems += 1
      console.log('   !! builder returned null')
    } else {
      report('roll / year', doc.rollAndYear)
      report('enrollment', doc.enrollmentNo)
      report('candidate', doc.candidateName)
      report('award', doc.awardName)
      report('division', doc.division)
      report('held on', doc.examHeldOn)
      report('date of issue', doc.dateOfIssue)
    }
  }

  // ------------------------------- migration and provisional, then undone
  const student = await db.student.findFirst({ where: { status: { not: 'WITHDRAWN' } } })
  const made: string[] = []
  if (!student) {
    console.log('\nno student on the register — skipping the certificates')
  } else {
    for (const kind of ['MIGRATION', 'PROVISIONAL'] as const) {
      const row = await db.issuedDocument.create({
        data: {
          kind,
          serialNo: newSerialNo(),
          rollNo: student.rollNo,
          studentId: student.id,
          studentName: student.fullName,
          fatherName: student.fatherName,
          motherName: student.motherName,
          enrollmentNo: student.enrollmentNo,
          programme: student.programme,
          examSession: kind === 'PROVISIONAL' ? 'Even 2025-26' : '',
          division: kind === 'PROVISIONAL' ? 'First Division' : '',
          issuedByEmail: 'check-documents@local',
        },
      })
      made.push(row.id)

      const doc = kind === 'MIGRATION' ? await buildMigration(row.id) : await buildProvisional(row.id)
      console.log(`\n${kind === 'MIGRATION' ? 'Migration' : 'Provisional'} certificate  (No. ${row.serialNo})`)
      if (!doc) {
        problems += 1
        console.log('   !! builder returned null')
      } else {
        report('serial', doc.serialNo)
        report('candidate', doc.candidateName)
        report("father's name", doc.fatherName)
        report('dated', doc.dated)
        report('signatory', doc.signatory)
        if ('enrollmentNo' in doc) report('enrollment', doc.enrollmentNo)
        if ('division' in doc) report('division', doc.division)
        if ('examSession' in doc) report('exam session', doc.examSession)
        if ('programme' in doc) report('programme', doc.programme)
      }
    }
  }

  // Leave the register as it was found.
  if (made.length) {
    await db.issuedDocument.deleteMany({ where: { id: { in: made } } })
    console.log(`\ncleaned up ${made.length} test register row(s)`)
  }

  console.log(
    problems === 0
      ? '\nevery printed field resolved to a value'
      : `\n${problems} field(s) would print as a placeholder — see the !! marks above`
  )
  await db.$disconnect()
  process.exit(0)
}

main().catch(async (e) => {
  console.error(e)
  await db.$disconnect()
  process.exit(1)
})
