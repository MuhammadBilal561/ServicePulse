import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { api } from '../api'
import { queries, useSave } from '../api/queries'
import type { MonitorConfig } from '../api/types'
import { Checkbox, Input } from '../components/form'
import { QueryView } from '../components/QueryView'
import { useToast } from '../components/toast-context'
import { Alert, Button, Card } from '../components/ui'
import { showFormError } from '../lib/forms'

// The upper limit is that of the integer column.
const seconds = z
  .number('Enter a number of seconds')
  .int('Use a whole number')
  .min(1, 'Must be above 0')
  .max(2_147_483_647, 'This number is too large')

const schema = z
  .object({ interval_seconds: seconds, timeout_seconds: seconds, is_enabled: z.boolean() })
  .refine((values) => values.timeout_seconds <= values.interval_seconds, {
    path: ['timeout_seconds'],
    message: 'Must not be longer than the interval',
  })

function SettingsForm({ config }: { config: MonitorConfig }) {
  const toast = useToast()
  const { register, handleSubmit, setError, formState, reset } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      interval_seconds: config.interval_seconds,
      timeout_seconds: config.timeout_seconds,
      is_enabled: config.is_enabled,
    },
  })
  const save = useSave((values: z.infer<typeof schema>) => api.monitoring.saveConfig(config.service_id, values), {
    onSuccess: ({ interval_seconds, timeout_seconds, is_enabled }) => {
      reset({ interval_seconds, timeout_seconds, is_enabled })
      toast('Monitoring settings saved')
    },
    onError: (error) => showFormError(error, setError, ['interval_seconds', 'timeout_seconds', 'is_enabled']),
  })
  const { errors, isDirty } = formState

  return (
    <form noValidate className="space-y-4" onSubmit={handleSubmit((values) => save.mutate(values))}>
      {errors.root && <Alert>{errors.root.message}</Alert>}
      <Checkbox
        label="Monitoring enabled"
        hint="Turn this off to pause checks and keep the settings."
        {...register('is_enabled')}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Interval (seconds)"
          type="number"
          inputMode="numeric"
          min={1}
          hint="Time between checks"
          error={errors.interval_seconds?.message}
          {...register('interval_seconds', { valueAsNumber: true })}
        />
        <Input
          label="Timeout (seconds)"
          type="number"
          inputMode="numeric"
          min={1}
          hint="How long to wait for a reply"
          error={errors.timeout_seconds?.message}
          {...register('timeout_seconds', { valueAsNumber: true })}
        />
      </div>
      <div className="flex justify-end gap-2">
        {isDirty && (
          <Button variant="secondary" onClick={() => reset()}>
            Undo changes
          </Button>
        )}
        <Button type="submit" busy={save.isPending} disabled={!isDirty}>
          Save settings
        </Button>
      </div>
    </form>
  )
}

export function MonitorSettings({ serviceId }: { serviceId: number }) {
  const config = useQuery(queries.monitorConfig(serviceId))
  return (
    <Card title="Monitoring settings">
      <QueryView query={config}>{(data) => <SettingsForm config={data} />}</QueryView>
    </Card>
  )
}
