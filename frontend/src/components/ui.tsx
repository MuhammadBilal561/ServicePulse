import { CircleAlert, Inbox, LoaderCircle } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-white hover:bg-accent-hover',
  secondary: 'border border-line-strong bg-surface text-ink hover:bg-subtle',
  danger: 'bg-[#b42324] text-white hover:bg-[#961c1d]',
  ghost: 'text-link hover:bg-accent-soft',
}

const buttonClass = (variant: Variant, small: boolean, extra = '') =>
  `inline-flex items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
    small ? 'min-h-8 px-2.5 py-1 text-[13px]' : 'min-h-10 px-4 py-2'
  } ${VARIANTS[variant]} ${extra}`

interface ButtonProps extends ComponentProps<'button'> {
  variant?: Variant
  small?: boolean
  busy?: boolean
}

export function Button({
  variant = 'primary',
  small = false,
  busy = false,
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      {...props}
      disabled={props.disabled || busy}
      aria-busy={busy || undefined}
      className={buttonClass(variant, small, className)}
    >
      {busy && <LoaderCircle aria-hidden className="size-4 animate-spin" />}
      {children}
    </button>
  )
}

export function ButtonLink({
  variant = 'primary',
  small = false,
  className,
  ...props
}: LinkProps & { variant?: Variant; small?: boolean; className?: string }) {
  return <Link {...props} className={buttonClass(variant, small, className)} />
}

export function TextLink({ className = '', ...props }: LinkProps & { className?: string }) {
  return <Link {...props} className={`font-medium text-link hover:underline ${className}`} />
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <title>{`${title} · ServicePulse`}</title>
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight break-words">{title}</h1>
        {description && <div className="mt-1 text-muted">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

interface CardProps {
  title?: string
  description?: string
  actions?: ReactNode
  /** Lets a table run edge to edge. */
  flush?: boolean
  className?: string
  children: ReactNode
}

export function Card({ title, description, actions, flush, className = '', children }: CardProps) {
  return (
    <section aria-label={title} className={`min-w-0 rounded-lg border border-line bg-surface ${className}`}>
      {(title || actions) && (
        <div className="flex items-start justify-between gap-3 px-4 pt-4 pb-3 sm:px-5">
          <div>
            {title && <h2 className="text-base font-semibold">{title}</h2>}
            {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
          </div>
          {actions && <div className="shrink-0">{actions}</div>}
        </div>
      )}
      <div className={flush ? '' : `px-4 pb-4 sm:px-5 sm:pb-5 ${title || actions ? '' : 'pt-4 sm:pt-5'}`}>
        {children}
      </div>
    </section>
  )
}

export function Alert({ children, tone = 'danger' }: { children: ReactNode; tone?: 'danger' | 'info' }) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={`rounded-md px-3 py-2.5 ${tone === 'danger' ? 'bg-danger-soft text-danger' : 'bg-accent-soft text-ink'}`}
    >
      {children}
    </div>
  )
}

export function Loading({ rows = 4, label = 'Loading' }: { rows?: number; label?: string }) {
  return (
    <div role="status" className="space-y-3 p-4 sm:p-5">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} aria-hidden className="h-5 animate-pulse rounded bg-subtle" style={{ width: `${95 - i * 11}%` }} />
      ))}
    </div>
  )
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <Inbox aria-hidden className="mb-2 size-7 text-muted" />
      <p className="font-medium">{title}</p>
      {children && <p className="mt-1 max-w-md text-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center px-4 py-10 text-center">
      <CircleAlert aria-hidden className="mb-2 size-7 text-danger" />
      <p className="font-medium">{message}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

/** Label and value pairs. */
export function Details({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-[13px] text-muted">{label}</dt>
          <dd className="mt-0.5 break-words">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

interface StatTileProps {
  label: string
  value: ReactNode
  note?: ReactNode
  /** Marks a number that needs attention. */
  alert?: boolean
}

export function StatTile({ label, value, note, alert }: StatTileProps) {
  return (
    <div className="min-w-0 rounded-lg border border-line bg-surface p-4">
      <p className="text-[13px] text-muted">{label}</p>
      <p className="mt-1 flex items-center gap-2 text-2xl font-semibold">
        {value}
        {alert && <CircleAlert role="img" aria-label="Needs attention" className="size-5 text-critical" />}
      </p>
      {note && <p className="mt-1 text-[13px] text-muted">{note}</p>}
    </div>
  )
}
