'use client'

/**
 * The shared field furniture for the two application forms.
 *
 * Extracted from AdmissionForm when the consultancy form at /acc/ was added.
 * The two forms ask for overlapping but different things and have different
 * required sets, so they are separate components — but a second copy of
 * these ninety lines would have been two sets of labels, asterisks and file
 * inputs drifting apart on the same site.
 */

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="m-0 mb-7 border-0 p-0 last:mb-0">
      <legend className="mb-3 block w-full border-b border-hair pb-1.5 font-display text-[13px] uppercase tracking-wide text-jnu-800">
        {title}
      </legend>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  )
}

export function Field({
  name,
  label,
  required = false,
  full = false,
  children,
}: {
  name: string
  label: string
  required?: boolean
  full?: boolean
  children: React.ReactNode
}) {
  return (
    <div className={full ? 'sm:col-span-2' : undefined}>
      <label htmlFor={name} className="mb-1.5 block text-[13px] font-semibold text-jnu-800">
        {label}
        {required ? (
          <span className="ml-1 text-[#a8322b]" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      {children}
    </div>
  )
}

export function Text({
  name,
  label,
  required = false,
  ...rest
}: {
  name: string
  label: string
  required?: boolean
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Field name={name} label={label} required={required}>
      <input
        id={name}
        name={name}
        type="text"
        required={required}
        className="w-full rounded border border-hair px-3 py-2 text-[14px] focus:border-jnu-400"
        {...rest}
      />
    </Field>
  )
}

export function FileField({
  name,
  label,
  accept,
  hint,
  required = false,
}: {
  name: string
  label: string
  accept: string
  hint: string
  required?: boolean
}) {
  return (
    <Field name={name} label={label} required={required}>
      <input
        id={name}
        name={name}
        type="file"
        accept={accept}
        required={required}
        className="w-full rounded border border-hair bg-white px-3 py-2 text-[13px] file:mr-3 file:rounded file:border-0 file:bg-shell file:px-3 file:py-1.5 file:text-[13px] file:text-jnu-800"
      />
      <p className="m-0 mt-1.5 text-xs text-muted">{hint}</p>
    </Field>
  )
}
