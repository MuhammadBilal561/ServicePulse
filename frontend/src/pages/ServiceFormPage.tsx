import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { z } from 'zod'

import { api } from '../api'
import { queries, useSave } from '../api/queries'
import type { Service, ServiceGroup, Target } from '../api/types'
import { Input, Select, Textarea } from '../components/form'
import { QueryView } from '../components/QueryView'
import { useToast } from '../components/toast-context'
import { Alert, Button, ButtonLink, Card, EmptyState, PageHeader } from '../components/ui'
import { optionalText, showFormError } from '../lib/forms'
import { useIdParam } from '../lib/useIdParam'
import { NotFoundPage } from './ErrorPages'

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(150, 'Use 150 characters or fewer'),
  group_id: z.string().min(1, 'Choose a group'),
  target_key: z.string().min(1, 'Choose a target'),
  description: z.string(),
})

function ServiceForm({ service, groups, targets }: { service?: Service; groups: ServiceGroup[]; targets: Target[] }) {
  const navigate = useNavigate()
  const toast = useToast()
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: service?.name ?? '',
      group_id: service ? String(service.group_id) : '',
      target_key: service?.target_key ?? '',
      description: service?.description ?? '',
    },
  })
  const save = useSave(
    (values: z.infer<typeof schema>) => {
      const body = {
        name: values.name,
        group_id: Number(values.group_id),
        target_key: values.target_key,
        description: optionalText(values.description),
      }
      return service ? api.services.update(service.service_id, body) : api.services.create(body)
    },
    {
      onSuccess: (saved) => {
        toast(service ? 'Service saved' : 'Service created')
        void navigate(`/services/${saved.service_id}`)
      },
      onError: (error) => showFormError(error, setError, ['name', 'group_id', 'target_key', 'description']),
    },
  )
  const { errors } = formState
  // A service keeps showing its own group or target, even one that is no longer offered.
  const usable = groups.filter((g) => g.is_active || g.group_id === service?.group_id)
  const missingTarget = service && !targets.some((t) => t.target_key === service.target_key)

  if (!usable.length) {
    return (
      <EmptyState title="You need a group first" action={<ButtonLink to="/groups">Go to groups</ButtonLink>}>
        Every service belongs to an active group.
      </EmptyState>
    )
  }
  return (
    <form noValidate className="space-y-4" onSubmit={handleSubmit((values) => save.mutate(values))}>
      {errors.root && <Alert>{errors.root.message}</Alert>}
      <Input label="Name" error={errors.name?.message} {...register('name')} />
      <Select label="Group" error={errors.group_id?.message} {...register('group_id')}>
        <option value="">Choose a group</option>
        {usable.map((g) => (
          <option key={g.group_id} value={g.group_id}>
            {g.name}
          </option>
        ))}
      </Select>
      <Select
        label="Target"
        hint="What gets checked. Only approved targets are listed."
        error={errors.target_key?.message}
        {...register('target_key')}
      >
        <option value="">Choose a target</option>
        {missingTarget && <option value={service.target_key}>{service.target_key}</option>}
        {targets.map((t) => (
          <option key={t.target_key} value={t.target_key}>{`${t.label} (${t.target_key})`}</option>
        ))}
      </Select>
      <Textarea label="Description" optional error={errors.description?.message} {...register('description')} />
      <div className="flex justify-end gap-2">
        <ButtonLink variant="secondary" to={service ? `/services/${service.service_id}` : '/services'}>
          Cancel
        </ButtonLink>
        <Button type="submit" busy={save.isPending}>
          {service ? 'Save' : 'Create service'}
        </Button>
      </div>
    </form>
  )
}

function FormCard({ service }: { service?: Service }) {
  const groups = useQuery(queries.groups())
  const targets = useQuery(queries.targets())
  return (
    <Card className="max-w-2xl">
      <QueryView query={groups}>
        {(groupList) => (
          <QueryView query={targets}>
            {(targetList) => <ServiceForm service={service} groups={groupList} targets={targetList} />}
          </QueryView>
        )}
      </QueryView>
    </Card>
  )
}

export function NewServicePage() {
  return (
    <>
      <PageHeader
        title="New service"
        description="Monitoring starts with a check every 60 seconds. You can change this afterwards."
      />
      <FormCard />
    </>
  )
}

function EditService({ id }: { id: number }) {
  const service = useQuery(queries.service(id))
  return (
    <>
      <PageHeader title="Edit service" />
      <QueryView query={service}>{(data) => <FormCard service={data} />}</QueryView>
    </>
  )
}

export function EditServicePage() {
  const id = useIdParam()
  return id ? <EditService id={id} /> : <NotFoundPage />
}
