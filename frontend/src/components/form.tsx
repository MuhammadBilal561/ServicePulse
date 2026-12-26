import { useId, type ComponentProps, type ReactNode } from 'react'

const CONTROL =
  'w-full min-h-10 rounded-md border bg-surface px-3 py-2 text-ink placeholder:text-muted disabled:bg-subtle disabled:text-muted'

interface FieldProps {
  label: string
  hint?: ReactNode
  error?: string
  optional?: boolean
  className?: string
}

function useField({ label, hint, error, optional, className = '' }: FieldProps) {
  const id = useId()
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined
  const wrap = (control: ReactNode) => (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block font-medium">
        {label}
        {optional && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      {control}
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-[13px] text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-[13px] text-danger">
          {error}
        </p>
      )}
    </div>
  )
  const props = {
    id,
    'aria-describedby': describedBy,
    'aria-invalid': error ? true : undefined,
    className: `${CONTROL} ${error ? 'border-danger' : 'border-line-strong'}`,
  }
  return { wrap, props }
}

export function Input({ label, hint, error, optional, className, ...rest }: FieldProps & ComponentProps<'input'>) {
  const { wrap, props } = useField({ label, hint, error, optional, className })
  return wrap(<input {...rest} {...props} />)
}

export function Textarea({
  label,
  hint,
  error,
  optional,
  className,
  ...rest
}: FieldProps & ComponentProps<'textarea'>) {
  const { wrap, props } = useField({ label, hint, error, optional, className })
  return wrap(<textarea rows={3} {...rest} {...props} />)
}

export function Select({
  label,
  hint,
  error,
  optional,
  className,
  children,
  ...rest
}: FieldProps & ComponentProps<'select'>) {
  const { wrap, props } = useField({ label, hint, error, optional, className })
  return wrap(
    <select {...rest} {...props}>
      {children}
    </select>,
  )
}

export function Checkbox({ label, hint, ...rest }: { label: string; hint?: string } & ComponentProps<'input'>) {
  const id = useId()
  return (
    <div className="flex items-start gap-3">
      <input
        {...rest}
        id={id}
        type="checkbox"
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="mt-0.5 size-4 shrink-0 accent-accent"
      />
      <div>
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        {hint && (
          <p id={`${id}-hint`} className="text-[13px] text-muted">
            {hint}
          </p>
        )}
      </div>
    </div>
  )
}

/** One row of filters above the content that they change. */
export function FilterBar({ children, onClear }: { children: ReactNode; onClear?: () => void }) {
  return (
    <div className="mb-4 flex flex-wrap items-end gap-3 [&>div]:w-full sm:[&>div]:w-48">
      {children}
      {onClear && (
        <button
          type="button"
          onClick={onClear}
          className="min-h-10 rounded-md px-2 font-medium text-link hover:underline"
        >
          Clear filters
        </button>
      )}
    </div>
  )
}
