'use client'

import { useRef, useState } from 'react'

import { INDIAN_STATES, RAJASTHAN_DISTRICTS } from '@/content/india'
import { useSite } from '@/components/site/SiteProvider'
import { submitApplication } from '@/lib/store'

import { Field, FileField, Section, Text } from './form-fields'
import type { ProgrammeOption } from './AdmissionForm'

/**
 * The consultancy's candidate form.
 *
 * Writes to the same table and the same endpoint as the candidate's own form
 * at /admission/process/, so the admissions office works one queue rather
 * than two. The hidden `source` field is what tells them apart; a submission
 * carrying a consultancy name is shown as such in the admin list.
 *
 * It asks for less than the candidate's form, and deliberately. A consultancy
 * fills this in from whatever documents were handed over, often without the
 * candidate present, so only what identifies a person is required: name,
 * parents' names, date of birth, a number to ring, the course, and the
 * Aadhaar scan. The office would rather have the application with gaps than
 * not have it. The server enforces the same split — see REQUIRED_ACC in
 * api/applications; nothing here is trusted.
 *
 * On Aadhaar, exactly as the other form: the LAST FOUR DIGITS only, never the
 * full twelve. UIDAI requires masking for anyone who is not an authorised
 * authentication agency, and under the DPDP Act 2023 holding more than the
 * purpose needs is a liability, not an asset.
 *
 * Note this form is open — anyone can reach it. The consultancy's own details
 * are therefore a claim, not proof of who sent the application, and the admin
 * screen says so. If that attribution ever has to be trusted, consultancies
 * need real accounts, which is a different piece of work.
 */

type Status =
  | { kind: 'editing' }
  | { kind: 'submitting' }
  | { kind: 'done'; applicationNo: string | null }
  | { kind: 'error'; message: string }

export function AccApplicationForm({ programmes }: { programmes: ProgrammeOption[] }) {
  const { site } = useSite()
  const formRef = useRef<HTMLFormElement>(null)
  const [status, setStatus] = useState<Status>({ kind: 'editing' })
  const [state, setState] = useState('Rajasthan')

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setStatus({ kind: 'submitting' })
    const res = await submitApplication(form)
    if (!res.ok) {
      // Keep what was typed: re-keying twenty fields over one bad value is
      // how a submission gets abandoned half-finished.
      setStatus({ kind: 'error', message: res.error })
      return
    }
    setStatus({ kind: 'done', applicationNo: res.applicationNo })
    formRef.current?.reset()
  }

  if (status.kind === 'done') {
    return (
      <div className="panel border-l-[3px] border-l-[#2c6549]">
        <h2 className="panel-head m-0">Candidate submitted</h2>
        <div className="panel-body">
          {status.applicationNo ? (
            <p className="m-0 mb-3 text-[14px]">
              The application number is{' '}
              <span className="tnum font-semibold text-jnu-800">{status.applicationNo}</span>.
              Give it to the candidate and keep a record of it — it is what the admissions
              office will refer to.
            </p>
          ) : null}
          <p className="m-0 text-[13.5px] text-muted">
            The admissions office will contact the candidate on the number given. No payment
            should ever be taken outside the published fee structure; if anyone asks for money
            to progress an application, report it to{' '}
            <a href={`mailto:${site.email}`}>{site.email}</a>.
          </p>
          <p className="m-0 mt-4">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setStatus({ kind: 'editing' })}
            >
              Submit another candidate
            </button>
          </p>
        </div>
      </div>
    )
  }

  const busy = status.kind === 'submitting'

  return (
    <form ref={formRef} onSubmit={onSubmit} className="panel">
      <h2 className="panel-head m-0">Candidate Submission</h2>
      <div className="panel-body">
        {/* Which form this is. The server reads it to pick the required set. */}
        <input type="hidden" name="source" value="acc" />

        {/* Honeypot. Hidden from people, irresistible to bots. */}
        <div aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 overflow-hidden">
          <label htmlFor="company">Company</label>
          <input id="company" name="company" type="text" tabIndex={-1} autoComplete="off" />
        </div>

        <Section title="Candidate">
          <Text name="fullName" label="Candidate name" required maxLength={120} />
          <Text name="fatherName" label="Father's name" required maxLength={120} />
          <Text name="motherName" label="Mother's name" required maxLength={120} />
          <Field name="dob" label="Date of birth" required>
            <input
              id="dob"
              name="dob"
              type="date"
              required
              max={new Date().toISOString().slice(0, 10)}
              className="tnum w-full rounded border border-hair px-3 py-2 text-[14px] focus:border-jnu-400"
            />
          </Field>
        </Section>

        <Section title="Contact">
          <Field name="mobile" label="Contact number" required>
            <input
              id="mobile"
              name="mobile"
              type="tel"
              required
              inputMode="numeric"
              pattern="(\+91|0)?[6-9][0-9]{9}"
              placeholder="9876543210"
              className="tnum w-full rounded border border-hair px-3 py-2 text-[14px] focus:border-jnu-400"
            />
          </Field>
          <Field name="email" label="Email address">
            <input
              id="email"
              name="email"
              type="email"
              maxLength={160}
              className="w-full rounded border border-hair px-3 py-2 text-[14px] focus:border-jnu-400"
            />
          </Field>
        </Section>

        <Section title="Address">
          <Field name="state" label="State / Union territory">
            <select
              id="state"
              name="state"
              value={state}
              onChange={(e) => setState(e.target.value)}
              className="w-full rounded border border-hair bg-white px-3 py-2 text-[14px] focus:border-jnu-400"
            >
              {INDIAN_STATES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>

          <Field name="district" label="District">
            <input
              id="district"
              name="district"
              type="text"
              maxLength={80}
              // Suggestions, not a closed list: India has 780+ districts and
              // states reorganise them, so a fixed dropdown would eventually
              // block a real address.
              list={state === 'Rajasthan' ? 'acc-rajasthan-districts' : undefined}
              className="w-full rounded border border-hair px-3 py-2 text-[14px] focus:border-jnu-400"
            />
            {state === 'Rajasthan' ? (
              <datalist id="acc-rajasthan-districts">
                {RAJASTHAN_DISTRICTS.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            ) : null}
          </Field>

          <Field name="address" label="Full address" full>
            <textarea
              id="address"
              name="address"
              rows={3}
              maxLength={500}
              placeholder="House / street, locality, city or village"
              className="w-full rounded border border-hair px-3 py-2 text-[14px] focus:border-jnu-400"
            />
          </Field>

          <Field name="pincode" label="PIN code">
            <input
              id="pincode"
              name="pincode"
              type="text"
              inputMode="numeric"
              pattern="[1-9][0-9]{5}"
              maxLength={6}
              placeholder="342003"
              className="tnum w-full rounded border border-hair px-3 py-2 text-[14px] focus:border-jnu-400"
            />
          </Field>
        </Section>

        <Section title="Course">
          <Field name="programme" label="Course" required full>
            <select
              id="programme"
              name="programme"
              required
              defaultValue=""
              className="w-full rounded border border-hair bg-white px-3 py-2 text-[14px] focus:border-jnu-400"
            >
              <option value="" disabled>
                Select a course…
              </option>
              {programmes.map((f) => (
                <optgroup key={f.faculty} label={f.faculty}>
                  {f.programmes.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name} ({p.award})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>

          <Field name="courseFee" label="Course fee quoted">
            <input
              id="courseFee"
              name="courseFee"
              type="text"
              inputMode="numeric"
              placeholder="45000"
              maxLength={12}
              className="tnum w-full rounded border border-hair px-3 py-2 text-[14px] focus:border-jnu-400"
            />
            <p className="m-0 mt-1.5 text-xs text-muted">
              In rupees, as quoted to the candidate. Leave blank if not yet agreed.
            </p>
          </Field>
        </Section>

        <Section title="Qualification">
          <Text
            name="qualification"
            label="Qualification"
            maxLength={120}
            placeholder="e.g. 10+2 Science, B.Sc"
          />
          <Field name="qualificationYear" label="Year of qualification">
            <input
              id="qualificationYear"
              name="qualificationYear"
              type="number"
              inputMode="numeric"
              min={1950}
              max={new Date().getFullYear()}
              className="tnum w-full rounded border border-hair px-3 py-2 text-[14px] focus:border-jnu-400"
            />
          </Field>
        </Section>

        <Section title="Documents">
          <FileField
            name="aadhaar"
            label="Aadhaar card"
            required
            accept="image/jpeg,image/png,application/pdf"
            hint="JPG, PNG or PDF, up to 5 MB. Please upload a masked Aadhaar."
          />
          <Field name="aadhaarLast4" label="Aadhaar — last 4 digits only">
            <input
              id="aadhaarLast4"
              name="aadhaarLast4"
              type="text"
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              placeholder="1234"
              className="tnum w-full max-w-[120px] rounded border border-hair px-3 py-2 text-[14px] focus:border-jnu-400"
            />
            <p className="m-0 mt-1.5 text-xs text-muted">
              Do not enter the full 12-digit number. The university does not store it.
            </p>
          </Field>
          <FileField
            name="qualificationDoc"
            label="College certificate"
            accept="image/jpeg,image/png,application/pdf"
            hint="Optional at this stage. JPG, PNG or PDF, up to 5 MB."
          />
        </Section>

        <Section title="Consultancy">
          <Text name="consultancyName" label="Consultancy name" maxLength={160} />
          <Text
            name="consultancyContact"
            label="Consultancy contact"
            maxLength={40}
            placeholder="Phone number"
          />
          <Text
            name="consultancyLocation"
            label="Consultancy location"
            maxLength={120}
            placeholder="City or town"
          />
          <Text name="consultancyAddress" label="Consultancy address" maxLength={300} />
        </Section>

        <p className="m-0 mt-6 rounded border border-hair bg-shell px-3 py-2 text-xs text-muted">
          The documents uploaded here are stored for processing this application and are
          visible only to admissions staff. See the <a href="/privacy/">privacy notice</a>.
          Submit a candidate&rsquo;s Aadhaar only with their knowledge and consent. Submitting
          this form does not by itself constitute admission or an offer of a place.
        </p>

        {status.kind === 'error' ? (
          <p
            role="alert"
            className="m-0 mt-4 rounded border border-[#a8322b] bg-[#fdf4f3] px-3 py-2 text-[13px] text-[#a8322b]"
          >
            {status.message}
          </p>
        ) : null}

        <p className="m-0 mt-5">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Submitting…' : 'Submit candidate'}
          </button>
        </p>
      </div>
    </form>
  )
}
