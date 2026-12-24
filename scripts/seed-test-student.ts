/**
 * Seeds one test candidate complete enough to print all four documents.
 *
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/seed-test-student.ts
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/seed-test-student.ts --remove
 *
 * Run it on the server, where the production database lives. It writes:
 *
 *   Student      one row, roll TEST001
 *   Result       six published semesters, so both the first-semester sheet
 *                and the final one (which carries the summary strip of every
 *                semester) have something to print
 *   Certificate  one VERIFIED entry, which is what the degree prints from
 *
 * It deliberately does NOT write migration or provisional rows. Those two
 * are created by the act of issuing them in Admin -> Issue documents, which
 * is the thing being tested; pre-creating them would skip it.
 *
 * ---------------------------------------------------------------------------
 * This data is reachable from the PUBLIC verification pages.
 * ---------------------------------------------------------------------------
 * A Certificate row with status VERIFIED is what /verify/certificate/ answers
 * against, and a published Result is what /verify/marksheet/ answers against.
 * So for as long as this row exists, a stranger who guesses or is shown the
 * serial can have the university confirm a degree that nobody earned. That
 * is why the candidate is named TEST CANDIDATE -- DO NOT ISSUE and carries a
 * roll number no real student can have: anybody reading a verification result
 * sees immediately that it is not a graduate.
 *
 * Remove it when the checking is done:
 *
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/seed-test-student.ts --remove
 *
 * --remove also deletes any migration or provisional certificates issued
 * against the roll number in the course of testing, so the register is left
 * exactly as it was found.
 */
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

import { SERIAL_ALPHABET, SERIAL_LENGTH, parseSerial } from '../src/lib/marksheet'

const db = new PrismaClient()

const ROLL = 'TEST001'
const ENROLL = 'TEST001E'
const NAME = 'TEST CANDIDATE -- DO NOT ISSUE'
const PROGRAMME = 'BACHELOR OF COMPUTER APPLICATIONS'

type Sub = {
  code: string
  name: string
  max: number
  obtained: number
  grade: string
  theory?: number
  practical?: number
  credits?: number
}

function gradeFor(pct: number): string {
  if (pct >= 90) return 'A+'
  if (pct >= 80) return 'A'
  if (pct >= 70) return 'B+'
  if (pct >= 60) return 'B'
  if (pct >= 50) return 'C'
  if (pct >= 40) return 'D'
  return 'F'
}

function sub(code: string, name: string, obtained: number, max = 100, practical?: number): Sub {
  return {
    code,
    name,
    max,
    obtained,
    grade: gradeFor((obtained / max) * 100),
    credits: max === 50 ? 2 : 4,
    ...(practical !== undefined ? { theory: obtained - practical, practical } : {}),
  }
}

/**
 * Six semesters of a BCA. The paper names are long on purpose -- a short
 * name tells you nothing about whether the column is wide enough.
 */
const SEMESTERS: { semester: string; session: string; subjects: Sub[] }[] = [
  {
    semester: 'Semester 1',
    session: 'DECEMBER-2023',
    subjects: [
      sub('BCA101', 'Fundamentals of Information Technology', 72),
      sub('BCA102', 'Programming Principles & Algorithms', 68),
      sub('BCA103', 'Business Communication & Soft Skills', 75),
      sub('BCA104', 'Discrete Mathematical Structures', 61),
      sub('BCA105', 'Principles of Management & Organisation', 70),
      sub('BCA106', 'Information Technology Laboratory', 42, 50),
    ],
  },
  {
    semester: 'Semester 2',
    session: 'JUNE-2024',
    subjects: [
      sub('BCA201', 'Object Oriented Programming using C++', 74, 100, 22),
      sub('BCA202', 'Data Structures & File Organisation', 66),
      sub('BCA203', 'Computer Organisation & Architecture', 71),
      sub('BCA204', 'Financial Accounting & Management', 63),
      sub('BCA205', 'Numerical & Statistical Methods', 69),
      sub('BCA206', 'Data Structures Laboratory', 44, 50),
    ],
  },
  {
    semester: 'Semester 3',
    session: 'DECEMBER-2024',
    subjects: [
      sub('BCA301', 'Database Management Systems', 81, 100, 24),
      sub('BCA302', 'Operating Systems Concepts', 70),
      sub('BCA303', 'Software Engineering & Project Management', 73),
      sub('BCA304', 'Computer Networks & Data Communication', 65),
      sub('BCA305', 'Environmental Studies & Human Values', 77),
      sub('BCA306', 'Database Management Laboratory', 45, 50),
    ],
  },
  {
    semester: 'Semester 4',
    session: 'JUNE-2025',
    subjects: [
      sub('BCA401', 'Design & Analysis of Algorithms', 78),
      sub('BCA402', 'Java Programming & Internet Applications', 72, 100, 21),
      sub('BCA403', 'Web Technologies & Internet Programming', 80),
      sub('BCA404', 'Optimisation Techniques & Operations Research', 64),
      sub('BCA405', 'Computer Graphics & Multimedia Systems', 69),
      sub('BCA406', 'Java Programming Laboratory', 46, 50),
    ],
  },
  {
    semester: 'Semester 5',
    session: 'DECEMBER-2025',
    subjects: [
      sub('BCA501', 'Dot Net Framework & C# Programming', 76, 100, 23),
      sub('BCA502', 'Python Programming & Data Handling', 84),
      sub('BCA503', 'Information Security & Cyber Law', 71),
      sub('BCA504', 'Artificial Intelligence & Expert Systems', 67),
      sub('BCA505', 'Enterprise Resource Planning Concepts', 73),
      sub('BCA506', 'Python Programming Laboratory', 47, 50),
    ],
  },
  {
    semester: 'Semester 6',
    session: 'JUNE-2026',
    subjects: [
      sub('BCA601', 'Mobile Application Development', 79, 100, 24),
      sub('BCA602', 'Cloud Computing & Virtualisation', 74),
      sub('BCA603', 'Data Mining & Business Intelligence', 70),
      sub('BCA604', 'Professional Ethics & Entrepreneurship', 82),
      sub('BCA605', 'Major Project Work & Viva Voce', 88, 100, 40),
      sub('BCA606', 'Mobile Application Laboratory', 46, 50),
    ],
  },
]

function totals(subjects: Sub[]) {
  const obtained = subjects.reduce((s, x) => s + x.obtained, 0)
  const max = subjects.reduce((s, x) => s + x.max, 0)
  const sgpa = Math.min(10, Math.round(((obtained / max) * 100 / 9.5) * 100) / 100)
  return { obtained, max, sgpa }
}

/**
 * A verification token, drawn from the project's own alphabet.
 *
 * This used to use a hand-written alphabet that looked similar and was not:
 * it included L, U and V and left out 0 and 1, where SERIAL_ALPHABET is
 * Crockford base32 and excludes I, L, O and U precisely so a serial read
 * off paper cannot be mistyped. Half the seeded tokens were therefore
 * rejected by parseSerial() and their QR codes verified as "not found" --
 * a fault in the test data that looked exactly like a fault in the site.
 *
 * Which is the point of importing it rather than retyping it. Test data
 * that differs from real data hides the bugs real data would have found,
 * and invents ones it does not have.
 */
function token(): string {
  let out = ''
  for (let i = 0; i < SERIAL_LENGTH; i++) {
    out += SERIAL_ALPHABET[Math.floor(Math.random() * SERIAL_ALPHABET.length)]
  }
  return out
}

async function remove() {
  const student = await db.student.findUnique({ where: { rollNo: ROLL } })
  const [docs, certs, results] = await Promise.all([
    db.issuedDocument.deleteMany({ where: { rollNo: ROLL } }),
    db.certificate.deleteMany({ where: { rollNo: ROLL } }),
    db.result.deleteMany({ where: { rollNo: ROLL } }),
  ])
  if (student) await db.student.delete({ where: { id: student.id } })
  console.log(`removed: ${student ? 1 : 0} student, ${results.count} results, ` +
    `${certs.count} certificates, ${docs.count} issued documents`)
}

async function seed() {
  const student = await db.student.upsert({
    where: { rollNo: ROLL },
    update: { fullName: NAME, programme: PROGRAMME, status: 'GRADUATED' },
    create: {
      rollNo: ROLL,
      enrollmentNo: ENROLL,
      fullName: NAME,
      fatherName: 'TEST FATHER NAME',
      motherName: 'TEST MOTHER NAME',
      dob: '2004-07-15',
      programme: PROGRAMME,
      status: 'GRADUATED',
      district: 'Jodhpur',
      state: 'Rajasthan',
    },
  })

  for (const s of SEMESTERS) {
    const t = totals(s.subjects)
    await db.result.upsert({
      where: {
        rollNo_semester_examSession: {
          rollNo: ROLL,
          semester: s.semester,
          examSession: s.session,
        },
      },
      update: {
        subjects: JSON.stringify(s.subjects),
        marksObtained: t.obtained,
        marksMax: t.max,
        sgpa: t.sgpa,
        published: true,
        publishedAt: new Date(),
        studentId: student.id,
      },
      create: {
        rollNo: ROLL,
        studentName: NAME,
        programme: PROGRAMME,
        semester: s.semester,
        examSession: s.session,
        attempt: 1,
        theoryMax: 100,
        theoryMin: 36,
        practicalMax: 50,
        practicalMin: 18,
        subjects: JSON.stringify(s.subjects),
        marksObtained: t.obtained,
        marksMax: t.max,
        sgpa: t.sgpa,
        status: 'PASS',
        published: true,
        publishedAt: new Date(),
        verifyToken: token(),
        studentId: student.id,
      },
    })
  }

  /*
   * Clear any token an earlier run wrote with the wrong alphabet. Null is
   * the self-healing state: ensureVerifyTokens() issues a fresh, valid one
   * the next time the sheet is read.
   */
  for (const row of await db.result.findMany({
    where: { rollNo: ROLL, verifyToken: { not: null } },
    select: { id: true, verifyToken: true },
  })) {
    if (!parseSerial(row.verifyToken ?? '')) {
      await db.result.update({ where: { id: row.id }, data: { verifyToken: null } })
      console.log(`  cleared an invalid token on ${row.id} — it will be reissued on first read`)
    }
  }

  const all = SEMESTERS.flatMap((s) => s.subjects)
  const grand = totals(all)
  const pct = (grand.obtained / grand.max) * 100

  await db.certificate.upsert({
    where: { certificateNo: 'TEST/BCA/2026/0001' },
    update: { studentName: NAME, programme: PROGRAMME, rollNo: ROLL, studentId: student.id },
    create: {
      certificateNo: 'TEST/BCA/2026/0001',
      studentName: NAME,
      programme: PROGRAMME,
      awardYear: 2026,
      enrollmentNo: ENROLL,
      division: pct >= 60 ? 'FIRST' : pct >= 45 ? 'SECOND' : 'THIRD',
      status: 'VERIFIED',
      rollNo: ROLL,
      studentId: student.id,
      verifyToken: token(),
    },
  })

  console.log(`seeded ${ROLL} — ${SEMESTERS.length} published semesters, 1 certificate`)
  console.log(`aggregate ${grand.obtained}/${grand.max} = ${pct.toFixed(2)}%`)
  console.log('')
  console.log('Admin -> Issue documents, search the roll number:')
  console.log(`  ${ROLL}`)
  console.log('Migration and provisional are created there; they are not seeded.')
}

async function main() {
  if (process.argv.includes('--remove')) await remove()
  else await seed()
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => db.$disconnect())
