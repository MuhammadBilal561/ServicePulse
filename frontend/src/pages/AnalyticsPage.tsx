import { useQuery } from '@tanstack/react-query'

import { queries } from '../api/queries'
import {
  AvailabilityChart,
  FailureRateChart,
  FailuresChart,
  IncidentChart,
  ResponseTimeChart,
  ResultsChart,
  ServiceResponseChart,
} from '../charts/charts'
import { ServiceSelect } from '../components/pickers'
import { QueryView } from '../components/QueryView'
import { RangePicker } from '../components/RangePicker'
import { Loading, PageHeader, StatTile } from '../components/ui'
import { formatDuration, formatNumber } from '../lib/format'
import { RANGE_VALUES } from '../lib/ranges'
import { useFilters } from '../lib/useFilters'

export function AnalyticsPage() {
  const filters = useFilters()
  const range = filters.oneOf('range', RANGE_VALUES) ?? '7d'
  const serviceId = filters.id('service_id')
  const series = useQuery(queries.timeseries(range, serviceId))
  const services = useQuery(queries.serviceStats(range))
  const incidents = useQuery(queries.incidentStats(range))

  return (
    <>
      <PageHeader
        title="Analytics"
        description="How reliable and how fast your services have been."
        actions={<RangePicker value={range} onChange={(value) => filters.set({ range: value })} />}
      />
      <section aria-labelledby="trends">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <h2 id="trends" className="text-lg font-semibold">
            Trends
          </h2>
          <ServiceSelect
            className="w-full sm:w-56"
            label="Service"
            placeholder="All services"
            value={serviceId ?? ''}
            onChange={(e) => filters.set({ service_id: e.target.value })}
          />
        </div>
        <QueryView query={series} loading={<Loading rows={6} label="Loading the trends" />}>
          {(data) => (
            <div className="grid gap-6 lg:grid-cols-2">
              <AvailabilityChart data={data} />
              <ResponseTimeChart data={data} />
              <ResultsChart data={data} />
              <FailuresChart data={data} />
            </div>
          )}
        </QueryView>
      </section>

      <section aria-labelledby="incidents" className="mt-10">
        <h2 id="incidents" className="mb-4 text-lg font-semibold">
          Incidents across all services
        </h2>
        <QueryView query={incidents} loading={<Loading label="Loading the incidents" />}>
          {(data) => (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile label="Opened" value={formatNumber(data.opened)} />
                <StatTile label="Resolved" value={formatNumber(data.resolved)} />
                <StatTile label="Open right now" value={formatNumber(data.open_now)} alert={data.open_now > 0} />
                <StatTile label="Average time to resolve" value={formatDuration(data.mean_time_to_resolve_seconds)} />
              </div>
              <IncidentChart data={data} bucket={range === '24h' ? 'hour' : 'day'} />
            </div>
          )}
        </QueryView>
      </section>

      <section aria-labelledby="comparison" className="mt-10">
        <h2 id="comparison" className="mb-4 text-lg font-semibold">
          Services compared
        </h2>
        <QueryView query={services} loading={<Loading label="Loading the comparison" />}>
          {(data) => (
            <div className="grid items-start gap-6 lg:grid-cols-2">
              <FailureRateChart services={data} />
              <ServiceResponseChart services={data} />
            </div>
          )}
        </QueryView>
      </section>
    </>
  )
}
