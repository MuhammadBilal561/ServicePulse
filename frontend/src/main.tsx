import './index.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'

import { App, createQueryClient } from './App'
import { applyTheme, currentTheme } from './layout/theme'
import { routes } from './routes'

applyTheme(currentTheme())

// Vite removes this branch, and the demo data with it, from a normal build.
if (import.meta.env.VITE_DEMO_DATA === 'true') {
  const { startDemoData } = await import('./mocks/browser')
  await startDemoData()
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App router={createBrowserRouter(routes)} client={createQueryClient()} />
  </StrictMode>,
)
