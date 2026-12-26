import { useQuery } from '@tanstack/react-query'
import { CircleCheck } from 'lucide-react'

import { queries } from '../api/queries'
import type { AnalyticsSummary, TimeRange } from '../api/types'
import { AvailabilityChart, ResponseTimeChart } from '../charts/charts'
import { CheckTable } from '../components/CheckTable'
import { IncidentTable } from '../components/IncidentTable'
import { QueryView } from '../components/QueryView'
import { RangePicker } from '../components/RangePicker'
import { ButtonLink, Card, EmptyState, Loading, PageHeader, StatTile, TextLink } from '../components/ui'
import { formatMs, formatNumber, formatPercent } from '../lib/format'
import { RANGE_VALUES, rangeLabel } from '../lib/ranges'
import { useFilters } from '../lib/useFilters'

function Tiles({ summary, range }: { summary: AnalyticsSummary; range: TimeRange }) {
  const others = [
    summary.maintenance && `${summary.maintenance} in maintenance`,
    summary.paused && `${summary.paused} paused`,
    summary.unknown && `${summary.unknown} without checks`,
  ].filter(Boolean)
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      <StatTile
        label="Services"
        value={<TextLink to="/services">{formatNumber(summary.total_services)}</TextLink>}
        note={others.join(', ') || 'All being checked'}
      />
      <StatTile
        label="Healthy"
        value={<TextLink to="/services?status=healthy">{formatNumber(summary.healthy)}</TextLink>}
        note="Right now"
      />
      <StatTile
        label="Failing"
        alert={summary.failing > 0}
        value={<TextLink to="/services?status=failing">{formatNumber(summary.failing)}</TextLink>}
        note="Right now"
      />
      <StatTile
        label="Open incidents"
        alert={summary.open_incidents > 0}
        value={<TextLink to="/incidents?status=open">{formatNumber(summary.open_incidents)}</TextLink>}
        note="Right now"
      />
      <StatTile
        label={`Availability, ${rangeLabel(range)}`}
        value={formatPercent(summary.availability_pct)}
        note={`${formatNumber(summary.failed_checks)} of ${formatNumber(summary.total_checks)} checks failed`}
      />
      <StatTile
        label={`Average response, ${rangeLabel(range)}`}
        value={formatMs(summary.avg_response_ms)}
        note={summary.p95_response_ms === null ? undefined : `95% within ${formatMs(summary.p95_response_ms)}`}
      />
    </div>
  )
}

function OpenIncidents() {
  const incidents = useQuery(queries.incidents({ status: 'open', page_size: 5 }))
  return (
    <Card title="Open incidents" flush actions={<TextLink to="/incidents">All incidents</TextLink>}>
      <QueryView query={incidents} loading={<Loading rows={2} />}>
        {(page) =>
          page.total ? (
            <IncidentTable incidents={page.items} />
          ) : (
            <p className="flex items-center gap-2 px-4 pb-5 sm:px-5">
              <CircleCheck aria-hidden className="size-5 text-good" /> No open incidents
            </p>
          )
        }
      </QueryView>
    </Card>
  )
}

function RecentActivity() {
  const checks = useQuery(queries.checks({ page_size: 8 }))
  return (
    <Card title="Recent activity" flush actions={<TextLink to="/checks">Full history</TextLink>}>
      <QueryView query={checks}>
        {(page) => (page.total ? <CheckTable checks={page.items} showService /> : <EmptyState title="No checks yet" />)}
      </QueryView>
    </Card>
  )
}

export function DashboardPage() {
  const filters = useFilters()
  const range = filters.oneOf('range', RANGE_VALUES) ?? '24h'
  const summary = useQuery(queries.summary(range))
  const series = useQuery(queries.timeseries(range))
  const isNew = summary.data?.total_services === 0

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="The state of everything you monitor."
        actions={!isNew && <RangePicker value={range} onChange={(value) => filters.set({ range: value })} />}
      />
      <div className="space-y-6">
        {isNew ? (
          <Card>
            <EmptyState
              title="Nothing is monitored yet"
              action={<ButtonLink to="/services/new">Add a service</ButtonLink>}
            >
              Add your first website or API to see its status here.
            </EmptyState>
          </Card>
        ) : (
          <>
            <QueryView query={summary} loading={<Loading rows={3} label="Loading the summary" />}>
              {(data) => <Tiles summary={data} range={range} />}
            </QueryView>
            <OpenIncidents />
            <QueryView query={series} loading={<Loading rows={6} label="Loading the charts" />}>
              {(data) => (
                <div className="grid gap-6 lg:grid-cols-2">
                  <AvailabilityChart data={data} />
                  <ResponseTimeChart data={data} />
                </div>
              )}
            </QueryView>
            <RecentActivity />
          </>
        )}
      </div>
    </>
  )
}
