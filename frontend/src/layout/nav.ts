import { Activity, FolderTree, LayoutDashboard, Server, type LucideIcon } from 'lucide-react'

export const NAV: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/services', label: 'Services', icon: Server },
  { to: '/groups', label: 'Groups', icon: FolderTree },
  { to: '/checks', label: 'Check history', icon: Activity },
]
