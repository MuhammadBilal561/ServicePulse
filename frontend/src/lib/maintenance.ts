import type { MaintenanceWindow } from '../api/types'

export type WindowState = 'in progress' | 'scheduled' | 'finished' | 'cancelled'

export function windowState(
  window: Pick<MaintenanceWindow, 'starts_at' | 'ends_at' | 'is_active'>,
  now: number,
): WindowState {
  if (!window.is_active) return 'cancelled'
  if (now < Date.parse(window.starts_at)) return 'scheduled'
  return now < Date.parse(window.ends_at) ? 'in progress' : 'finished'
}
