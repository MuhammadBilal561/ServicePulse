import type { RouteObject } from 'react-router'

import { GuestOnly, RequireAuth } from './auth/guards'
import { AppLayout } from './layout/AppLayout'
import { Loading, PageHeader } from './components/ui'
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
              { path: '/', element: <PageHeader title="Dashboard" /> },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
]
