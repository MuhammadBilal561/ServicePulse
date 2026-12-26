import { useSearchParams } from 'react-router'

/** List filters kept in the address, so they survive reload, sharing and Back. */
export function useFilters() {
  const [params, setParams] = useSearchParams()

  const set = (changes: Record<string, string>) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        // Any new filter starts again from the first page.
        next.delete('page')
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        return next
      },
      { replace: true },
    )

  const get = (key: string) => params.get(key) ?? ''
  /** The value if it is one of the allowed ones, so a hand-typed address can't break a request. */
  const oneOf = <T extends string>(key: string, allowed: readonly T[]) => allowed.find((value) => value === get(key))
  const id = (key: string) => {
    const value = Number(get(key))
    return Number.isSafeInteger(value) && value > 0 ? value : undefined
  }

  return { get, set, oneOf, id, page: id('page') ?? 1 }
}
