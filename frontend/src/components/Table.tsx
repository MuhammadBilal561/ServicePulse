import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'

import { formatNumber } from '../lib/format'
import { Button } from './ui'

interface Column {
  label: string
  numeric?: boolean
  /** Kept for screen readers only, for example a column of buttons. */
  hidden?: boolean
}

/**
 * Scrolls sideways on narrow screens; the focusable wrapper lets keyboards scroll it too.
 * It is "relative" to hold the hidden labels, which would otherwise widen the page.
 */
export function Table({ label, columns, children }: { label: string; columns: Column[]; children: ReactNode }) {
  return (
    <div role="region" aria-label={`${label} table`} tabIndex={0} className="relative overflow-x-auto">
      <table aria-label={label} className="w-full border-collapse text-left">
        <thead className="border-y border-line bg-subtle text-[13px] text-muted">
          <tr>
            {columns.map((column) => (
              <th
                key={column.label}
                scope="col"
                className={`px-4 py-2 font-medium whitespace-nowrap sm:px-5 ${column.numeric ? 'text-right' : ''}`}
              >
                {column.hidden ? <span className="sr-only">{column.label}</span> : column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  )
}

export function Td({
  children,
  numeric,
  wrap,
  className = '',
}: {
  children: ReactNode
  numeric?: boolean
  wrap?: boolean
  className?: string
}) {
  return (
    <td
      className={`px-4 py-3 align-top sm:px-5 ${numeric ? 'text-right tabular-nums' : ''} ${
        wrap ? 'min-w-44 break-words' : 'whitespace-nowrap'
      } ${className}`}
    >
      {children}
    </td>
  )
}

interface PaginationProps {
  page: number
  pageSize: number
  total: number
  onChange: (page: number) => void
}

export function Pagination({ page, pageSize, total, onChange }: PaginationProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (total === 0) return null
  const first = (page - 1) * pageSize + 1
  return (
    <nav
      aria-label="Pages"
      className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 sm:px-5"
    >
      <p className="text-muted" aria-live="polite">
        {first > total
          ? `No results on this page (${formatNumber(total)} in total)`
          : `${formatNumber(first)} to ${formatNumber(Math.min(total, page * pageSize))} of ${formatNumber(total)}`}
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" small disabled={page <= 1} onClick={() => onChange(Math.min(page - 1, pages))}>
          <ChevronLeft aria-hidden className="size-4" /> Previous
        </Button>
        <Button variant="secondary" small disabled={page >= pages} onClick={() => onChange(page + 1)}>
          Next <ChevronRight aria-hidden className="size-4" />
        </Button>
      </div>
    </nav>
  )
}
