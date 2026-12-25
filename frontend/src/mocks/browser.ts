import { setupWorker } from 'msw/browser'

import { createHandlers, parseAreas } from './handlers'

export function startDemoData() {
  return setupWorker(...createHandlers(parseAreas(import.meta.env.VITE_DEMO_AREAS))).start({
    onUnhandledFrame: 'bypass',
    quiet: true,
  })
}
