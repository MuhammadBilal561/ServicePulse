import { useQuery } from '@tanstack/react-query'
import { CircleCheck, CircleX } from 'lucide-react'

import { queries } from '../api/queries'
import type { IncidentDetail } from '../api/types'
import { CheckTable } from '../components/CheckTable'
import { QueryView } from '../components/QueryView'
import { IncidentBadge } from '../components/StatusBadge'
import { Pagination } from '../components/Table'
import { Card, Details, EmptyState, PageHeader, TextLink } from '../components/ui'
import { formatDateTime, formatDuration, secondsBetween } from '../lib/format'
import { useFilters } from '../lib/useFilters'
import { useIdParam } from '../lib/useIdParam'
import { useNow } from '../lib/useNow'
import { NotFoundPage } from './ErrorPages'

const PAGE_SIZE = 10

function Timeline({ incident }: { incident: IncidentDetail }) {
  const steps = [
    { key: 'first', at: incident.started_at, title: 'First failed check', text: null, good: false },
    ...incident.events.map((event) => ({
      key: String(event.event_id),
      at: event.event_at,
      title: event.event_type === 'opened' ? 'Incident opened' : 'Incident resolved',
      text: event.description,
      good: event.event_type === 'resolved',
    })),
  ]
  return (
    <ol aria-label="Timeline">
      {steps.map((step, index) => {
        const Icon = step.good ? CircleCheck : CircleX
        return (
          <li key={step.key} className="relative flex gap-3 pb-5 last:pb-0">
            {index < steps.length - 1 && (
              <span aria-hidden className="absolute top-6 bottom-0 left-[9px] w-px bg-line" />
            )}
            <Icon aria-hidden className={`size-5 shrink-0 ${step.good ? 'text-good' : 'text-critical'}`} />
            <div>
              <p className="font-medium">{step.title}</p>
              <p className="text-[13px] text-muted">{formatDateTime(step.at)}</p>
              {step.text && <p className="mt-1">{step.text}</p>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function RelatedChecks({ incident }: { incident: IncidentDetail }) {
  const filters = useFilters()
  const checks = useQuery(
    queries.checks({
      service_id: incident.service_id,
      from: incident.started_at,
      to: incident.resolved_at ?? undefined,
      page: filters.page,
      page_size: PAGE_SIZE,
    }),
  )
  return (
    <Card title="Checks during this incident" flush>
      <QueryView query={checks}>
        {(page) => (
          <>
            {page.total ? (
              <CheckTable checks={page.items} />
            ) : (
              <EmptyState title="No checks were found for this time" />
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
  )
}

function IncidentDetails({ incident }: { incident: IncidentDetail }) {
  const now = useNow()
  return (
    <>
      <PageHeader title={`Incident ${incident.incident_id}`} description={<IncidentBadge status={incident.status} />} />
      <div className="space-y-6">
        <div className="grid gap-6 xl:grid-cols-2">
          <Card title="Details">
            <Details
              items={[
                [
                  'Service',
                  <TextLink key="service" to={`/services/${incident.service_id}`}>
                    {incident.service_name}
                  </TextLink>,
                ],
                [
                  incident.status === 'open' ? 'Ongoing for' : 'Duration',
                  formatDuration(secondsBetween(incident.started_at, incident.resolved_at ?? now)),
                ],
                ['Started', formatDateTime(incident.started_at)],
                ['Time to detect', formatDuration(secondsBetween(incident.started_at, incident.detected_at))],
                ['Resolved', incident.resolved_at ? formatDateTime(incident.resolved_at) : 'Not yet'],
              ]}
            />
          </Card>
          <Card title="Timeline">
            <Timeline incident={incident} />
          </Card>
        </div>
        <RelatedChecks incident={incident} />
      </div>
    </>
  )
}

function IncidentLoader({ id }: { id: number }) {
  const incident = useQuery(queries.incident(id))
  return <QueryView query={incident}>{(data) => <IncidentDetails incident={data} />}</QueryView>
}

export function IncidentPage() {
  const id = useIdParam()
  return id ? <IncidentLoader id={id} /> : <NotFoundPage />
}
