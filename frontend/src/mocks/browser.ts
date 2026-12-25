import { setupWorker } from 'msw/browser'

import { createHandlers, parseAreas } from './handlers'

export function startDemoData() {
  return setupWorker(...createHandlers(parseAreas(import.meta.env.VITE_DEMO_AREAS))).start({
    // MSW 3 renamed onUnhandledRequest to this. The old name is ignored.
    onUnhandledFrame: 'bypass',
    quiet: true,
  })
}
