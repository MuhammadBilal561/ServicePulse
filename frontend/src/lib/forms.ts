import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'

import { ApiError, errorMessage } from '../api/client'

/** Puts a failed request on the form: next to its fields where possible, else above it. */
export function showFormError<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
) {
  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {}
  const known = fields.filter((field) => fieldErrors[field])
  known.forEach((field, index) =>
    setError(field, { type: 'server', message: fieldErrors[field] }, { shouldFocus: index === 0 }),
  )
  const unknown = Object.keys(fieldErrors).filter((field) => !(known as string[]).includes(field))
  if (!known.length || unknown.length) {
    const extra = unknown.map((field) => `${field}: ${fieldErrors[field]}`).join('. ')
    setError('root', { type: 'server', message: extra || errorMessage(error) })
  }
}

/** A 404 from login or register means the backend has no such endpoint yet, not a missing record. */
export const explainMissingAuth = (error: unknown) =>
  error instanceof ApiError && error.status === 404
    ? new ApiError(404, 'The backend doesn’t support accounts yet.')
    : error

export const optionalText = (value: string) => value.trim() || null
