import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'

import { errorMessage } from '../api/client'
import { Alert, Button, ErrorState, Loading } from './ui'

interface Props<T> {
  query: UseQueryResult<T>
  children: (data: T) => ReactNode
  loading?: ReactNode
}

/** Loading, error, stale and ready states for one request. */
export function QueryView<T>({ query, children, loading }: Props<T>) {
  if (query.data === undefined) {
    if (query.isError) return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
    return loading ?? <Loading />
  }
  return (
    <>
      {query.isError && (
        <div className="p-3">
          <Alert>
            Couldn’t refresh, so this may be out of date.{' '}
            <Button variant="ghost" small onClick={() => void query.refetch()}>
              Try again
            </Button>
          </Alert>
        </div>
      )}
      <div
        className={query.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
        aria-busy={query.isPlaceholderData || undefined}
      >
        {children(query.data)}
      </div>
    </>
  )
}
