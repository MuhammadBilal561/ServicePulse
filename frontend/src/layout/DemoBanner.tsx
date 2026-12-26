import { FlaskConical } from 'lucide-react'

export const isDemo = import.meta.env.VITE_DEMO_DATA === 'true'

/** Always visible while demo data is on, so it can't be taken for real monitoring. */
export function DemoBanner({ show = isDemo }: { show?: boolean }) {
  if (!show) return null
  const areas = import.meta.env.VITE_DEMO_AREAS
  const some = areas && areas !== 'all'
  return (
    <aside
      aria-label="Demo data notice"
      className="flex items-center justify-center gap-2 bg-warning px-4 py-1.5 text-center text-[13px] font-medium text-[#0b0b0b]"
    >
      <FlaskConical aria-hidden className="size-4 shrink-0" />
      {some
        ? `Demo data in: ${areas}. These parts are not real monitoring results.`
        : 'Demo data. These are not real monitoring results, and changes are lost on reload.'}
    </aside>
  )
}
