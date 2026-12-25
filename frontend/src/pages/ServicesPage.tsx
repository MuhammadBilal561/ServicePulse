import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { queries } from '../api/queries'
import { FilterBar, Select } from '../components/form'
import { GroupSelect } from '../components/pickers'
import { QueryView } from '../components/QueryView'
import { SearchBox } from '../components/SearchBox'
import { SERVICE_STATUSES, ServiceStatusBadge, serviceStatusLabel } from '../components/StatusBadge'
import { Pagination, Table, Td } from '../components/Table'
import { ButtonLink, Card, EmptyState, PageHeader, TextLink } from '../components/ui'
import { formatAgo, formatMs, NONE } from '../lib/format'
import { useFilters } from '../lib/useFilters'
import { useNow } from '../lib/useNow'

const PAGE_SIZE = 20

export function ServicesPage() {
  const now = useNow()
  const filters = useFilters()
  const search = filters.get('search')
  // The address updates a moment later than this state, so clearing sets the text itself.
  const [box, setBox] = useState({ key: 0, initial: search })
  const groupId = filters.id('group_id')
  const status = filters.oneOf('status', SERVICE_STATUSES)
  const state = filters.oneOf('state', ['active', 'inactive'])
  const filtered = Boolean(search || groupId || status || state)
  const services = useQuery(
    queries.services({
      search: search || undefined,
      group_id: groupId,
      status,
      is_active: state && state === 'active',
      page: filters.page,
      page_size: PAGE_SIZE,
    }),
  )

  return (
    <>
      <PageHeader
        title="Services"
        description="The websites and APIs you monitor."
        actions={<ButtonLink to="/services/new">New service</ButtonLink>}
      />
      <FilterBar
        onClear={
          filtered
            ? () => {
                filters.set({ search: '', group_id: '', status: '', state: '' })
                setBox(({ key }) => ({ key: key + 1, initial: '' }))
              }
            : undefined
        }
      >
        <SearchBox
          key={box.key}
          label="Search"
          initial={box.initial}
          onSearch={(text) => filters.set({ search: text })}
        />
        <GroupSelect
          label="Group"
          placeholder="All groups"
          value={groupId ?? ''}
          onChange={(e) => filters.set({ group_id: e.target.value })}
        />
        <Select label="Status" value={status ?? ''} onChange={(e) => filters.set({ status: e.target.value })}>
          <option value="">Any status</option>
          {SERVICE_STATUSES.map((value) => (
            <option key={value} value={value}>
              {serviceStatusLabel(value)}
            </option>
          ))}
        </Select>
        <Select label="State" value={state ?? ''} onChange={(e) => filters.set({ state: e.target.value })}>
          <option value="">Active and deactivated</option>
          <option value="active">Active</option>
          <option value="inactive">Deactivated</option>
        </Select>
      </FilterBar>
      <Card flush>
        <QueryView query={services}>
          {(page) => (
            <>
              {page.total === 0 ? (
                filtered ? (
                  <EmptyState title="No services match these filters" />
                ) : (
                  <EmptyState
                    title="No services yet"
                    action={<ButtonLink to="/services/new">Add a service</ButtonLink>}
                  >
                    Add the first website or API you want to monitor.
                  </EmptyState>
                )
              ) : (
                <Table
                  label="Services"
                  columns={[
                    { label: 'Service' },
                    { label: 'Group' },
                    { label: 'Status' },
                    { label: 'Last check' },
                    { label: 'Response time', numeric: true },
                  ]}
                >
                  {page.items.map((service) => (
                    <tr key={service.service_id}>
                      <Td wrap>
                        <TextLink to={`/services/${service.service_id}`}>{service.name}</TextLink>
                        <p className="text-[13px] text-muted">{service.target_key}</p>
                      </Td>
                      <Td>{service.group_name}</Td>
                      <Td>
                        <ServiceStatusBadge status={service.current_status} />
                        {!service.is_active && <p className="text-[13px] text-muted">Deactivated</p>}
                      </Td>
                      <Td>{service.last_check ? formatAgo(service.last_check.checked_at, now) : NONE}</Td>
                      <Td numeric>{formatMs(service.last_check?.response_time_ms ?? null)}</Td>
                    </tr>
                  ))}
                </Table>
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
