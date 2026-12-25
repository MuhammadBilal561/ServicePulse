import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { api } from '../api'
import { errorMessage } from '../api/client'
import { queries, useSave } from '../api/queries'
import type { ServiceGroup } from '../api/types'
import { Input, Textarea } from '../components/form'
import { ConfirmDialog, Modal } from '../components/Modal'
import { QueryView } from '../components/QueryView'
import { ActiveBadge } from '../components/StatusBadge'
import { Table, Td } from '../components/Table'
import { useToast } from '../components/toast-context'
import { Alert, Button, Card, EmptyState, PageHeader, TextLink } from '../components/ui'
import { NONE } from '../lib/format'
import { optionalText, showFormError } from '../lib/forms'

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(100, 'Use 100 characters or fewer'),
  description: z.string(),
})

function GroupForm({ group, onClose }: { group: ServiceGroup | null; onClose: () => void }) {
  const toast = useToast()
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: group?.name ?? '', description: group?.description ?? '' },
  })
  const save = useSave(
    (values: z.infer<typeof schema>) => {
      const body = { name: values.name, description: optionalText(values.description) }
      return group ? api.groups.update(group.group_id, body) : api.groups.create(body)
    },
    {
      onSuccess: () => {
        toast(group ? 'Group saved' : 'Group created')
        onClose()
      },
      onError: (error) => showFormError(error, setError, ['name', 'description']),
    },
  )
  const { errors } = formState
  return (
    <Modal title={group ? 'Edit group' : 'New group'} onClose={onClose}>
      <form noValidate className="space-y-4" onSubmit={handleSubmit((values) => save.mutate(values))}>
        {errors.root && <Alert>{errors.root.message}</Alert>}
        <Input label="Name" error={errors.name?.message} {...register('name')} />
        <Textarea label="Description" optional error={errors.description?.message} {...register('description')} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" busy={save.isPending}>
            {group ? 'Save' : 'Create group'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function GroupsPage() {
  const toast = useToast()
  const groups = useQuery(queries.groups())
  const [editing, setEditing] = useState<ServiceGroup | 'new' | null>(null)
  const [deactivating, setDeactivating] = useState<ServiceGroup | null>(null)
  const toggle = useSave((group: ServiceGroup) => api.groups.update(group.group_id, { is_active: !group.is_active }), {
    onSuccess: (group) => {
      setDeactivating(null)
      toast(group.is_active ? 'Group reactivated' : 'Group deactivated')
    },
  })

  return (
    <>
      <PageHeader
        title="Groups"
        description="Every service belongs to one group."
        actions={<Button onClick={() => setEditing('new')}>New group</Button>}
      />
      {toggle.isError && !deactivating && (
        <div className="mb-4">
          <Alert>{errorMessage(toggle.error)}</Alert>
        </div>
      )}
      <Card flush>
        <QueryView query={groups}>
          {(items) =>
            items.length === 0 ? (
              <EmptyState
                title="No groups yet"
                action={<Button onClick={() => setEditing('new')}>Create a group</Button>}
              >
                Create a group first, then add services to it.
              </EmptyState>
            ) : (
              <Table
                label="Groups"
                columns={[
                  { label: 'Name' },
                  { label: 'Description' },
                  { label: 'Services', numeric: true },
                  { label: 'State' },
                  { label: 'Actions', hidden: true },
                ]}
              >
                {items.map((group) => (
                  <tr key={group.group_id}>
                    <Td className="font-medium">{group.name}</Td>
                    <Td wrap>{group.description ?? NONE}</Td>
                    <Td numeric>
                      <TextLink
                        to={`/services?group_id=${group.group_id}`}
                        aria-label={`${group.service_count} services in ${group.name}`}
                      >
                        {group.service_count}
                      </TextLink>
                    </Td>
                    <Td>
                      <ActiveBadge active={group.is_active} />
                    </Td>
                    <Td className="text-right">
                      <Button variant="ghost" small aria-label={`Edit ${group.name}`} onClick={() => setEditing(group)}>
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        small
                        disabled={toggle.isPending}
                        aria-label={`${group.is_active ? 'Deactivate' : 'Reactivate'} ${group.name}`}
                        onClick={() => {
                          toggle.reset()
                          if (group.is_active) setDeactivating(group)
                          else toggle.mutate(group)
                        }}
                      >
                        {group.is_active ? 'Deactivate' : 'Reactivate'}
                      </Button>
                    </Td>
                  </tr>
                ))}
              </Table>
            )
          }
        </QueryView>
      </Card>
      {editing && <GroupForm group={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {deactivating && (
        <ConfirmDialog
          title={`Deactivate ${deactivating.name}?`}
          confirmLabel="Deactivate"
          busy={toggle.isPending}
          error={toggle.isError ? errorMessage(toggle.error) : null}
          onConfirm={() => toggle.mutate(deactivating)}
          onClose={() => setDeactivating(null)}
        >
          You won’t be able to add services to this group. Services already in it keep their own state.
        </ConfirmDialog>
      )}
    </>
  )
}
