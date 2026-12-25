import { useQuery } from '@tanstack/react-query'
import { CircleCheck, CircleX, LoaderCircle } from 'lucide-react'

import { ApiError } from '../api/client'
import { queries } from '../api/queries'
import { Badge } from '../components/StatusBadge'
import { isDemo } from './DemoBanner'

/** The state of ServicePulse itself, from the backend's own health check. */
export function BackendStatus({ show = !isDemo }: { show?: boolean }) {
  const health = useQuery({ ...queries.health(), enabled: show })
  if (!show) return null
  return (
    <div role="status" className="text-[13px] text-muted">
      {health.isPending ? (
        <Badge icon={LoaderCircle} color="text-neutral">
          Checking the backend
        </Badge>
      ) : health.isSuccess ? (
        <Badge icon={CircleCheck} color="text-good">
          Backend online
        </Badge>
      ) : (
        <Badge icon={CircleX} color="text-critical">
          {health.error instanceof ApiError && health.error.status === 503
            ? 'Backend has no database'
            : 'Backend offline'}
        </Badge>
      )}
    </div>
  )
}
