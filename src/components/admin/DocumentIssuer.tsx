'use client'

import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import { DegreeCertificate } from '@/components/documents/DegreeCertificate'
import { MigrationCertificate } from '@/components/documents/MigrationCertificate'
import { ProvisionalCertificate } from '@/components/documents/ProvisionalCertificate'
import { StatementOfMarks } from '@/components/documents/StatementOfMarks'
import { docFontVars } from '@/components/documents/fonts'
import { StudentPicker } from '@/components/admin/StudentPicker'
import {
  Button,
  Card,
  Empty,
  Field,
  Input,
  Loading,
  Pill,
  Select,
  StatusLine,
  Table,
  Td,
  useStatus,
} from '@/components/admin/ui'
import type {
  DegreeDoc,
  MigrationDoc,
  ProvisionalDoc,
  StatementOfMarksDoc,
} from '@/lib/documents/types'

/**
 * Issue and print the four documents the examination office produces.
 *
 * One screen for all four because the office's job is one job: find the
 * student, pick the document, print it. Splitting it by document type would
 * make the common case — a graduating student collecting a marksheet, a
 * degree and a migration certificate together — three separate searches.
 *
 * Statements of marks and degrees are printed from records that already
 * exist; migration and provisional certificates are issued here, which
 * writes a register row before anything printable is rendered.
 */

type Kind = 'marks' | 'degree' | 'migration' | 'provisional'

type Student = {
  id: string
  rollNo: string
  enrollmentNo: string
  fullName: string
  fatherName: string
  motherName: string
  programme: string
  status: string
}

type ResultRow = {
  /** YYYY-MM-DD, already resolved to what the sheet will print. */
  issuedOn: string
  id: string
  semester: string
  examSession: string
  published: boolean
  status: string
  marksObtained: number
  marksMax: number
}

type CertRow = {
  id: string
  certificateNo: string
  programme: string
  awardYear: number
  division: string
  status: string
}

type IssuedRow = {
  id: string
  kind: 'MIGRATION' | 'PROVISIONAL'
  serialNo: string
  status: string
  issuedOn: string
}

type Loaded = { student: Student; results: ResultRow[]; certificates: CertRow[]; issued: IssuedRow[] }

type Selection = { kind: Kind; id: string }

/** The spellings a registrar may correct before printing. */
type Overrides = Record<string, string>

type Rendered =
  | { kind: 'marks'; doc: StatementOfMarksDoc }
  | { kind: 'degree'; doc: DegreeDoc }
  | { kind: 'migration'; doc: MigrationDoc }
  | { kind: 'provisional'; doc: ProvisionalDoc }

const KIND_LABEL: Record<Kind, string> = {
  marks: 'Statement of Marks',
  degree: 'Degree',
  migration: 'Migration certificate',
  provisional: 'Provisional certificate',
}

export function DocumentIssuer() {
  const [rollNo, setRollNo] = useState('')
  const [data, setData] = useState<Loaded | null>(null)
  const [loading, setLoading] = useState(false)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [overrides, setOverrides] = useState<Overrides>({})
  const [rendered, setRendered] = useState<Rendered | null>(null)
  const [rendering, setRendering] = useState(false)
  const [provisionalFor, setProvisionalFor] = useState('')
  const status = useStatus()

  const load = useCallback(
    async (roll: string) => {
      if (!roll) {
        setData(null)
        return
      }
      setLoading(true)
      try {
        const res = await fetch(`/api/admin/documents?rollNo=${encodeURIComponent(roll)}`)
        const json = await res.json()
        if (!res.ok) {
          status.show({ tone: 'error', text: json.error ?? 'Could not load this student.' })
          setData(null)
        } else {
          setData(json)
        }
      } catch {
        status.show({ tone: 'error', text: 'Could not reach the server.' })
      } finally {
        setLoading(false)
      }
    },
    [status]
  )

  // Re-render whenever the selection or an override changes. Previews are
  // not audited, so this is free to run on every keystroke.
  useEffect(() => {
    if (!selection) {
      setRendered(null)
      return
    }
    let cancelled = false
    setRendering(true)
    const q = new URLSearchParams({ kind: selection.kind, id: selection.id })
    for (const [k, v] of Object.entries(overrides)) if (v.trim()) q.set(k, v)
    fetch(`/api/admin/documents/render?${q}`)
      .then((r) => r.json().then((j) => ({ ok: r.ok, j })))
      .then(({ ok, j }) => {
        if (cancelled) return
        if (!ok) {
          status.show({ tone: 'error', text: j.error ?? 'Could not build this document.' })
          setRendered(null)
        } else {
          setRendered(j as Rendered)
        }
      })
      .catch(() => {
        if (!cancelled) status.show({ tone: 'error', text: 'Could not reach the server.' })
      })
      .finally(() => {
        if (!cancelled) setRendering(false)
      })
    return () => {
      cancelled = true
    }
    // status is a stable helper; including it would re-fetch on every message.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection, overrides])

  async function issue(kind: 'MIGRATION' | 'PROVISIONAL') {
    if (!data) return
    const body: Record<string, string> = { kind, rollNo: data.student.rollNo }
    if (kind === 'PROVISIONAL') {
      if (!provisionalFor) {
        status.show({ tone: 'error', text: 'Choose which examination the provisional certificate is for.' })
        return
      }
      body.resultId = provisionalFor
    }
    const res = await fetch('/api/admin/documents', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    const json = await res.json()
    if (!res.ok) {
      status.show({ tone: 'error', text: json.error ?? 'Could not issue the document.' })
      return
    }
    status.show({ tone: 'ok', text: `Issued. Document No. ${json.document.serialNo}.` })
    await load(data.student.rollNo)
    setOverrides({})
    setSelection({ kind: kind.toLowerCase() as Kind, id: json.document.id })
  }

  /**
   * Corrects the date a migration or provisional certificate was issued on.
   *
   * Writes to the register rather than overriding the print. The "Dated"
   * line on the sheet reads this column, and /verify answers from the same
   * row, so a print-only override would put a date on paper that the
   * university's own register contradicts.
   */
  async function redate(kind: Kind, id: string, ymd: string) {
    if (!data || !ymd) return
    /*
     * Two registers, because the documents come from two tables: a
     * statement of marks is a Result, a migration or provisional is an
     * IssuedDocument. Either way the date is written to the record and
     * never to the print, so the QR code and the paper agree.
     */
    const url = kind === 'marks' ? `/api/results/${id}` : `/api/admin/documents/${id}`
    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ issuedOn: ymd }),
    })
    const json = await res.json()
    if (!res.ok) {
      status.show({ tone: 'error', text: json.error ?? 'Could not change the date of issue.' })
      return
    }
    status.show({ tone: 'ok', text: 'Date of issue updated.' })
    await load(data.student.rollNo)
    // Force the preview to rebuild from the changed register row.
    setSelection((cur) => (cur ? { ...cur } : cur))
  }

  async function cancel(row: IssuedRow) {
    if (!data) return
    const res = await fetch(`/api/admin/documents/${row.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status: row.status === 'VALID' ? 'CANCELLED' : 'VALID' }),
    })
    const json = await res.json()
    if (!res.ok) {
      status.show({ tone: 'error', text: json.error ?? 'Could not update the register.' })
      return
    }
    status.show({ tone: 'ok', text: row.status === 'VALID' ? 'Cancelled.' : 'Reinstated.' })
    await load(data.student.rollNo)
  }

  function choose(kind: Kind, id: string) {
    setOverrides({})
    setSelection({ kind, id })
  }

  return (
    <div className="grid gap-4">
      <StatusLine status={status.status} />

      <Card title="Student">
        <StudentPicker
          id="doc-student"
          label="Roll number or name"
          value={rollNo}
          onPick={(s) => {
            setRollNo(s?.rollNo ?? '')
            setSelection(null)
            setRendered(null)
            setProvisionalFor('')
            void load(s?.rollNo ?? '')
          }}
        />
        {data ? (
          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-[13px] md:grid-cols-4">
            {([
              ['Name', data.student.fullName],
              ['Enrollment No.', data.student.enrollmentNo],
              ["Father's name", data.student.fatherName],
              ["Mother's name", data.student.motherName],
            ] as const).map(([k, v]) => (
              <div key={k}>
                <dt className="text-muted">{k}</dt>
                <dd className="m-0 font-semibold">{v || '—'}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </Card>

      {loading ? <Loading /> : null}

      {data ? (
        <>
          <Card title="Statements of Marks" description="Printed from a published result. Printing creates no new record — the result is the record.">
            {data.results.length === 0 ? (
              <Empty>No results on file for this student.</Empty>
            ) : (
              <Table head={['Examination', 'Marks', 'Status', '']}>
                {data.results.map((r) => (
                  <tr key={r.id}>
                    <Td>{`${r.semester} — ${r.examSession}`}</Td>
                    <Td>{`${r.marksObtained} / ${r.marksMax}`}</Td>
                    <Td>
                      {r.published ? (
                        <Pill tone={r.status === 'PASS' ? 'ok' : 'warn'}>{r.status}</Pill>
                      ) : (
                        <Pill tone="muted">Unpublished</Pill>
                      )}
                    </Td>
                    <Td>
                      <Button
                        variant="secondary"
                        onClick={() => choose('marks', r.id)}
                        disabled={!r.published}
                      >
                        Preview
                      </Button>
                    </Td>
                  </tr>
                ))}
              </Table>
            )}
            {data.results.some((r) => !r.published) ? (
              <p className="m-0 mt-2 text-[12px] text-muted">
                An unpublished result cannot be printed: its sheet would carry a serial that the public
                verification page does not yet recognise.
              </p>
            ) : null}
          </Card>

          <Card title="Degree" description="Printed from the certificate register. Issue a degree on the Degrees screen.">
            {data.certificates.length === 0 ? (
              <Empty>No degree has been issued to this student.</Empty>
            ) : (
              <Table head={['Certificate No.', 'Award', 'Year', 'Status', '']}>
                {data.certificates.map((c) => (
                  <tr key={c.id}>
                    <Td className="whitespace-nowrap font-semibold">{c.certificateNo}</Td>
                    <Td>{c.programme}</Td>
                    <Td>{c.awardYear}</Td>
                    <Td>
                      <Pill tone={c.status === 'VERIFIED' ? 'ok' : 'bad'}>{c.status}</Pill>
                    </Td>
                    <Td>
                      <Button
                        variant="secondary"
                        onClick={() => choose('degree', c.id)}
                        disabled={c.status !== 'VERIFIED'}
                      >
                        Preview
                      </Button>
                    </Td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>

          <Card
            title="Migration and provisional certificates"
            description="Issuing writes a register entry before anything is printed, so every document that leaves the office is on record."
          >
            <div className="flex flex-wrap items-end gap-3">
              <Button onClick={() => void issue('MIGRATION')}>Issue migration certificate</Button>
              <div className="min-w-[260px]">
                <Field label="Provisional certificate for" hint="A passed, published examination.">
                  <Select
                    value={provisionalFor}
                    onChange={(e) => setProvisionalFor(e.target.value)}
                    options={[
                      { value: '', label: 'Choose an examination…' },
                      ...data.results
                        .filter((r) => r.published && r.status === 'PASS')
                        .map((r) => ({ value: r.id, label: `${r.semester} — ${r.examSession}` })),
                    ]}
                  />
                </Field>
              </div>
              <Button onClick={() => void issue('PROVISIONAL')} disabled={!provisionalFor}>
                Issue provisional certificate
              </Button>
            </div>

            {data.issued.length > 0 ? (
              <div className="mt-4">
                <Table head={['Document', 'No.', 'Issued', 'Status', '', '']}>
                  {data.issued.map((d) => (
                    <tr key={d.id}>
                      <Td>{d.kind === 'MIGRATION' ? 'Migration' : 'Provisional'}</Td>
                      <Td className="font-semibold">{d.serialNo}</Td>
                      <Td>{new Date(d.issuedOn).toLocaleDateString('en-IN')}</Td>
                      <Td>
                        <Pill tone={d.status === 'VALID' ? 'ok' : 'bad'}>{d.status}</Pill>
                      </Td>
                      <Td>
                        <Button
                          variant="secondary"
                          onClick={() => choose(d.kind.toLowerCase() as Kind, d.id)}
                          disabled={d.status !== 'VALID'}
                        >
                          Preview
                        </Button>
                      </Td>
                      <Td>
                        <Button variant="secondary" onClick={() => void cancel(d)}>
                          {d.status === 'VALID' ? 'Cancel' : 'Reinstate'}
                        </Button>
                      </Td>
                    </tr>
                  ))}
                </Table>
              </div>
            ) : null}
          </Card>
        </>
      ) : null}

      {selection && rendered ? (
        <PreviewOverlay
          selection={selection}
          rendered={rendered}
          rendering={rendering}
          overrides={overrides}
          onOverride={(k, v) => setOverrides((o) => ({ ...o, [k]: v }))}
          onClose={() => {
            setSelection(null)
            setRendered(null)
          }}
          onPrinted={(message) => status.show({ tone: 'ok', text: message })}
          onError={(message) => status.show({ tone: 'error', text: message })}
          issuedOn={
            selection.kind === 'marks'
              ? (data?.results.find((r) => r.id === selection.id)?.issuedOn ?? null)
              : (data?.issued.find((x) => x.id === selection.id)?.issuedOn ?? null)
          }
          onReDate={(ymd) => void redate(selection.kind, selection.id, ymd)}
        />
      ) : null}
    </div>
  )
}

/** The fields a registrar may correct, per document type. */
const EDITABLE: Record<Kind, { key: string; label: string; hint: string }[]> = {
  marks: [
    {
      key: 'examLabel',
      label: 'Examination line',
      hint: 'As it should read on the sheet, e.g. "IV Sem Examination (JUNE 2018)".',
    },
    { key: 'attempt', label: 'Attempt', hint: 'Blank uses the attempt recorded against the result.' },
  ],
  degree: [
    { key: 'awardName', label: 'Award name', hint: 'Blank uses the programme as recorded.' },
    { key: 'awardAbbr', label: 'Abbreviation', hint: 'e.g. "(BCA)". Blank prints none.' },
    { key: 'examHeldOn', label: 'Examination held on', hint: 'e.g. "June 2019".' },
    { key: 'dateOfIssue', label: 'Date of issue', hint: 'e.g. "15/07/2020".' },
  ],
  migration: [],
  provisional: [],
}

function PreviewOverlay({
  selection,
  rendered,
  rendering,
  overrides,
  onOverride,
  onClose,
  onPrinted,
  onError,
  issuedOn,
  onReDate,
}: {
  selection: Selection
  rendered: Rendered
  rendering: boolean
  overrides: Overrides
  onOverride: (key: string, value: string) => void
  onClose: () => void
  onPrinted: (message: string) => void
  onError: (message: string) => void
  /** ISO timestamp from the register row; null for marks and degrees. */
  issuedOn: string | null
  onReDate: (ymd: string) => void
}) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  // Escape closes, as it does everywhere else in the panel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function print() {
    try {
      const res = await fetch('/api/admin/documents/print', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind: selection.kind, id: selection.id }),
      })
      if (!res.ok) {
        const json = await res.json().catch(() => ({}))
        onError(json.error ?? 'Could not record the print. Nothing was sent to the printer.')
        return
      }
    } catch {
      onError('Could not reach the server. Nothing was sent to the printer.')
      return
    }
    // Recorded first, then printed: a print the register does not know about
    // is the thing this whole screen exists to prevent.
    onPrinted('Recorded. Sending to the printer…')
    document.body.classList.add('doc-printing')
    window.print()
    document.body.classList.remove('doc-printing')
  }

  if (!mounted) return null

  const fields = EDITABLE[selection.kind]

  return createPortal(
    <div
      id="doc-print-root"
      className="fixed inset-0 z-50 overflow-auto bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      aria-label={`${KIND_LABEL[selection.kind]} preview`}
    >
      <div className="doc-chrome mx-auto mb-3 flex max-w-[210mm] flex-wrap items-end gap-3 rounded bg-white p-3">
        <div className="mr-auto">
          <div className="text-[13px] font-semibold">{KIND_LABEL[selection.kind]}</div>
          <div className="text-[12px] text-muted">
            {rendering ? 'Rebuilding…' : 'A4 portrait. Print at 100% — do not let the driver scale to fit.'}
          </div>
        </div>
        {/*
          * Migration and provisional take their printed "Dated" line from
          * the register, so this is a date picker rather than a free text
          * box like the fields beside it: a typed date could be written in
          * a format the sheet does not print, and the sheet's format is
          * fixed (DD-MM-YYYY, see dashedDate). Changing it writes to the
          * register immediately -- it is a correction to the record, not a
          * print-time override, because /verify answers from the same row.
          */}
        {issuedOn ? (
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-jnu-800">Date of issue</span>
            <input
              type="date"
              value={issuedOn.slice(0, 10)}
              onChange={(e) => e.target.value && onReDate(e.target.value)}
              className="tnum w-[170px] rounded border border-hair px-2 py-1.5 text-[13px] focus:border-jnu-400"
            />
            <span className="mt-1 block text-[11px] text-muted">Prints as DD-MM-YYYY. Saved to the register.</span>
          </label>
        ) : null}
        {fields.map((f) => (
          <div key={f.key} className="min-w-[200px]">
            <Field label={f.label} hint={f.hint}>
              <Input
                value={overrides[f.key] ?? ''}
                onChange={(e) => onOverride(f.key, e.target.value)}
                placeholder="As recorded"
              />
            </Field>
          </div>
        ))}
        <Button onClick={() => void print()}>Print</Button>
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>

      <div className="mx-auto w-[210mm]">
        {rendered.kind === 'marks' ? (
          <StatementOfMarks doc={rendered.doc} className={docFontVars} />
        ) : rendered.kind === 'degree' ? (
          <DegreeCertificate doc={rendered.doc} className={docFontVars} />
        ) : rendered.kind === 'migration' ? (
          <MigrationCertificate doc={rendered.doc} className={docFontVars} />
        ) : (
          <ProvisionalCertificate doc={rendered.doc} className={docFontVars} />
        )}
      </div>
    </div>,
    document.body
  )
}
