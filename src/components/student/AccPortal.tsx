'use client'

import { useCallback, useEffect, useState } from 'react'

import {
  accChangePassword,
  accSignIn,
  accSignOut,
  getAccMe,
  type AccMe,
} from '@/lib/store'

import { AccApplicationForm } from './AccApplicationForm'
import type { ProgrammeOption } from './AdmissionForm'

/**
 * The consultancy screen: sign-in, then the agent's own desk.
 *
 * One component for both states, as the student portal does — a consultancy
 * already signed in and following an "ACC Login" link should land on their
 * dashboard, not on a form they do not need.
 *
 * What an account can do here is the whole of what an account can do: submit
 * a candidate, and read back the candidates it has submitted. There is no
 * route from this session into the admin panel, and the list is scoped to
 * the signed-in id by the server, not by this page — an agent cannot see
 * another agent's candidates, nor the university's direct applicants.
 */

type View = { kind: 'loading' } | { kind: 'signed-out' } | { kind: 'in'; me: AccMe }

export function AccPortal({ programmes }: { programmes: ProgrammeOption[] }) {
  const [view, setView] = useState<View>({ kind: 'loading' })
  const [page, setPage] = useState(1)

  const load = useCallback(async (p: number) => {
    const me = await getAccMe(p)
    setView(me.account ? { kind: 'in', me } : { kind: 'signed-out' })
  }, [])

  useEffect(() => {
    void load(page)
  }, [load, page])

  if (view.kind === 'loading') {
    return (
      <div className="panel">
        <div className="panel-body">
          <p className="m-0 text-[13px] text-muted">Checking…</p>
        </div>
      </div>
    )
  }

  if (view.kind === 'signed-out') {
    return <SignIn onDone={() => void load(1)} />
  }

  return (
    <Desk
      me={view.me}
      programmes={programmes}
      page={page}
      onPage={setPage}
      onRefresh={() => void load(page)}
      onSignedOut={() => setView({ kind: 'signed-out' })}
    />
  )
}

/* --------------------------------------------------------- sign in --- */

function SignIn({ onDone }: { onDone: () => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const res = await accSignIn(username, password)
    setBusy(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    onDone()
  }

  return (
    <form onSubmit={submit} className="panel max-w-[460px]">
      <h2 className="panel-head m-0">Consultancy sign in</h2>
      <div className="panel-body">
        <div className="mb-3">
          <label htmlFor="acc-user" className="mb-1.5 block text-[13px] font-semibold text-jnu-800">
            Login id
          </label>
          <input
            id="acc-user"
            name="username"
            autoComplete="username"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full rounded border border-hair px-3 py-2 text-[14px] focus:border-jnu-400"
          />
        </div>
        <div className="mb-3">
          <label htmlFor="acc-pw" className="mb-1.5 block text-[13px] font-semibold text-jnu-800">
            Password
          </label>
          <input
            id="acc-pw"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded border border-hair px-3 py-2 text-[14px] focus:border-jnu-400"
          />
        </div>

        {error ? (
          <p
            role="alert"
            className="m-0 mb-3 rounded border border-[#a8322b] bg-[#fdf4f3] px-3 py-2 text-[13px] text-[#a8322b]"
          >
            {error}
          </p>
        ) : null}

        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>

        <p className="m-0 mt-4 text-xs text-muted">
          Accounts are issued by the university. If you do not have one, or have forgotten the
          password, contact the admissions office — there is no self-service reset, because
          these accounts carry no email address to send one to.
        </p>
      </div>
    </form>
  )
}

/* ------------------------------------------------------------ desk --- */

function Desk({
  me,
  programmes,
  page,
  onPage,
  onRefresh,
  onSignedOut,
}: {
  me: AccMe
  programmes: ProgrammeOption[]
  page: number
  onPage: (p: number) => void
  onRefresh: () => void
  onSignedOut: () => void
}) {
  const account = me.account!
  const rows = me.applications ?? []
  const total = me.total ?? 0
  const pageSize = me.pageSize ?? 25
  const counts = me.counts ?? {}
  const pages = Math.max(1, Math.ceil(total / pageSize))

  return (
    <div className="space-y-6">
      <div className="panel">
        <div className="panel-body flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="m-0 text-[15px] font-semibold text-jnu-800">{account.name}</p>
            <p className="m-0 text-[12px] text-muted">
              Signed in as <span className="tnum">{account.username}</span>
              {account.location ? ` · ${account.location}` : ''}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={async () => {
              await accSignOut()
              onSignedOut()
            }}
          >
            Sign out
          </button>
        </div>
      </div>

      {account.mustChangePassword ? <ChangePassword onDone={onRefresh} /> : null}

      {/* The one number the agent is here for, and what became of the rest. */}
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="Candidates added" value={total} big />
        <Stat label="Accepted" value={counts.ACCEPTED ?? 0} />
        <Stat label="Under review" value={(counts.SUBMITTED ?? 0) + (counts.UNDER_REVIEW ?? 0)} />
        <Stat label="Not accepted" value={counts.REJECTED ?? 0} />
      </div>

      <section aria-labelledby="acc-add">
        <h2 id="acc-add" className="rule-heading">
          Add a candidate
        </h2>
        <AccApplicationForm programmes={programmes} onSubmitted={onRefresh} />
      </section>

      <section aria-labelledby="acc-list">
        <h2 id="acc-list" className="rule-heading">
          Candidates you have added
        </h2>
        <div className="panel">
          <div className="panel-body">
            {rows.length === 0 ? (
              <p className="m-0 text-[13px] text-muted">
                Nothing yet. Candidates you submit will be listed here with the university&rsquo;s
                decision on each.
              </p>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-[13px]">
                    <thead>
                      <tr className="text-left">
                        {['Application no.', 'Candidate', 'Course', 'Fee', 'Sent', 'Stage'].map(
                          (h) => (
                            <th key={h} className="border-b border-hair px-3 py-2 font-semibold">
                              {h}
                            </th>
                          )
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.id}>
                          <td className="tnum whitespace-nowrap border-b border-hair px-3 py-2">
                            {r.applicationNo}
                          </td>
                          <td className="border-b border-hair px-3 py-2 font-semibold">
                            {r.fullName}
                          </td>
                          <td className="border-b border-hair px-3 py-2 text-[12px]">
                            {r.programme}
                          </td>
                          <td className="tnum border-b border-hair px-3 py-2 text-[12px]">
                            {r.courseFee !== null ? `₹${r.courseFee.toLocaleString('en-IN')}` : '—'}
                          </td>
                          <td className="tnum whitespace-nowrap border-b border-hair px-3 py-2 text-[12px]">
                            {r.createdAt.slice(0, 10)}
                          </td>
                          <td className="border-b border-hair px-3 py-2 text-[12px]">
                            {r.status.replace(/_/g, ' ').toLowerCase()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {pages > 1 ? (
                  <div className="mt-3 flex items-center gap-3 text-[13px]">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={page <= 1}
                      onClick={() => onPage(page - 1)}
                    >
                      Previous
                    </button>
                    <span className="text-muted">
                      Page {page} of {pages}
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={page >= pages}
                      onClick={() => onPage(page + 1)}
                    >
                      Next
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}

function Stat({ label, value, big = false }: { label: string; value: number; big?: boolean }) {
  return (
    <div className="panel">
      <div className="panel-body">
        <p className="m-0 text-[12px] uppercase tracking-wide text-muted">{label}</p>
        <p
          className={`tnum m-0 font-semibold text-jnu-800 ${big ? 'text-[34px] leading-tight' : 'text-[22px]'}`}
        >
          {value}
        </p>
      </div>
    </div>
  )
}

/**
 * Shown until the password the office issued has been replaced. It does not
 * block the rest of the screen: an agent with a candidate in front of them
 * should not be stopped from submitting, and the account is no less theirs
 * for the password being temporary.
 */
function ChangePassword({ onDone }: { onDone: () => void }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  return (
    <form
      className="panel border-l-[3px] border-l-[#9a6a10]"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        const res = await accChangePassword(current, next)
        setBusy(false)
        if (!res.ok) {
          setMsg({ tone: 'err', text: res.error })
          return
        }
        setMsg({ tone: 'ok', text: 'Password changed.' })
        setCurrent('')
        setNext('')
        onDone()
      }}
    >
      <h2 className="panel-head m-0">Choose your own password</h2>
      <div className="panel-body">
        <p className="m-0 mb-3 text-[13px] text-muted">
          You are using the password the university issued. Replace it with one only you know.
        </p>
        <div className="flex flex-wrap gap-3">
          <input
            type="password"
            autoComplete="current-password"
            placeholder="Current password"
            required
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            className="w-full max-w-[220px] rounded border border-hair px-3 py-2 text-[14px] focus:border-jnu-400"
          />
          <input
            type="password"
            autoComplete="new-password"
            placeholder="New password"
            required
            minLength={10}
            value={next}
            onChange={(e) => setNext(e.target.value)}
            className="w-full max-w-[220px] rounded border border-hair px-3 py-2 text-[14px] focus:border-jnu-400"
          />
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : 'Change password'}
          </button>
        </div>
        {msg ? (
          <p
            role="alert"
            className={`m-0 mt-3 text-[13px] ${msg.tone === 'ok' ? 'text-[#2c6549]' : 'text-[#a8322b]'}`}
          >
            {msg.text}
          </p>
        ) : null}
      </div>
    </form>
  )
}
