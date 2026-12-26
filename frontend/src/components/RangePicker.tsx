import type { TimeRange } from '../api/types'
import { RANGES } from '../lib/ranges'

export function RangePicker({ value, onChange }: { value: TimeRange; onChange: (value: TimeRange) => void }) {
  return (
    <div
      role="group"
      aria-label="Time range"
      className="inline-flex rounded-md border border-line-strong bg-surface p-0.5"
    >
      {RANGES.map((range) => (
        <button
          key={range.value}
          type="button"
          aria-pressed={range.value === value}
          onClick={() => onChange(range.value)}
          className={`min-h-9 rounded px-3 py-1 font-medium ${
            range.value === value ? 'bg-accent text-white' : 'text-muted hover:bg-subtle hover:text-ink'
          }`}
        >
          {range.label}
        </button>
      ))}
    </div>
  )
}
