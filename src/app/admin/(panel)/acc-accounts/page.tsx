'use client'

import { useCallback, useEffect, useState } from 'react'

import { del, getJson, patchJson, postJson } from '@/lib/admin-client'
import {
  Button,
  Card,
  Empty,
  Field,
  Input,
  Loading,
  PageHeader,
  Pill,
  Row,
  StatusLine,
  Table,
  Td,
  useStatus,
} from '@/components/admin/ui'

/**
 * Consultancy (ACC) logins.
 *
 * These are outside parties, not staff: an account here reaches /acc/ and
 * nothing else — it can submit candidates and read back its own, and holds
 * no role in this panel. That is enforced by its being a separate table
 * with a separate session cookie, not by a permission that a later change
 * could widen.
 *
 * Passwords are set here and shown once, in the confirmation. There is no
 * email on these accounts to send a reset link to, so the office reads the
 * password to the agent and the account must change it at first sign-in.
 */

type Account = {
  id: string
  username: string
  name: string
  contact: string | null
  location: string | null
  address: string | null
  disabled: boolean
  mustChangePassword: boolean
  lastLoginAt: string | null
  createdAt: string
  submitted: number
}

const EMPTY = { username: '', name: '', password: '', contact: '', location: '', address: '' }

export default function Page() {
  const [rows, setRows] = useState<Account[] | null>(null)
  const [form, setForm] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const { status, show } = useStatus()

  const load = useCallback(async () => {
    const res = await getJson<{ accounts: Account[] }>('/api/admin/acc-users')
    if (res.ok) setRows(res.data.accounts)
    else show({ tone: 'error', text: res.error })
  }, [show])

  useEffect(() => {
    void load()
  }, [load])

  async function create(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const res = await postJson<{ account: { username: string } }>('/api/admin/acc-users', form)
    setBusy(false)
    if (!res.ok) {
      show({ tone: 'error', text: res.error })
      return
    }
    show({
      tone: 'ok',
      text: `Account ${res.data.account.username} created. Give the agent this password now — it cannot be shown again: ${form.password}`,
    })
    setForm(EMPTY)
    await load()
  }

  async function setDisabled(a: Account, disabled: boolean) {
    const res = await patchJson(`/api/admin/acc-users/${a.id}`, { disabled })
    if (!res.ok) {
      show({ tone: 'error', text: res.error })
      return
    }
    show({ tone: 'ok', text: `${a.username} ${disabled ? 'disabled' : 're-enabled'}.` })
    await load()
  }

  async function resetPassword(a: Account) {
    const password = window.prompt(
      `New password for ${a.username} (${a.name}).\n\n` +
        `At least 10 characters. It is shown only here, and ${a.username} must change it at ` +
        `the next sign-in.`
    )
    if (password === null) return
    const res = await patchJson(`/api/admin/acc-users/${a.id}`, { password })
    if (!res.ok) {
      show({ tone: 'error', text: res.error })
      return
    }
    show({ tone: 'ok', text: `Password for ${a.username} reset. Give it to them now.` })
    await load()
  }

  async function remove(a: Account) {
    if (
      !window.confirm(
        `Delete the account ${a.username}?\n\nOnly possible while it has submitted nothing. ` +
          `To stop an agent who has sent candidates, disable the account instead so their ` +
          `applications keep their sender.`
      )
    ) {
      return
    }
    const res = await del(`/api/admin/acc-users/${a.id}`)
    if (!res.ok) {
      show({ tone: 'error', text: res.error })
      return
    }
    show({ tone: 'ok', text: `${a.username} deleted.` })
    await load()
  }

  return (
    <div>
      <PageHeader
        title="ACC accounts"
        description="Logins for admission consultancies. An account can submit candidates at /acc/ and see its own submissions — nothing else, and nothing in this panel."
      />
      <StatusLine status={status} />

      <Card title="Create an account">
        <form onSubmit={create}>
          <Row>
            <Field label="Login id" hint="Lower case; letters, digits, dot, hyphen, underscore.">
              <Input
                value={form.username}
                required
                onChange={(e) => setForm({ ...form, username: e.target.value })}
              />
            </Field>
            <Field label="Consultancy name" hint="Appears on every candidate they submit.">
              <Input
                value={form.name}
                required
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Field>
          </Row>
          <Row>
            <Field label="Password" hint="At least 10 characters. Shown once, on creation.">
              <Input
                value={form.password}
                required
                minLength={10}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </Field>
            <Field label="Contact number">
              <Input
                value={form.contact}
                onChange={(e) => setForm({ ...form, contact: e.target.value })}
              />
            </Field>
          </Row>
          <Row>
            <Field label="Location" hint="City or town.">
              <Input
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
            </Field>
            <Field label="Address">
              <Input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </Field>
          </Row>
          <Button type="submit" disabled={busy}>
            {busy ? 'Creating…' : 'Create account'}
          </Button>
        </form>
      </Card>

      <Card title="Accounts">
        {rows === null ? (
          <Loading />
        ) : rows.length === 0 ? (
          <Empty>No consultancy accounts yet.</Empty>
        ) : (
          <Table head={['Login id', 'Consultancy', 'Submitted', 'Last sign-in', 'State', '']}>
            {rows.map((a) => (
              <tr key={a.id}>
                <Td className="tnum whitespace-nowrap">{a.username}</Td>
                <Td>
                  <span className="font-semibold">{a.name}</span>
                  {a.location || a.contact ? (
                    <span className="block text-[11px] text-muted">
                      {[a.location, a.contact].filter(Boolean).join(' · ')}
                    </span>
                  ) : null}
                </Td>
                <Td className="tnum">{a.submitted}</Td>
                <Td className="tnum whitespace-nowrap text-[12px]">
                  {a.lastLoginAt ? a.lastLoginAt.slice(0, 10) : 'never'}
                </Td>
                <Td>
                  {a.disabled ? (
                    <Pill tone="bad">Disabled</Pill>
                  ) : a.mustChangePassword ? (
                    <Pill tone="warn">Temporary password</Pill>
                  ) : (
                    <Pill tone="ok">Active</Pill>
                  )}
                </Td>
                <Td className="whitespace-nowrap text-right text-[12px]">
                  <button
                    type="button"
                    className="mr-3 text-jnu-700 underline"
                    onClick={() => void resetPassword(a)}
                  >
                    Reset password
                  </button>
                  <button
                    type="button"
                    className="mr-3 text-jnu-700 underline"
                    onClick={() => void setDisabled(a, !a.disabled)}
                  >
                    {a.disabled ? 'Enable' : 'Disable'}
                  </button>
                  {a.submitted === 0 ? (
                    <button
                      type="button"
                      className="text-[#a8322b] underline"
                      onClick={() => void remove(a)}
                    >
                      Delete
                    </button>
                  ) : null}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  )
}
