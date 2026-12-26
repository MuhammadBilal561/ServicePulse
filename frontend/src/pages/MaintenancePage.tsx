import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { CalendarClock, CircleCheck, CircleSlash, Wrench, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { api } from '../api'
import { errorMessage } from '../api/client'
import { queries, useSave } from '../api/queries'
import type { MaintenanceWindow } from '../api/types'
import { FilterBar, Input, Textarea } from '../components/form'
import { ConfirmDialog, Modal } from '../components/Modal'
import { ServiceSelect } from '../components/pickers'
import { QueryView } from '../components/QueryView'
import { Badge } from '../components/StatusBadge'
import { Pagination, Table, Td } from '../components/Table'
import { useToast } from '../components/toast-context'
import { Alert, Button, Card, EmptyState, PageHeader, TextLink } from '../components/ui'
import { formatDateTime, fromLocalInput, toLocalInput } from '../lib/format'
import { optionalText, showFormError } from '../lib/forms'
import { windowState, type WindowState } from '../lib/maintenance'
import { useFilters } from '../lib/useFilters'
import { useNow } from '../lib/useNow'

const PAGE_SIZE = 20

const STATES: Record<WindowState, [LucideIcon, string, string]> = {
  'in progress': [Wrench, 'text-link', 'In progress'],
  scheduled: [CalendarClock, 'text-link', 'Scheduled'],
  finished: [CircleCheck, 'text-neutral', 'Finished'],
  cancelled: [CircleSlash, 'text-neutral', 'Cancelled'],
}

const schema = z
  .object({
    service_id: z.string().min(1, 'Choose a service'),
    name: z.string().trim().min(1, 'Enter a name').max(150, 'Use 150 characters or fewer'),
    starts_at: z.string().min(1, 'Enter a start time'),
    ends_at: z.string().min(1, 'Enter an end time'),
    description: z.string(),
  })
  .refine((v) => !v.starts_at || !v.ends_at || v.starts_at < v.ends_at, {
    path: ['ends_at'],
    message: 'Must be after the start',
  })

/** The inputs hold whole minutes, so a time that wasn't changed is sent back as it was. */
const toUtc = (local: string, saved?: string) =>
  saved && toLocalInput(saved) === local ? saved : fromLocalInput(local)

function WindowForm({ window, onClose }: { window: MaintenanceWindow | null; onClose: () => void }) {
  const toast = useToast()
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      service_id: window ? String(window.service_id) : '',
      name: window?.name ?? '',
      starts_at: window ? toLocalInput(window.starts_at) : '',
      ends_at: window ? toLocalInput(window.ends_at) : '',
      description: window?.description ?? '',
    },
  })
  const save = useSave(
    (values: z.infer<typeof schema>) => {
      const body = {
        name: values.name,
        description: optionalText(values.description),
        starts_at: toUtc(values.starts_at, window?.starts_at),
        ends_at: toUtc(values.ends_at, window?.ends_at),
      }
      return window
        ? api.maintenance.update(window.maintenance_window_id, body)
        : api.maintenance.create({ ...body, service_id: Number(values.service_id) })
    },
    {
      onSuccess: () => {
        toast(window ? 'Maintenance window saved' : 'Maintenance window scheduled')
        onClose()
      },
      onError: (error) => showFormError(error, setError, ['service_id', 'name', 'starts_at', 'ends_at', 'description']),
    },
  )
  const { errors } = formState
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  return (
    <Modal title={window ? 'Edit maintenance window' : 'New maintenance window'} onClose={onClose}>
      <form noValidate className="space-y-4" onSubmit={handleSubmit((values) => save.mutate(values))}>
        {errors.root && <Alert>{errors.root.message}</Alert>}
        {window ? (
          <p>
            <span className="text-muted">Service:</span> {window.service_name}
          </p>
        ) : (
          <ServiceSelect
            label="Service"
            placeholder="Choose a service"
            error={errors.service_id?.message}
            {...register('service_id')}
          />
        )}
        <Input label="Name" error={errors.name?.message} {...register('name')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Starts" type="datetime-local" error={errors.starts_at?.message} {...register('starts_at')} />
          <Input label="Ends" type="datetime-local" error={errors.ends_at?.message} {...register('ends_at')} />
        </div>
        <p className="text-[13px] text-muted">Times are in your time zone ({zone}).</p>
        <Textarea label="Description" optional error={errors.description?.message} {...register('description')} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" busy={save.isPending}>
            {window ? 'Save' : 'Schedule'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function MaintenancePage() {
  const now = useNow()
  const toast = useToast()
  const filters = useFilters()
  const serviceId = filters.id('service_id')
  const windows = useQuery(queries.maintenance({ service_id: serviceId, page: filters.page, page_size: PAGE_SIZE }))
  const [editing, setEditing] = useState<MaintenanceWindow | 'new' | null>(null)
  const [cancelling, setCancelling] = useState<MaintenanceWindow | null>(null)
  const cancel = useSave((id: number) => api.maintenance.update(id, { is_active: false }), {
    onSuccess: () => {
      setCancelling(null)
      toast('Maintenance window cancelled')
    },
  })

  return (
    <>
      <PageHeader
        title="Maintenance"
        description="Planned work on one service. Failures during a window are marked as maintenance."
        actions={<Button onClick={() => setEditing('new')}>New window</Button>}
      />
      <FilterBar onClear={serviceId ? () => filters.set({ service_id: '' }) : undefined}>
        <ServiceSelect
          label="Service"
          placeholder="All services"
          value={serviceId ?? ''}
          onChange={(e) => filters.set({ service_id: e.target.value })}
        />
      </FilterBar>
      <Card flush>
        <QueryView query={windows}>
          {(page) => (
            <>
              {page.total === 0 ? (
                <EmptyState
                  title={serviceId ? 'No maintenance windows for this service' : 'No maintenance windows yet'}
                >
                  Schedule one before planned work, so it doesn’t look like a failure.
                </EmptyState>
              ) : (
                <Table
                  label="Maintenance windows"
                  columns={[
                    { label: 'Name' },
                    { label: 'Service' },
                    { label: 'State' },
                    { label: 'Starts' },
                    { label: 'Ends' },
                    { label: 'Actions', hidden: true },
                  ]}
                >
                  {page.items.map((window) => {
                    const state = windowState(window, now)
                    const [icon, color, label] = STATES[state]
                    const open = state === 'scheduled' || state === 'in progress'
                    return (
                      <tr key={window.maintenance_window_id}>
                        <Td wrap>
                          <span className="font-medium">{window.name}</span>
                          {window.description && <p className="text-[13px] text-muted">{window.description}</p>}
                        </Td>
                        <Td>
                          <TextLink to={`/services/${window.service_id}`}>{window.service_name}</TextLink>
                        </Td>
                        <Td>
                          <Badge icon={icon} color={color}>
                            {label}
                          </Badge>
                        </Td>
                        <Td>{formatDateTime(window.starts_at)}</Td>
                        <Td>{formatDateTime(window.ends_at)}</Td>
                        <Td className="text-right">
                          {open && (
                            <>
                              <Button
                                variant="ghost"
                                small
                                aria-label={`Edit ${window.name}`}
                                onClick={() => setEditing(window)}
                              >
                                Edit
                              </Button>
                              <Button
                                variant="ghost"
                                small
                                aria-label={`Cancel ${window.name}`}
                                onClick={() => {
                                  cancel.reset()
                                  setCancelling(window)
                                }}
                              >
                                Cancel
                              </Button>
                            </>
                          )}
                        </Td>
                      </tr>
                    )
                  })}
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
      {editing && <WindowForm window={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {cancelling && (
        <ConfirmDialog
          title={`Cancel ${cancelling.name}?`}
          confirmLabel="Cancel window"
          dismissLabel="Keep it"
          busy={cancel.isPending}
          error={cancel.isError ? errorMessage(cancel.error) : null}
          onConfirm={() => cancel.mutate(cancelling.maintenance_window_id)}
          onClose={() => setCancelling(null)}
        >
          Failures of {cancelling.service_name} will count as real failures again.
        </ConfirmDialog>
      )}
    </>
  )
}
