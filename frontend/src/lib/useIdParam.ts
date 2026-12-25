import { useParams } from 'react-router'

/** The :id from the address, or null when it can't be a database id. */
export function useIdParam() {
  const id = Number(useParams().id)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}
