import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { api } from '../../api'
import { errorMessage } from '../../api/client'
import { queries, useSave } from '../../api/queries'
import type { NotificationChannel, NotificationRule } from '../../api/types'
import { Select } from '../../components/form'
import { Modal } from '../../components/Modal'
import { ServiceSelect } from '../../components/pickers'
import { QueryView } from '../../components/QueryView'
import { ActiveBadge } from '../../components/StatusBadge'
import { Table, Td } from '../../components/Table'
import { useToast } from '../../components/toast-context'
import { Alert, Button, Card, EmptyState, TextLink } from '../../components/ui'
import { eventLabel } from '../../lib/events'
import { showFormError } from '../../lib/forms'

const schema = z.object({
  service_id: z.string().min(1, 'Choose a service'),
  channel_id: z.string().min(1, 'Choose a channel'),
  event_type: z.enum(['opened', 'resolved']),
})

function RuleForm({ channels, onClose }: { channels: NotificationChannel[]; onClose: () => void }) {
  const toast = useToast()
  const { register, handleSubmit, setError, formState } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { service_id: '', channel_id: '', event_type: 'opened' },
  })
  const save = useSave(
    (values: z.infer<typeof schema>) =>
      api.notifications.createRule({
        service_id: Number(values.service_id),
        channel_id: Number(values.channel_id),
        event_type: values.event_type,
      }),
    {
      onSuccess: () => {
        toast('Rule created')
        onClose()
      },
      onError: (error) => showFormError(error, setError, ['service_id', 'channel_id', 'event_type']),
    },
  )
  const { errors } = formState
  return (
    <Modal title="New rule" onClose={onClose}>
      <form noValidate className="space-y-4" onSubmit={handleSubmit((values) => save.mutate(values))}>
        {errors.root && <Alert>{errors.root.message}</Alert>}
        <ServiceSelect
          label="Service"
          placeholder="Choose a service"
          error={errors.service_id?.message}
          {...register('service_id')}
        />
        <Select label="When" error={errors.event_type?.message} {...register('event_type')}>
          <option value="opened">{eventLabel('opened')}</option>
          <option value="resolved">{eventLabel('resolved')}</option>
        </Select>
        <Select label="Send to" error={errors.channel_id?.message} {...register('channel_id')}>
          <option value="">Choose a channel</option>
          {channels.map((c) => (
            <option key={c.channel_id} value={c.channel_id}>
              {c.is_active ? c.name : `${c.name} (off)`}
            </option>
          ))}
        </Select>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" busy={save.isPending}>
            Create rule
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function Rules() {
  const toast = useToast()
  const rules = useQuery(queries.rules())
  const channels = useQuery(queries.channels())
  const [creating, setCreating] = useState(false)
  const toggle = useSave(
    (rule: NotificationRule) => api.notifications.updateRule(rule.rule_id, { is_enabled: !rule.is_enabled }),
    { onSuccess: (rule) => toast(rule.is_enabled ? 'Rule turned on' : 'Rule turned off') },
  )

  return (
    <>
      {toggle.isError && (
        <div className="mb-4">
          <Alert>{errorMessage(toggle.error)}</Alert>
        </div>
      )}
      <Card
        title="Rules"
        description="Which event of which service goes to which channel."
        actions={
          <Button disabled={!channels.data?.length} onClick={() => setCreating(true)}>
            New rule
          </Button>
        }
        flush
      >
        {channels.data?.length === 0 && (
          <div className="px-4 pb-4 sm:px-5">
            <Alert tone="info">
              Rules need a channel to send to. <TextLink to="/notifications?tab=channels">Add a channel first</TextLink>
              .
            </Alert>
          </div>
        )}
        <QueryView query={rules}>
          {(items) =>
            items.length === 0 ? (
              <EmptyState title="No rules yet">Nobody is notified until there is a rule.</EmptyState>
            ) : (
              <Table
                label="Rules"
                columns={[
                  { label: 'Service' },
                  { label: 'When' },
                  { label: 'Send to' },
                  { label: 'State' },
                  { label: 'Actions', hidden: true },
                ]}
              >
                {items.map((rule) => (
                  <tr key={rule.rule_id}>
                    <Td>
                      <TextLink to={`/services/${rule.service_id}`}>{rule.service_name}</TextLink>
                    </Td>
                    <Td>{eventLabel(rule.event_type)}</Td>
                    <Td>{rule.channel_name}</Td>
                    <Td>
                      <ActiveBadge active={rule.is_enabled} on="On" off="Off" />
                    </Td>
                    <Td className="text-right">
                      <Button
                        variant="ghost"
                        small
                        disabled={toggle.isPending}
                        aria-label={`Turn ${rule.is_enabled ? 'off' : 'on'}: ${rule.service_name}, ${eventLabel(rule.event_type)}, ${rule.channel_name}`}
                        onClick={() => toggle.mutate(rule)}
                      >
                        {rule.is_enabled ? 'Turn off' : 'Turn on'}
                      </Button>
                    </Td>
                  </tr>
                ))}
              </Table>
            )
          }
        </QueryView>
      </Card>
      {creating && channels.data && <RuleForm channels={channels.data} onClose={() => setCreating(false)} />}
    </>
  )
}
