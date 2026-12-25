import { CircleCheck, CircleHelp, CirclePause, CircleX, Clock, Wrench, type LucideIcon } from 'lucide-react'

import type { CheckResult, IncidentStatus, LogStatus, ServiceStatus } from '../api/types'

/** Always an icon and a word, so the meaning never rests on colour alone. */
export function Badge({ icon: Icon, color, children }: { icon: LucideIcon; color: string; children: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <Icon aria-hidden className={`size-4 shrink-0 ${color}`} />
      {children}
    </span>
  )
}

const SERVICE: Record<ServiceStatus, [LucideIcon, string, string]> = {
  healthy: [CircleCheck, 'text-good', 'Healthy'],
  failing: [CircleX, 'text-critical', 'Failing'],
  maintenance: [Wrench, 'text-link', 'Maintenance'],
  paused: [CirclePause, 'text-neutral', 'Paused'],
  unknown: [CircleHelp, 'text-neutral', 'No checks yet'],
}

export const SERVICE_STATUSES = Object.keys(SERVICE) as ServiceStatus[]
export const serviceStatusLabel = (status: ServiceStatus) => SERVICE[status][2]

export function ServiceStatusBadge({ status }: { status: ServiceStatus }) {
  const [icon, color, label] = SERVICE[status]
  return (
    <Badge icon={icon} color={color}>
      {label}
    </Badge>
  )
}

/** A failure during maintenance is shown as maintenance, never as a real failure. */
export function CheckBadge({ check }: { check: Pick<CheckResult, 'is_success' | 'is_maintenance'> }) {
  if (check.is_maintenance) {
    return (
      <Badge icon={Wrench} color="text-link">
        {check.is_success ? 'Maintenance, passed' : 'Maintenance, failed'}
      </Badge>
    )
  }
  return check.is_success ? (
    <Badge icon={CircleCheck} color="text-good">
      Success
    </Badge>
  ) : (
    <Badge icon={CircleX} color="text-critical">
      Failure
    </Badge>
  )
}

export function IncidentBadge({ status }: { status: IncidentStatus }) {
  return status === 'open' ? (
    <Badge icon={CircleX} color="text-critical">
      Open
    </Badge>
  ) : (
    <Badge icon={CircleCheck} color="text-good">
      Resolved
    </Badge>
  )
}

export function LogBadge({ status }: { status: LogStatus }) {
  if (status === 'sent')
    return (
      <Badge icon={CircleCheck} color="text-good">
        Sent
      </Badge>
    )
  if (status === 'failed')
    return (
      <Badge icon={CircleX} color="text-critical">
        Failed
      </Badge>
    )
  return (
    <Badge icon={Clock} color="text-neutral">
      Pending
    </Badge>
  )
}

export function ActiveBadge({
  active,
  on = 'Active',
  off = 'Inactive',
}: {
  active: boolean
  on?: string
  off?: string
}) {
  return active ? (
    <Badge icon={CircleCheck} color="text-good">
      {on}
    </Badge>
  ) : (
    <Badge icon={CirclePause} color="text-neutral">
      {off}
    </Badge>
  )
}
