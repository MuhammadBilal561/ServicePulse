import { useQuery } from '@tanstack/react-query'

import { queries } from '../api/queries'
import type { CheckOutcome } from '../api/types'
import { CheckTable } from '../components/CheckTable'
import { FilterBar, Input, Select } from '../components/form'
import { ServiceSelect } from '../components/pickers'
import { QueryView } from '../components/QueryView'
import { Pagination } from '../components/Table'
import { Card, EmptyState, PageHeader } from '../components/ui'
import { useFilters } from '../lib/useFilters'

const PAGE_SIZE = 25
const OUTCOMES: CheckOutcome[] = ['success', 'failure', 'maintenance']

/** The start or end of a local day as a UTC time, or undefined for a bad date in the address. */
function dayEdge(day: string, time: string) {
  const date = new Date(`${day}T${time}`)
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(date.getTime()) ? date.toISOString() : undefined
}

export function ChecksPage() {
  const filters = useFilters()
  const serviceId = filters.id('service_id')
  const outcome = filters.oneOf('outcome', OUTCOMES)
  const from = dayEdge(filters.get('from'), '00:00:00')
  const to = dayEdge(filters.get('to'), '23:59:59.999')
  const backwards = Boolean(from && to && from > to)
  const filtered = Boolean(serviceId || outcome || from || to)
  const checks = useQuery({
    ...queries.checks({ service_id: serviceId, outcome, from, to, page: filters.page, page_size: PAGE_SIZE }),
    enabled: !backwards,
  })

  return (
    <>
      <PageHeader title="Check history" description="Every monitoring result, newest first." />
      <FilterBar onClear={filtered ? () => filters.set({ service_id: '', outcome: '', from: '', to: '' }) : undefined}>
        <ServiceSelect
          label="Service"
          placeholder="All services"
          value={serviceId ?? ''}
          onChange={(e) => filters.set({ service_id: e.target.value })}
        />
        <Select label="Result" value={outcome ?? ''} onChange={(e) => filters.set({ outcome: e.target.value })}>
          <option value="">Any result</option>
          <option value="success">Success</option>
          <option value="failure">Failure</option>
          <option value="maintenance">During maintenance</option>
        </Select>
        <Input
          type="date"
          label="From"
          value={from ? filters.get('from') : ''}
          onChange={(e) => filters.set({ from: e.target.value })}
        />
        <Input
          type="date"
          label="To"
          value={to ? filters.get('to') : ''}
          onChange={(e) => filters.set({ to: e.target.value })}
        />
      </FilterBar>
      <Card flush>
        {backwards ? (
          <EmptyState title="The From date is after the To date" />
        ) : (
          <QueryView query={checks}>
            {(page) => (
              <>
                {page.total ? (
                  <CheckTable checks={page.items} showService />
                ) : (
                  <EmptyState title={filtered ? 'No checks match these filters' : 'No checks yet'} />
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
        )}
      </Card>
    </>
  )
}
