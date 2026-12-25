import type { EventType } from '../api/types'

export const eventLabel = (type: EventType) => (type === 'opened' ? 'Incident opens' : 'Incident is resolved')
