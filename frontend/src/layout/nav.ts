import {
  Activity,
  Bell,
  ChartLine,
  FolderTree,
  LayoutDashboard,
  Server,
  TriangleAlert,
  Wrench,
  type LucideIcon,
} from 'lucide-react'

export const NAV: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/services', label: 'Services', icon: Server },
  { to: '/groups', label: 'Groups', icon: FolderTree },
  { to: '/checks', label: 'Check history', icon: Activity },
  { to: '/incidents', label: 'Incidents', icon: TriangleAlert },
  { to: '/analytics', label: 'Analytics', icon: ChartLine },
  { to: '/maintenance', label: 'Maintenance', icon: Wrench },
  { to: '/notifications', label: 'Notifications', icon: Bell },
]
