import type { CheckResult } from '../api/types'
import { formatDateTime, formatMs, NONE } from '../lib/format'
import { CheckBadge } from './StatusBadge'
import { Table, Td } from './Table'
import { TextLink } from './ui'

export function CheckTable({ checks, showService = false }: { checks: CheckResult[]; showService?: boolean }) {
  return (
    <Table
      label="Check results"
      columns={[
        { label: 'Checked at' },
        ...(showService ? [{ label: 'Service' }] : []),
        { label: 'Result' },
        { label: 'HTTP status', numeric: true },
        { label: 'Response time', numeric: true },
        { label: 'Details' },
      ]}
    >
      {checks.map((check) => (
        <tr key={check.result_id} className={check.is_maintenance ? 'bg-subtle/60' : undefined}>
          <Td>{formatDateTime(check.checked_at)}</Td>
          {showService && (
            <Td>
              <TextLink to={`/services/${check.service_id}`}>{check.service_name}</TextLink>
            </Td>
          )}
          <Td>
            <CheckBadge check={check} />
          </Td>
          <Td numeric>{check.http_status_code ?? NONE}</Td>
          <Td numeric>{formatMs(check.response_time_ms)}</Td>
          <Td wrap>{check.error_message ?? NONE}</Td>
        </tr>
      ))}
    </Table>
  )
}
