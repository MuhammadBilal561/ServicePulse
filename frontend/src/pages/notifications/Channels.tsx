import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'

import { api } from '../../api'
import { ApiError, errorMessage } from '../../api/client'
import { queries, useSave } from '../../api/queries'
import type { NotificationChannel } from '../../api/types'
import { Input, Select } from '../../components/form'
import { Modal } from '../../components/Modal'
import { QueryView } from '../../components/QueryView'
import { ActiveBadge } from '../../components/StatusBadge'
import { Table, Td } from '../../components/Table'
import { useToast } from '../../components/toast-context'
import { Alert, Button, Card, EmptyState } from '../../components/ui'
import { showFormError } from '../../lib/forms'

function isPlainHttpsUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch {
    return false
  }
}

const schema = z
  .object({
    name: z.string().trim().min(1, 'Enter a name').max(100, 'Use 100 characters or fewer'),
    channel_type: z.enum(['email', 'webhook']),
    destination: z.string().trim(),
  })
  .superRefine((values, context) => {
    const email = values.channel_type === 'email'
    const valid = email ? z.email().safeParse(values.destination).success : isPlainHttpsUrl(values.destination)
    if (!valid) {
      context.addIssue({
        code: 'custom',
        path: ['destination'],
        message: email ? 'Enter a valid email address' : 'Enter an https:// address without a user name or password',
      })
    }
  })

function ChannelForm({ channel, onClose }: { channel: NotificationChannel | null; onClose: () => void }) {
  const toast = useToast()
  const { register, handleSubmit, setError, control, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: channel?.name ?? '',
      channel_type: channel?.channel_type ?? 'email',
      destination: channel?.config.address ?? channel?.config.url ?? '',
    },
  })
  const type = useWatch({ control, name: 'channel_type' })
  const save = useSave(
    (values: z.infer<typeof schema>) => {
      const own = values.channel_type === 'email' ? { address: values.destination } : { url: values.destination }
      // Keeps settings in config that this form doesn't know about.
      const config = { ...channel?.config, ...own }
      return channel
        ? api.notifications.updateChannel(channel.channel_id, { name: values.name, config })
        : api.notifications.createChannel({ name: values.name, channel_type: values.channel_type, config })
    },
    {
      onSuccess: () => {
        toast(channel ? 'Channel saved' : 'Channel created')
        onClose()
      },
      onError: (error) => {
        // The API names the part of config that is wrong; the form has one field for it.
        const { address, url, config, ...rest } = error instanceof ApiError ? error.fieldErrors : {}
        const destination = address ?? url ?? config
        showFormError(
          destination && error instanceof ApiError
            ? new ApiError(error.status, error.message, { ...rest, destination })
            : error,
          setError,
          ['name', 'channel_type', 'destination'],
        )
      },
    },
  )
  const { errors } = formState
  return (
    <Modal title={channel ? 'Edit channel' : 'New channel'} onClose={onClose}>
      <form noValidate className="space-y-4" onSubmit={handleSubmit((values) => save.mutate(values))}>
        {errors.root && <Alert>{errors.root.message}</Alert>}
        <Input label="Name" error={errors.name?.message} {...register('name')} />
        {!channel && (
          <Select label="Type" error={errors.channel_type?.message} {...register('channel_type')}>
            <option value="email">Email</option>
            <option value="webhook">Webhook</option>
          </Select>
        )}
        {type === 'email' ? (
          <Input label="Email address" type="email" error={errors.destination?.message} {...register('destination')} />
        ) : (
          <Input
            label="Webhook address"
            type="url"
            placeholder="https://"
            hint="Saved as plain text, so don’t use an address that holds a password or secret key."
            error={errors.destination?.message}
            {...register('destination')}
          />
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" busy={save.isPending}>
            {channel ? 'Save' : 'Create channel'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function Channels() {
  const toast = useToast()
  const channels = useQuery(queries.channels())
  const [editing, setEditing] = useState<NotificationChannel | 'new' | null>(null)
  const toggle = useSave(
    (c: NotificationChannel) => api.notifications.updateChannel(c.channel_id, { is_active: !c.is_active }),
    { onSuccess: (c) => toast(c.is_active ? 'Channel turned on' : 'Channel turned off') },
  )

  return (
    <>
      {toggle.isError && (
        <div className="mb-4">
          <Alert>{errorMessage(toggle.error)}</Alert>
        </div>
      )}
      <Card
        title="Channels"
        description="Where notifications are sent."
        actions={<Button onClick={() => setEditing('new')}>New channel</Button>}
        flush
      >
        <QueryView query={channels}>
          {(items) =>
            items.length === 0 ? (
              <EmptyState title="No channels yet">
                Add an email address or webhook, then a rule that uses it.
              </EmptyState>
            ) : (
              <Table
                label="Channels"
                columns={[
                  { label: 'Name' },
                  { label: 'Type' },
                  { label: 'Sends to' },
                  { label: 'State' },
                  { label: 'Actions', hidden: true },
                ]}
              >
                {items.map((channel) => (
                  <tr key={channel.channel_id}>
                    <Td className="font-medium">{channel.name}</Td>
                    <Td>{channel.channel_type === 'email' ? 'Email' : 'Webhook'}</Td>
                    <Td wrap className="break-all">
                      {channel.config.address ?? channel.config.url}
                    </Td>
                    <Td>
                      <ActiveBadge active={channel.is_active} on="On" off="Off" />
                    </Td>
                    <Td className="text-right">
                      <Button
                        variant="ghost"
                        small
                        aria-label={`Edit ${channel.name}`}
                        onClick={() => setEditing(channel)}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        small
                        disabled={toggle.isPending}
                        aria-label={`Turn ${channel.is_active ? 'off' : 'on'} ${channel.name}`}
                        onClick={() => toggle.mutate(channel)}
                      >
                        {channel.is_active ? 'Turn off' : 'Turn on'}
                      </Button>
                    </Td>
                  </tr>
                ))}
              </Table>
            )
          }
        </QueryView>
      </Card>
      {editing && <ChannelForm channel={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  )
}
