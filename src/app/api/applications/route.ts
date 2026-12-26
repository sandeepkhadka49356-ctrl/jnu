import { db } from '@/lib/db'
import { ok, fail, handleError } from '@/lib/api'
import { requireStaff } from '@/lib/auth'
import { requirePermission } from '@/lib/admin-route'
import { clientIp, rateLimit } from '@/lib/ratelimit'
import { normaliseDob } from '@/lib/student-auth'
import { removeUpload, storeUpload, type UploadKind } from '@/lib/storage'
import { isEmail, isIndianState, isPincode, normaliseMobile } from '@/lib/validate'
import { getAllProgrammeNames } from '@/lib/content'
import { getAccSession } from '@/lib/acc-auth'

export const dynamic = 'force-dynamic'

/** GET /api/applications — staff only. */
const PAGE_SIZE = 25

/** GET /api/applications?q=&status=&page= — the admissions queue, newest first. */
export async function GET(req: Request) {
  try {
    await requirePermission('applications.manage')
    const url = new URL(req.url)
    const q = (url.searchParams.get('q') ?? '').trim()
    const status = url.searchParams.get('status') ?? ''
    // acc = the consultancy form, direct = the candidate's own.
    const source = url.searchParams.get('source') ?? ''
    const page = Math.max(1, Number.parseInt(url.searchParams.get('page') ?? '1', 10) || 1)

    const where = {
      ...(status ? { status } : {}),
      ...(source === 'acc'
        ? { source: 'ACC' }
        : source === 'direct'
          ? { source: 'DIRECT' }
          : {}),
      ...(q
        ? {
            OR: [
              { applicationNo: { contains: q.toUpperCase() } },
              { fullName: { contains: q } },
              { mobile: { contains: q } },
              { email: { contains: q } },
              { consultancyName: { contains: q } },
            ],
          }
        : {}),
    }

    const [rows, total] = await Promise.all([
      db.application.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        applicationNo: true,
        fullName: true,
        fatherName: true,
        motherName: true,
        dob: true,
        mobile: true,
        email: true,
        state: true,
        district: true,
        address: true,
        pincode: true,
        programme: true,
        qualification: true,
        qualificationBoard: true,
        qualificationYear: true,
        qualificationPct: true,
        aadhaarLast4: true,
        source: true,
        courseFee: true,
        consultancyName: true,
        consultancyAddress: true,
        consultancyLocation: true,
        consultancyContact: true,
        photoId: true,
        aadhaarId: true,
        qualificationDocId: true,
        status: true,
        remarks: true,
        createdAt: true,
      },
      }),
      db.application.count({ where }),
    ])
    return ok({ applications: rows, total, pageSize: PAGE_SIZE })
  } catch (e) {
    return handleError(e)
  }
}

/**
 * Thrown for any applicant-facing rejection.
 *
 * Every failure has to unwind through one place, because by the time the last
 * field is validated an Aadhaar scan may already be on disk. A bare
 * `return fail(...)` would leave it there — accumulating exactly the personal
 * data we should not be keeping, for an application that was never created.
 */
class ValidationError extends Error {}

function reject(message: string): never {
  throw new ValidationError(message)
}

/**
 * What each form must carry.
 *
 * Two forms write to this one table. The candidate's own form at
 * /admission/process/ asks for everything, because the candidate is sitting
 * there and can answer. The consultancy form at /acc/ is filled in by a
 * third party working from whatever documents the candidate handed over, so
 * it insists only on what identifies a person and lets the rest follow — an
 * office would rather have the application with gaps than not have it.
 *
 * Anything omitted is stored as an empty string, not a null: these columns
 * were `String` before the consultancy form existed and widening them would
 * touch every reader for no gain. The admin screen prints an em dash.
 */
const REQUIRED_DIRECT = [
  'fullName',
  'fatherName',
  'motherName',
  'mobile',
  'email',
  'state',
  'district',
  'address',
  'pincode',
  'programme',
  'qualification',
] as const

const REQUIRED_ACC = ['fullName', 'fatherName', 'motherName', 'mobile', 'programme'] as const

/**
 * POST /api/applications — the public admission form.
 *
 * multipart/form-data rather than JSON, because three documents come with it.
 * Files go through lib/storage, which sniffs magic numbers and writes outside
 * public/ — an Aadhaar scan under public/ would be published at a guessable
 * URL the instant it was written.
 *
 * On failure, any file already stored is removed before returning. Otherwise a
 * form rejected on its last field would leave orphaned Aadhaar scans on disk,
 * which is exactly the personal data we should not be accumulating.
 */
export async function POST(req: Request) {
  const stored: string[] = []

  try {
    const limit = await rateLimit('application', clientIp(req), 5, 60 * 60)
    if (!limit.allowed) {
      return fail('Too many applications from this connection. Please try again later.', 429)
    }

    let form: FormData
    try {
      form = await req.formData()
    } catch {
      reject('Could not read the submitted form.')
    }

    const text = (name: string) => (form.get(name) as string | null)?.trim() ?? ''

    // Honeypot — real users never see this field. Accept and drop silently;
    // telling a bot it was spotted only helps whoever wrote it adapt.
    if (text('company')) return ok({ ok: true, applicationNo: null }, 201)

    /*
     * Which form this is — and, for the consultancy form, who sent it.
     *
     * The consultancy is read from the session, never from the body. When
     * ACC was an open form these four fields were typed in, so the name on
     * an application was a claim; now it is the account the server
     * authenticated. A request marking itself 'acc' without a session is
     * refused rather than quietly filed as a direct application, because
     * silently relabelling someone's submission is worse than failing it.
     *
     * Anything but the exact marker is the candidate's own form, so a
     * missing or tampered value takes the stricter path, never the looser.
     */
    const viaConsultancy = text('source') === 'acc'
    const acc = viaConsultancy ? await getAccSession() : null
    if (viaConsultancy && !acc) {
      return fail('Sign in to submit a candidate.', 401)
    }
    const account = acc
      ? await db.accUser.findUnique({
          where: { id: acc.id },
          select: { id: true, name: true, contact: true, location: true, address: true },
        })
      : null

    for (const field of viaConsultancy ? REQUIRED_ACC : REQUIRED_DIRECT) {
      if (!text(field)) reject('Please complete every required field.')
    }

    const dob = normaliseDob(text('dob'))
    if (!dob) reject('Enter a valid date of birth.')

    // Optional on the consultancy form — but a value that IS given still has
    // to be a real one. A blank is a gap the office can chase; a malformed
    // address or PIN code is a record that looks complete and is not.
    const email = text('email')
    if (email ? !isEmail(email) : !viaConsultancy) reject('Enter a valid email address.')

    const mobile = normaliseMobile(text('mobile')) ?? reject('Enter a valid 10-digit mobile number.')

    const pincode = text('pincode')
    if (pincode ? !isPincode(pincode) : !viaConsultancy) reject('Enter a valid 6-digit PIN code.')

    const state = text('state')
    if (state ? !isIndianState(state) : !viaConsultancy) {
      reject('Select a state or union territory.')
    }

    /*
     * The fee quoted to the candidate. Digits only, after stripping the
     * rupee sign, commas and a trailing /- that people type without
     * thinking — rejecting "45,000" would be pedantry, not validation.
     */
    const feeRaw = text('courseFee').replace(/[₹,\s]|\/-$/g, '')
    const courseFee = feeRaw ? Number.parseInt(feeRaw, 10) : null
    if (feeRaw && (!Number.isFinite(courseFee) || courseFee! < 0 || courseFee! > 10_000_000)) {
      reject('Enter the course fee as a number of rupees.')
    }

    const programme = text('programme')
    if (!(await getAllProgrammeNames()).includes(programme)) {
      reject('Select a programme from the list.')
    }

    // Aadhaar: last four digits only, never the full number. UIDAI requires
    // masking for entities that are not authorised authentication agencies,
    // and under the DPDP Act 2023 holding more than is needed is a liability,
    // not an asset. Four digits is enough for the office to match an
    // applicant to the document they uploaded, which is all it is for.
    const aadhaarLast4Raw = text('aadhaarLast4').replace(/\D/g, '')
    if (aadhaarLast4Raw && !/^\d{4}$/.test(aadhaarLast4Raw)) {
      reject('Enter only the last four digits of the Aadhaar number.')
    }

    const year = Number.parseInt(text('qualificationYear'), 10)
    const pct = Number.parseFloat(text('qualificationPct'))
    const thisYear = new Date().getFullYear()
    if (text('qualificationYear') && (!Number.isFinite(year) || year < 1950 || year > thisYear)) {
      reject('Enter a valid year of passing.')
    }
    if (text('qualificationPct') && (!Number.isFinite(pct) || pct < 0 || pct > 100)) {
      reject('Enter a percentage between 0 and 100.')
    }

    /* ---- documents ---- */

    async function attach(
      field: string,
      kind: UploadKind,
      label: string,
      required: boolean
    ): Promise<string | null> {
      const file = form.get(field)
      if (!(file instanceof File) || file.size === 0) {
        if (required) reject(`Please attach your ${label}.`)
        return null
      }
      const res = await storeUpload(file, kind)
      if (!res.ok) reject(res.error)
      stored.push(res.id)
      return res.id
    }

    // The consultancy form asks for no photograph — a consultancy submitting
    // on a candidate's behalf rarely has one to hand, and the office takes
    // it at admission. The Aadhaar scan is required on both.
    const photoId = await attach('photo', 'PHOTO', 'passport photograph', !viaConsultancy)
    const aadhaarId = await attach('aadhaar', 'AADHAAR', 'Aadhaar card', true)
    const qualificationDocId = await attach(
      'qualificationDoc',
      'QUALIFICATION',
      viaConsultancy ? 'college certificate' : 'qualification certificate',
      false
    )

    /* ---- application number ---- */

    const prefix = `JNU/APP/${thisYear}/`
    const latest = await db.application.findFirst({
      where: { applicationNo: { startsWith: prefix } },
      orderBy: { applicationNo: 'desc' },
      select: { applicationNo: true },
    })
    const seq = latest ? Number.parseInt(latest.applicationNo.slice(prefix.length), 10) + 1 : 1
    const applicationNo = `${prefix}${String(Number.isFinite(seq) ? seq : 1).padStart(6, '0')}`

    const row = await db.application.create({
      data: {
        applicationNo,
        fullName: text('fullName').slice(0, 120),
        fatherName: text('fatherName').slice(0, 120),
        motherName: text('motherName').slice(0, 120),
        dob,
        mobile,
        email,
        state,
        district: text('district').slice(0, 80),
        address: text('address').slice(0, 500),
        pincode,
        programme,
        courseFee,
        source: viaConsultancy ? 'ACC' : 'DIRECT',
        accUserId: account?.id ?? null,
        // Copied from the account as it is now, not referenced: renaming a
        // consultancy next year must not rewrite what last year's
        // applications say arrived.
        consultancyName: account?.name ?? null,
        consultancyAddress: account?.address ?? null,
        consultancyLocation: account?.location ?? null,
        consultancyContact: account?.contact ?? null,
        qualification: text('qualification').slice(0, 120),
        qualificationBoard: text('qualificationBoard').slice(0, 120) || null,
        qualificationYear: Number.isFinite(year) ? year : null,
        qualificationPct: Number.isFinite(pct) ? pct : null,
        aadhaarLast4: aadhaarLast4Raw || null,
        photoId,
        aadhaarId,
        qualificationDocId,
      },
      select: { applicationNo: true },
    })

    return ok({ ok: true, applicationNo: row.applicationNo }, 201)
  } catch (e) {
    // Never leave uploaded personal data behind for a request that failed.
    await Promise.all(stored.map((id) => removeUpload(id)))
    if (e instanceof ValidationError) return fail(e.message)
    return handleError(e)
  }
}
