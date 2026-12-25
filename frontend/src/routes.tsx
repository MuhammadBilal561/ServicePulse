import type { RouteObject } from 'react-router'

import { GuestOnly, RequireAuth } from './auth/guards'
import { AppLayout } from './layout/AppLayout'
import { Loading } from './components/ui'
import { CrashPage, NotFoundPage } from './pages/ErrorPages'

export const routes: RouteObject[] = [
  {
    errorElement: <CrashPage />,
    hydrateFallbackElement: <Loading />,
    children: [
      {
        element: <GuestOnly />,
        children: [
          { path: '/login', lazy: async () => ({ Component: (await import('./pages/LoginPage')).LoginPage }) },
          { path: '/register', lazy: async () => ({ Component: (await import('./pages/RegisterPage')).RegisterPage }) },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppLayout />,
            children: [
              { path: '/', lazy: async () => ({ Component: (await import('./pages/DashboardPage')).DashboardPage }) },
              {
                path: '/analytics',
                lazy: async () => ({ Component: (await import('./pages/AnalyticsPage')).AnalyticsPage }),
              },
              {
                path: '/services',
                lazy: async () => ({ Component: (await import('./pages/ServicesPage')).ServicesPage }),
              },
              {
                path: '/services/new',
                lazy: async () => ({ Component: (await import('./pages/ServiceFormPage')).NewServicePage }),
              },
              {
                path: '/services/:id',
                lazy: async () => ({ Component: (await import('./pages/ServicePage')).ServicePage }),
              },
              {
                path: '/services/:id/edit',
                lazy: async () => ({ Component: (await import('./pages/ServiceFormPage')).EditServicePage }),
              },
              { path: '/groups', lazy: async () => ({ Component: (await import('./pages/GroupsPage')).GroupsPage }) },
              { path: '/checks', lazy: async () => ({ Component: (await import('./pages/ChecksPage')).ChecksPage }) },
              {
                path: '/incidents',
                lazy: async () => ({ Component: (await import('./pages/IncidentsPage')).IncidentsPage }),
              },
              {
                path: '/incidents/:id',
                lazy: async () => ({ Component: (await import('./pages/IncidentPage')).IncidentPage }),
              },
              {
                path: '/maintenance',
                lazy: async () => ({ Component: (await import('./pages/MaintenancePage')).MaintenancePage }),
              },
              {
                path: '/notifications',
                lazy: async () => ({ Component: (await import('./pages/NotificationsPage')).NotificationsPage }),
              },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
]
