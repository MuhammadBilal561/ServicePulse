import { useQuery } from '@tanstack/react-query'

import { queries } from '../../api/queries'
import { FilterBar, Select } from '../../components/form'
import { QueryView } from '../../components/QueryView'
import { LogBadge } from '../../components/StatusBadge'
import { Pagination, Table, Td } from '../../components/Table'
import { Card, EmptyState, TextLink } from '../../components/ui'
import { eventLabel } from '../../lib/events'
import { formatDateTime, NONE } from '../../lib/format'
import { useFilters } from '../../lib/useFilters'

const PAGE_SIZE = 20

export function Logs() {
  const filters = useFilters()
  const status = filters.oneOf('status', ['pending', 'sent', 'failed'])
  const logs = useQuery(queries.logs({ status, page: filters.page, page_size: PAGE_SIZE }))
  return (
    <>
      <FilterBar onClear={status ? () => filters.set({ status: '' }) : undefined}>
        <Select label="Status" value={status ?? ''} onChange={(e) => filters.set({ status: e.target.value })}>
          <option value="">Any status</option>
          <option value="pending">Pending</option>
          <option value="sent">Sent</option>
          <option value="failed">Failed</option>
        </Select>
      </FilterBar>
      <Card flush>
        <QueryView query={logs}>
          {(page) => (
            <>
              {page.total === 0 ? (
                <EmptyState title={status ? 'No notifications with this status' : 'No notifications yet'} />
              ) : (
                <Table
                  label="Notification log"
                  columns={[
                    { label: 'Created' },
                    { label: 'Incident' },
                    { label: 'Event' },
                    { label: 'Channel' },
                    { label: 'Status' },
                    { label: 'Attempts', numeric: true },
                    { label: 'Details' },
                  ]}
                >
                  {page.items.map((log) => (
                    <tr key={log.log_id}>
                      <Td>{formatDateTime(log.created_at)}</Td>
                      <Td>
                        <TextLink to={`/incidents/${log.incident_id}`}>Incident {log.incident_id}</TextLink>
                        <p className="text-[13px] text-muted">{log.service_name}</p>
                      </Td>
                      <Td>{eventLabel(log.event_type)}</Td>
                      <Td>{log.channel_name}</Td>
                      <Td>
                        <LogBadge status={log.status} />
                      </Td>
                      <Td numeric>{log.attempts_count}</Td>
                      <Td wrap>
                        {log.sent_at ? `Sent ${formatDateTime(log.sent_at)}` : (log.error_message ?? NONE)}
                        {log.next_attempt_at && (
                          <p className="text-[13px] text-muted">Next attempt {formatDateTime(log.next_attempt_at)}</p>
                        )}
                      </Td>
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
