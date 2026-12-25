import type { ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts'

import type { IncidentStats, ServiceStats, Timeseries, TimeseriesPoint } from '../api/types'
import { formatMs, formatNumber, formatPercent } from '../lib/format'
import { bucketLabel, percentTicks } from '../lib/ranges'
import { ChartCard } from './ChartCard'
import { axis, grid, margin, Plot, TipBox, type TipRow } from './parts'

const NO_CHECKS = 'No checks in this time range'

/** The hovered row of data, which Recharts passes along untyped. */
function tooltip<T>(title: (row: T) => string, rows: (row: T) => TipRow[]) {
  return ({ active, payload }: { active?: boolean; payload?: readonly { payload?: unknown }[] }): ReactNode => {
    const row = payload?.[0]?.payload as T | undefined
    return active && row ? <TipBox title={title(row)} rows={rows(row)} /> : null
  }
}

/** A line can't show a value with gaps on both sides, so that one gets a dot. */
function loneDot(
  points: TimeseriesPoint[],
  key: 'availability_pct' | 'avg_response_ms' | 'p95_response_ms',
  color: string,
) {
  return function Dot({ index = 0, cx, cy }: { index?: number; cx?: number; cy?: number }) {
    const value = (at: number) => points[at]?.[key] ?? null
    const lone = value(index) !== null && value(index - 1) === null && value(index + 1) === null
    return lone ? <circle key={index} cx={cx} cy={cy} r={4} fill={color} /> : <g key={index} />
  }
}

export function AvailabilityChart({ data: { points, bucket } }: { data: Timeseries }) {
  const values = points.flatMap((p) => (p.availability_pct === null ? [] : [p.availability_pct]))
  const ticks = percentTicks(Math.min(100, ...values))
  const label = (p: TimeseriesPoint) => bucketLabel(p.bucket_start, bucket)
  return (
    <ChartCard
      title="Availability"
      description="Share of checks that succeeded, without maintenance"
      empty={values.length === 0 && NO_CHECKS}
      columns={['Time', 'Availability', 'Checks']}
      rows={points.map((p) => [label(p), formatPercent(p.availability_pct), formatNumber(p.success + p.failure)])}
    >
      <Plot>
        <LineChart data={points} margin={margin}>
          <CartesianGrid {...grid} vertical={false} />
          <XAxis {...axis} dataKey={label} minTickGap={24} />
          <YAxis
            {...axis}
            axisLine={false}
            width={48}
            domain={[ticks[0], 100]}
            ticks={ticks}
            tickFormatter={(v) => `${v}%`}
          />
          <Tooltip
            cursor={{ stroke: 'var(--axis)' }}
            content={tooltip<TimeseriesPoint>(label, (p) => [
              { label: 'available', value: formatPercent(p.availability_pct), color: 'var(--series-1)' },
              { label: 'failed checks', value: formatNumber(p.failure) },
            ])}
          />
          <Line
            dataKey="availability_pct"
            name="Availability"
            stroke="var(--series-1)"
            strokeWidth={2}
            dot={loneDot(points, 'availability_pct', 'var(--series-1)')}
            activeDot={{ r: 4, stroke: 'var(--surface)', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      </Plot>
    </ChartCard>
  )
}

export function ResponseTimeChart({ data: { points, bucket } }: { data: Timeseries }) {
  const label = (p: TimeseriesPoint) => bucketLabel(p.bucket_start, bucket)
  const series = [
    { key: 'avg_response_ms', label: 'Average', color: 'var(--series-1)' },
    { key: 'p95_response_ms', label: '95th percentile', color: 'var(--series-2)' },
  ] as const
  return (
    <ChartCard
      title="Response time"
      description="Successful checks only, without maintenance"
      empty={points.every((p) => p.avg_response_ms === null) && NO_CHECKS}
      legend={series.map((s) => ({ ...s, line: true }))}
      columns={['Time', ...series.map((s) => s.label)]}
      rows={points.map((p) => [label(p), ...series.map((s) => formatMs(p[s.key]))])}
    >
      <Plot height={214}>
        <LineChart data={points} margin={margin}>
          <CartesianGrid {...grid} vertical={false} />
          <XAxis {...axis} dataKey={label} minTickGap={24} />
          <YAxis {...axis} axisLine={false} width={64} tickFormatter={(v) => `${formatNumber(v)} ms`} />
          <Tooltip
            cursor={{ stroke: 'var(--axis)' }}
            content={tooltip<TimeseriesPoint>(label, (p) =>
              series.map((s) => ({ label: s.label, value: formatMs(p[s.key]), color: s.color })),
            )}
          />
          {series.map((s) => (
            <Line
              key={s.key}
              dataKey={s.key}
              name={s.label}
              stroke={s.color}
              strokeWidth={2}
              dot={loneDot(points, s.key, s.color)}
              activeDot={{ r: 4, stroke: 'var(--surface)', strokeWidth: 2 }}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </Plot>
    </ChartCard>
  )
}

export function ResultsChart({ data: { points, bucket } }: { data: Timeseries }) {
  const label = (p: TimeseriesPoint) => bucketLabel(p.bucket_start, bucket)
  // Failures sit on the baseline, where small numbers are easiest to compare.
  const series = [
    { key: 'failure', label: 'Failed', color: 'var(--critical)' },
    { key: 'maintenance', label: 'During maintenance', color: 'var(--neutral)' },
    { key: 'success', label: 'Succeeded', color: 'var(--good-soft)' },
  ] as const
  return (
    <ChartCard
      title="Check results"
      description="Number of checks by result"
      empty={points.every((p) => p.success + p.failure + p.maintenance === 0) && NO_CHECKS}
      legend={[...series]}
      columns={['Time', ...series.map((s) => s.label)]}
      rows={points.map((p) => [label(p), ...series.map((s) => formatNumber(p[s.key]))])}
    >
      <Plot>
        <BarChart data={points} margin={margin}>
          <CartesianGrid {...grid} vertical={false} />
          <XAxis {...axis} dataKey={label} minTickGap={24} />
          <YAxis {...axis} axisLine={false} width={48} allowDecimals={false} tickFormatter={formatNumber} />
          <Tooltip
            cursor={{ fill: 'var(--subtle)' }}
            content={tooltip<TimeseriesPoint>(label, (p) =>
              series.map((s) => ({ label: s.label, value: formatNumber(p[s.key]), color: s.color })),
            )}
          />
          {series.map((s) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.label}
              stackId="checks"
              fill={s.color}
              maxBarSize={24}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </Plot>
    </ChartCard>
  )
}

/** Failures alone, because a few among hundreds of checks are too small to see above. */
export function FailuresChart({ data: { points, bucket } }: { data: Timeseries }) {
  const label = (p: TimeseriesPoint) => bucketLabel(p.bucket_start, bucket)
  const checks = points.reduce((sum, p) => sum + p.success + p.failure, 0)
  const failures = points.reduce((sum, p) => sum + p.failure, 0)
  return (
    <ChartCard
      title="Failed checks"
      description="Without maintenance"
      empty={checks === 0 ? NO_CHECKS : failures === 0 && 'No failed checks in this time range'}
      columns={['Time', 'Failed', 'Checks']}
      rows={points.map((p) => [label(p), formatNumber(p.failure), formatNumber(p.success + p.failure)])}
    >
      <Plot>
        <BarChart data={points} margin={margin}>
          <CartesianGrid {...grid} vertical={false} />
          <XAxis {...axis} dataKey={label} minTickGap={24} />
          <YAxis {...axis} axisLine={false} width={48} allowDecimals={false} tickFormatter={formatNumber} />
          <Tooltip
            cursor={{ fill: 'var(--subtle)' }}
            content={tooltip<TimeseriesPoint>(label, (p) => [
              {
                label: `of ${formatNumber(p.success + p.failure)} failed`,
                value: formatNumber(p.failure),
                color: 'var(--critical)',
              },
            ])}
          />
          <Bar
            dataKey="failure"
            name="Failed"
            fill="var(--critical)"
            maxBarSize={24}
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </Plot>
    </ChartCard>
  )
}

export function IncidentChart({ data, bucket }: { data: IncidentStats; bucket: Timeseries['bucket'] }) {
  type Point = IncidentStats['points'][number]
  const label = (p: Point) => bucketLabel(p.bucket_start, bucket)
  const series = [
    { key: 'opened', label: 'Opened', color: 'var(--series-1)' },
    { key: 'resolved', label: 'Resolved', color: 'var(--series-2)' },
  ] as const
  return (
    <ChartCard
      title="Incidents opened and resolved"
      empty={data.points.every((p) => p.opened + p.resolved === 0) && 'No incidents in this time range'}
      legend={[...series]}
      columns={['Time', ...series.map((s) => s.label)]}
      rows={data.points.map((p) => [label(p), String(p.opened), String(p.resolved)])}
    >
      <Plot>
        <BarChart data={data.points} margin={margin} barGap={2}>
          <CartesianGrid {...grid} vertical={false} />
          <XAxis {...axis} dataKey={label} minTickGap={24} />
          <YAxis {...axis} axisLine={false} width={32} allowDecimals={false} />
          <Tooltip
            cursor={{ fill: 'var(--subtle)' }}
            content={tooltip<Point>(label, (p) =>
              series.map((s) => ({ label: s.label, value: String(p[s.key]), color: s.color })),
            )}
          />
          {series.map((s) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.label}
              fill={s.color}
              maxBarSize={24}
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </Plot>
    </ChartCard>
  )
}

const MAX_BARS = 10
const shorten = (name: string) => (name.length > 18 ? `${name.slice(0, 17)}…` : name)

interface ComparisonProps {
  title: string
  description: string
  services: ServiceStats[]
  value: (service: ServiceStats) => number | null
  format: (value: number) => string
  columns: string[]
  row: (service: ServiceStats) => string[]
}

function Comparison({ title, description, services, value, format, columns, row }: ComparisonProps) {
  const ranked = services
    .flatMap((service) => {
      const amount = value(service)
      return amount === null ? [] : [{ ...service, amount }]
    })
    .sort((a, b) => b.amount - a.amount)
  const shown = ranked.slice(0, MAX_BARS)
  type Row = (typeof shown)[number]
  return (
    <ChartCard
      title={title}
      description={ranked.length > MAX_BARS ? `${description}. Highest ${MAX_BARS}; the table has all.` : description}
      empty={ranked.length === 0 && NO_CHECKS}
      columns={['Service', ...columns]}
      rows={ranked.map((s) => [s.service_name, ...row(s)])}
    >
      <Plot height={shown.length * 34 + 16}>
        <BarChart data={shown} layout="vertical" margin={{ ...margin, right: 56 }}>
          <XAxis type="number" hide domain={[0, 'auto']} />
          {/* Keyed by id: two groups may each have a service of the same name. */}
          <YAxis
            {...axis}
            type="category"
            dataKey="service_id"
            width={124}
            interval={0}
            tickFormatter={(id) => shorten(shown.find((s) => s.service_id === id)?.service_name ?? '')}
          />
          <Tooltip
            cursor={{ fill: 'var(--subtle)' }}
            content={tooltip<Row>(
              (s) => `${s.service_name}, ${s.group_name}`,
              (s) =>
                row(s).map((text, i) => ({ label: columns[i], value: text, color: i ? undefined : 'var(--series-1)' })),
            )}
          />
          <Bar
            dataKey="amount"
            fill="var(--series-1)"
            maxBarSize={16}
            radius={[0, 4, 4, 0]}
            isAnimationActive={false}
            label={{
              position: 'right',
              fill: 'var(--ink)',
              fontSize: 12,
              formatter: (v: unknown) => format(Number(v)),
            }}
          />
        </BarChart>
      </Plot>
    </ChartCard>
  )
}

const failureRate = (s: ServiceStats) => (s.total_checks ? (s.failed_checks / s.total_checks) * 100 : null)
/** Rounds up, so a small failure rate never reads as none. */
const formatRate = (value: number) => `${Math.ceil(value * 100 - 1e-6) / 100}%`

export function FailureRateChart({ services }: { services: ServiceStats[] }) {
  return (
    <Comparison
      title="Failure rate by service"
      description="Share of checks that failed, without maintenance"
      services={services}
      value={failureRate}
      format={formatRate}
      columns={['Failure rate', 'Availability', 'Failed checks', 'Incidents']}
      row={(s) => [
        formatRate(failureRate(s) ?? 0),
        formatPercent(s.availability_pct),
        `${formatNumber(s.failed_checks)} of ${formatNumber(s.total_checks)}`,
        String(s.incident_count),
      ]}
    />
  )
}

export function ServiceResponseChart({ services }: { services: ServiceStats[] }) {
  return (
    <Comparison
      title="Average response time by service"
      description="Successful checks only, without maintenance"
      services={services}
      value={(s) => s.avg_response_ms}
      format={(v) => `${formatNumber(v)} ms`}
      columns={['Average', '95th percentile']}
      row={(s) => [formatMs(s.avg_response_ms), formatMs(s.p95_response_ms)]}
    />
  )
}
