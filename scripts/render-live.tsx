/**
 * Renders the four documents from REAL database rows, for a visual check.
 *
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/render-live.tsx
 *   node scripts/serve-preview.cjs    # then open /__preview/live.html
 *
 * scripts/render-documents.tsx proves the templates match the specimens
 * using invented data chosen to be the right LENGTH. This proves they
 * survive the real thing: an unusually long subject name, a double-barrelled
 * father's name, a programme title that runs to five words. Those are the
 * inputs that overflow a fixed-position layout, and no amount of matching a
 * specimen catches them.
 *
 * Writes to public/__preview/ (git-ignored). Any register rows it creates
 * are deleted before it exits. Local tooling.
 */

import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { PrismaClient } from '@prisma/client'
import React from 'react'
import QRCode from 'qrcode'
import { renderToStaticMarkup } from 'react-dom/server'

import { DegreeCertificate } from '../src/components/documents/DegreeCertificate'
import { MigrationCertificate } from '../src/components/documents/MigrationCertificate'
import { ProvisionalCertificate } from '../src/components/documents/ProvisionalCertificate'
import { StatementOfMarks } from '../src/components/documents/StatementOfMarks'
import {
  buildDegree,
  buildMigration,
  buildProvisional,
  buildStatementOfMarks,
} from '../src/lib/documents/build'
import { newSerialNo } from '../src/lib/documents/format'
import { FONT_CSS } from './preview-overlay'

const db = new PrismaClient()
const OUT_DIR = join(process.cwd(), 'public', '__preview')

async function main() {
  const sheets: React.ReactElement[] = []
  const temporary: string[] = []

  // The result with the MOST subject rows and the longest names, because
  // that is the one that overflows if anything does.
  const results = await db.result.findMany({ where: { published: true } })
  const worst = results
    .map((r) => ({ r, weight: r.subjects.length + r.studentName.length }))
    .sort((a, b) => b.weight - a.weight)[0]?.r

  if (worst) {
    const doc = await buildStatementOfMarks(worst.id)
    if (doc) {
      const qrSvg = doc.verifyUrl
        ? await QRCode.toString(doc.verifyUrl, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' })
        : null
      sheets.push(<StatementOfMarks key="m" doc={doc} qrSvg={qrSvg} />)
    }
  }

  const cert = await db.certificate.findFirst({ orderBy: { issuedOn: 'desc' } })
  if (cert) {
    const doc = await buildDegree(cert.id)
    if (doc) sheets.push(<DegreeCertificate key="d" doc={doc} />)
  }

  const student = await db.student.findFirst({
    where: { status: { not: 'WITHDRAWN' } },
    orderBy: { fullName: 'desc' },
  })
  if (student) {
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
          issuedByEmail: 'render-live@local',
        },
      })
      temporary.push(row.id)
      if (kind === 'MIGRATION') {
        const doc = await buildMigration(row.id)
        if (doc) sheets.push(<MigrationCertificate key="g" doc={doc} />)
      } else {
        const doc = await buildProvisional(row.id)
        if (doc) sheets.push(<ProvisionalCertificate key="p" doc={doc} />)
      }
    }
  }

  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>JNU documents — live data</title>
<style>${FONT_CSS}
.jnu-doc { outline: 1px solid #c33; }
</style></head>
<body>${sheets.map((s) => renderToStaticMarkup(s)).join('\n')}</body></html>`

  if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true })
  writeFileSync(join(OUT_DIR, 'live.html'), html, 'utf8')
  console.log(`wrote ${join(OUT_DIR, 'live.html')} — ${sheets.length} sheet(s) from real records`)

  if (temporary.length) {
    await db.issuedDocument.deleteMany({ where: { id: { in: temporary } } })
    console.log(`cleaned up ${temporary.length} temporary register row(s)`)
  }
  await db.$disconnect()
  process.exit(0)
}

main().catch(async (e) => {
  console.error(e)
  await db.$disconnect()
  process.exit(1)
})
