import type { ReactElement } from 'react'
import { ResponsiveContainer } from 'recharts'

export const axis = {
  tick: { fill: 'var(--muted)', fontSize: 12 },
  tickLine: false,
  axisLine: { stroke: 'var(--axis)' },
} as const

export const grid = { stroke: 'var(--grid)' } as const
export const margin = { top: 8, right: 12, bottom: 0, left: 0 }

/** The starting size is replaced as soon as the real one is measured. */
export function Plot({ height = 240, children }: { height?: number; children: ReactElement }) {
  return (
    <ResponsiveContainer width="100%" height={height} initialDimension={{ width: 600, height }}>
      {children}
    </ResponsiveContainer>
  )
}

export interface TipRow {
  label: string
  value: string
  color?: string
}

export function TipBox({ title, rows }: { title: string; rows: TipRow[] }) {
  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2 text-[13px] shadow-md">
      <p className="mb-1 text-muted">{title}</p>
      {rows.map((row) => (
        <p key={row.label} className="flex items-center gap-2">
          <span aria-hidden className="h-0.5 w-3" style={{ background: row.color }} />
          <span className="font-semibold">{row.value}</span>
          <span className="text-muted">{row.label}</span>
        </p>
      ))}
    </div>
  )
}
