import { useQuery } from '@tanstack/react-query'

import { queries } from '../api/queries'
import { FilterBar, Select } from '../components/form'
import { IncidentTable } from '../components/IncidentTable'
import { ServiceSelect } from '../components/pickers'
import { QueryView } from '../components/QueryView'
import { Pagination } from '../components/Table'
import { Card, EmptyState, PageHeader } from '../components/ui'
import { useFilters } from '../lib/useFilters'

const PAGE_SIZE = 20

export function IncidentsPage() {
  const filters = useFilters()
  const status = filters.oneOf('status', ['open', 'resolved'])
  const serviceId = filters.id('service_id')
  const filtered = Boolean(status || serviceId)
  const incidents = useQuery(
    queries.incidents({ status, service_id: serviceId, page: filters.page, page_size: PAGE_SIZE }),
  )

  return (
    <>
      <PageHeader
        title="Incidents"
        description="Opened when a service keeps failing, and resolved when it recovers. Both happen automatically."
      />
      <FilterBar onClear={filtered ? () => filters.set({ status: '', service_id: '' }) : undefined}>
        <Select label="Status" value={status ?? ''} onChange={(e) => filters.set({ status: e.target.value })}>
          <option value="">Open and resolved</option>
          <option value="open">Open</option>
          <option value="resolved">Resolved</option>
        </Select>
        <ServiceSelect
          label="Service"
          placeholder="All services"
          value={serviceId ?? ''}
          onChange={(e) => filters.set({ service_id: e.target.value })}
        />
      </FilterBar>
      <Card flush>
        <QueryView query={incidents}>
          {(page) => (
            <>
              {page.total ? (
                <IncidentTable incidents={page.items} />
              ) : (
                <EmptyState title={filtered ? 'No incidents match these filters' : 'No incidents so far'} />
              )}
              <Pagination
                page={filters.page}
                pageSize={PAGE_SIZE}
                total={page.total}
                onChange={(next) => filters.set({ page: String(next) })}
              />
            </>
          )}
        </QueryView>
      </Card>
    </>
  )
}
