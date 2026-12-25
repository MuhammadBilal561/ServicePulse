import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { api } from '../api'
import { errorMessage } from '../api/client'
import { queries, useSave } from '../api/queries'
import type { Service } from '../api/types'
import { AvailabilityChart, ResponseTimeChart } from '../charts/charts'
import { CheckTable } from '../components/CheckTable'
import { IncidentTable } from '../components/IncidentTable'
import { ConfirmDialog } from '../components/Modal'
import { QueryView } from '../components/QueryView'
import { RangePicker } from '../components/RangePicker'
import { ServiceStatusBadge } from '../components/StatusBadge'
import { useToast } from '../components/toast-context'
import { Alert, Button, ButtonLink, Card, Details, EmptyState, PageHeader, TextLink } from '../components/ui'
import { formatDateTime, NONE } from '../lib/format'
import { RANGE_VALUES } from '../lib/ranges'
import { useFilters } from '../lib/useFilters'
import { useIdParam } from '../lib/useIdParam'
import { NotFoundPage } from './ErrorPages'
import { MonitorSettings } from './MonitorSettings'

function RecentChecks({ serviceId }: { serviceId: number }) {
  const checks = useQuery(queries.checks({ service_id: serviceId, page_size: 10 }))
  return (
    <Card
      title="Recent checks"
      flush
      actions={<TextLink to={`/checks?service_id=${serviceId}`}>Full history</TextLink>}
    >
      <QueryView query={checks}>
        {(page) =>
          page.total ? (
            <CheckTable checks={page.items} />
          ) : (
            <EmptyState title="No checks yet">Results appear here after the first check.</EmptyState>
          )
        }
      </QueryView>
    </Card>
  )
}

function Trends({ serviceId }: { serviceId: number }) {
  const filters = useFilters()
  const range = filters.oneOf('range', RANGE_VALUES) ?? '24h'
  const series = useQuery(queries.timeseries(range, serviceId))
  return (
    <section aria-labelledby="trends">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="trends" className="text-lg font-semibold">
          Trends
        </h2>
        <RangePicker value={range} onChange={(value) => filters.set({ range: value })} />
      </div>
      <QueryView query={series}>
        {(data) => (
          <div className="grid gap-6 xl:grid-cols-2">
            <AvailabilityChart data={data} />
            <ResponseTimeChart data={data} />
          </div>
        )}
      </QueryView>
    </section>
  )
}

function ServiceIncidents({ serviceId }: { serviceId: number }) {
  const incidents = useQuery(queries.incidents({ service_id: serviceId, page_size: 5 }))
  return (
    <Card
      title="Recent incidents"
      flush
      actions={<TextLink to={`/incidents?service_id=${serviceId}`}>All incidents</TextLink>}
    >
      <QueryView query={incidents}>
        {(page) =>
          page.total ? (
            <IncidentTable incidents={page.items} showService={false} />
          ) : (
            <EmptyState title="No incidents so far" />
          )
        }
      </QueryView>
    </Card>
  )
}

function ServiceDetails({ service }: { service: Service }) {
  const toast = useToast()
  const [confirming, setConfirming] = useState(false)
  const toggle = useSave(() => api.services.update(service.service_id, { is_active: !service.is_active }), {
    onSuccess: (saved) => {
      setConfirming(false)
      toast(saved.is_active ? 'Service reactivated' : 'Service deactivated')
    },
  })

  return (
    <>
      <PageHeader
        title={service.name}
        description={<ServiceStatusBadge status={service.current_status} />}
        actions={
          <>
            <ButtonLink variant="secondary" to={`/services/${service.service_id}/edit`}>
              Edit
            </ButtonLink>
            <Button
              variant="secondary"
              busy={toggle.isPending && !confirming}
              onClick={() => {
                toggle.reset()
                if (service.is_active) setConfirming(true)
                else toggle.mutate(undefined)
              }}
            >
              {service.is_active ? 'Deactivate' : 'Reactivate'}
            </Button>
          </>
        }
      />
      <div className="space-y-6">
        {!service.is_active && (
          <Alert tone="info">This service is deactivated, so it isn’t being checked. Its history is kept.</Alert>
        )}
        {service.current_status === 'maintenance' && (
          <Alert tone="info">
            Maintenance is in progress, so failures don’t count.{' '}
            <TextLink to={`/maintenance?service_id=${service.service_id}`}>See the window</TextLink>
          </Alert>
        )}
        {toggle.isError && !confirming && <Alert>{errorMessage(toggle.error)}</Alert>}
        <div className="grid gap-6 xl:grid-cols-2">
          <Card title="Details">
            <Details
              items={[
                ['Group', service.group_name],
                ['Target', service.target_key],
                ['Description', service.description ?? NONE],
                ['Last check', formatDateTime(service.last_check?.checked_at ?? null)],
                ['Created', formatDateTime(service.created_at)],
                ['Last changed', formatDateTime(service.updated_at)],
              ]}
            />
          </Card>
          <MonitorSettings serviceId={service.service_id} />
        </div>
        <Trends serviceId={service.service_id} />
        <ServiceIncidents serviceId={service.service_id} />
        <RecentChecks serviceId={service.service_id} />
      </div>
      {confirming && (
        <ConfirmDialog
          title={`Deactivate ${service.name}?`}
          confirmLabel="Deactivate"
          busy={toggle.isPending}
          error={toggle.isError ? errorMessage(toggle.error) : null}
          onConfirm={() => toggle.mutate(undefined)}
          onClose={() => setConfirming(false)}
        >
          Checks will stop until you reactivate it. Its history and settings are kept.
        </ConfirmDialog>
      )}
    </>
  )
}

function ServiceLoader({ id }: { id: number }) {
  const service = useQuery(queries.service(id))
  return <QueryView query={service}>{(data) => <ServiceDetails key={id} service={data} />}</QueryView>
}

export function ServicePage() {
  const id = useIdParam()
  return id ? <ServiceLoader id={id} /> : <NotFoundPage />
}
