import type { Incident } from '../api/types'
import { formatDateTime, formatDuration, secondsBetween } from '../lib/format'
import { useNow } from '../lib/useNow'
import { IncidentBadge } from './StatusBadge'
import { Table, Td } from './Table'
import { TextLink } from './ui'

/** How long it lasted, or how long it has been going on. */
const duration = (incident: Incident, now: number) =>
  formatDuration(secondsBetween(incident.started_at, incident.resolved_at ?? now))

export function IncidentTable({ incidents, showService = true }: { incidents: Incident[]; showService?: boolean }) {
  const now = useNow()
  return (
    <Table
      label="Incidents"
      columns={[
        { label: 'Incident' },
        ...(showService ? [{ label: 'Service' }] : []),
        { label: 'Status' },
        { label: 'Started' },
        { label: 'Resolved' },
        { label: 'Duration', numeric: true },
      ]}
    >
      {incidents.map((incident) => (
        <tr key={incident.incident_id}>
          <Td>
            <TextLink to={`/incidents/${incident.incident_id}`}>Incident {incident.incident_id}</TextLink>
          </Td>
          {showService && (
            <Td>
              <TextLink to={`/services/${incident.service_id}`}>{incident.service_name}</TextLink>
            </Td>
          )}
          <Td>
            <IncidentBadge status={incident.status} />
          </Td>
          <Td>{formatDateTime(incident.started_at)}</Td>
          <Td>{formatDateTime(incident.resolved_at)}</Td>
          <Td numeric>{duration(incident, now)}</Td>
        </tr>
      ))}
    </Table>
  )
}
