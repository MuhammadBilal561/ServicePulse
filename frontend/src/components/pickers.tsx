import { useQuery } from '@tanstack/react-query'
import type { ComponentProps } from 'react'

import { queries } from '../api/queries'
import { Select } from './form'

type Props = Omit<ComponentProps<typeof Select>, 'children'> & { placeholder: string }

export function ServiceSelect({ placeholder, error, ...props }: Props) {
  const services = useQuery(queries.allServices())
  return (
    <Select {...props} error={error ?? (services.isError ? 'The services could not be loaded.' : undefined)}>
      <option value="">{services.isPending ? 'Loading…' : placeholder}</option>
      {services.data?.map((s) => (
        <option key={s.service_id} value={s.service_id}>
          {s.name}
          {s.is_active ? '' : ' (deactivated)'}
        </option>
      ))}
    </Select>
  )
}

export function GroupSelect({ placeholder, error, ...props }: Props) {
  const groups = useQuery(queries.groups())
  return (
    <Select {...props} error={error ?? (groups.isError ? 'The groups could not be loaded.' : undefined)}>
      <option value="">{groups.isPending ? 'Loading…' : placeholder}</option>
      {groups.data?.map((g) => (
        <option key={g.group_id} value={g.group_id}>
          {g.name}
        </option>
      ))}
    </Select>
  )
}
