import { PageHeader } from '../components/ui'
import { useFilters } from '../lib/useFilters'
import { Channels } from './notifications/Channels'
import { Logs } from './notifications/Logs'
import { Rules } from './notifications/Rules'

const TABS = [
  { id: 'channels', label: 'Channels', Content: Channels },
  { id: 'rules', label: 'Rules', Content: Rules },
  { id: 'log', label: 'Log', Content: Logs },
] as const

export function NotificationsPage() {
  const filters = useFilters()
  const { id: current, label, Content } = TABS.find((tab) => tab.id === filters.get('tab')) ?? TABS[0]
  return (
    <>
      <PageHeader title="Notifications" description="Who is told when an incident opens or is resolved." />
      <div role="group" aria-label="Section" className="mb-5 flex gap-1 border-b border-line">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={tab.id === current}
            onClick={() => filters.set({ tab: tab.id, status: '' })}
            className={`-mb-px min-h-10 border-b-2 px-4 py-2 font-medium ${
              tab.id === current ? 'border-link text-link' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <section aria-label={label}>
        <Content />
      </section>
    </>
  )
}
