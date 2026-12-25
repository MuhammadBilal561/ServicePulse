import { useEffect, useRef } from 'react'

import { Input } from './form'

/** Waits for a pause in typing. Give it a new key to clear it. */
export function SearchBox({
  label,
  initial,
  onSearch,
}: {
  label: string
  initial: string
  onSearch: (text: string) => void
}) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <Input
      type="search"
      label={label}
      defaultValue={initial}
      onChange={(event) => {
        const text = event.target.value.trim()
        clearTimeout(timer.current)
        timer.current = setTimeout(() => onSearch(text), 300)
      }}
    />
  )
}
