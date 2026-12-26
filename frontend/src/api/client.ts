import { clearToken, getToken } from './token'

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')
const API_PREFIX = '/api/v1'

type QueryValue = string | number | boolean | null | undefined

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH'
  body?: unknown
  query?: Record<string, QueryValue>
  signal?: AbortSignal
  /** Set to false for login and register, where a 401 is about the form. */
  auth?: boolean
  /** Set to an empty string for the health checks, which live outside the versioned API. */
  prefix?: string
}

export class ApiError extends Error {
  /** HTTP status, or 0 when no usable response arrived. */
  readonly status: number
  /** Messages by field name, from a FastAPI 422 response. */
  readonly fieldErrors: Record<string, string>

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

let unauthorizedListener: (() => void) | null = null

/** Called when a signed-in request is rejected with 401. */
export function onUnauthorized(listener: () => void) {
  unauthorizedListener = listener
  return () => {
    if (unauthorizedListener === listener) unauthorizedListener = null
  }
}

function fallbackMessage(status: number) {
  if (status === 401) return 'You need to sign in to continue.'
  if (status === 403) return 'You don’t have access to this.'
  if (status === 404) return 'We couldn’t find what you were looking for.'
  if (status === 422) return 'Some values were not accepted. Check the form and try again.'
  if (status >= 500) return 'The server had a problem. Try again in a moment.'
  return 'The request could not be completed.'
}

function toApiError(status: number, payload: unknown): ApiError {
  const detail = (payload as { detail?: unknown } | null)?.detail
  if (Array.isArray(detail)) {
    const fields: Record<string, string> = {}
    for (const entry of detail as { loc?: unknown[]; msg?: unknown }[]) {
      const field = entry?.loc?.at(-1)
      if (field !== undefined && typeof entry.msg === 'string') fields[String(field)] ??= entry.msg
    }
    return new ApiError(status, fallbackMessage(status), fields)
  }
  // A 5xx body may hold internals, so it is never shown.
  const message = typeof detail === 'string' && status < 500 ? detail : fallbackMessage(status)
  return new ApiError(status, message)
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, signal, auth = true, prefix = API_PREFIX } = options

  const url = new URL(`${BASE_URL}${prefix}${path}`, window.location.origin)
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value))
  }

  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = auth ? getToken() : null
  if (token) headers.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(url, {
      method,
      headers,
      signal,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError(0, 'We couldn’t reach the server. Check your connection and try again.')
  }

  const text = await response.text()
  let payload: unknown = null
  let isJson = true
  try {
    payload = text ? JSON.parse(text) : null
  } catch {
    isJson = false
  }

  if (!response.ok) {
    // Ignore a late 401 that belongs to a session which has already been replaced.
    if (response.status === 401 && auth && token === getToken()) {
      clearToken()
      unauthorizedListener?.()
    }
    throw toApiError(response.status, payload)
  }
  // A misconfigured proxy or base URL often answers 200 with an HTML page.
  if (!isJson) throw new ApiError(0, 'The server sent a reply we couldn’t read.')
  return payload as T
}

export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : 'Something went wrong. Try again.'
}
