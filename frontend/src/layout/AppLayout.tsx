import { LogOut, Menu, Moon, Sun } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'

import { useAuth } from '../auth/auth-context'
import { Modal } from '../components/Modal'
import logo from '../favicon.svg'
import { BackendStatus } from './BackendStatus'
import { DemoBanner } from './DemoBanner'
import { NAV } from './nav'
import { currentTheme, saveTheme } from './theme'

function Brand() {
  return (
    <Link to="/" className="flex items-center gap-2.5 text-base font-semibold">
      <img src={logo} alt="" className="size-7" />
      ServicePulse
    </Link>
  )
}

function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="flex-1 overflow-y-auto p-3">
      <ul className="space-y-1">
        {NAV.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={to === '/'}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex min-h-10 items-center gap-3 rounded-md px-3 py-2 font-medium ${
                  isActive ? 'bg-accent-soft text-link' : 'text-muted hover:bg-subtle hover:text-ink'
                }`
              }
            >
              <Icon aria-hidden className="size-[18px] shrink-0" />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function Account() {
  const { user, signOut } = useAuth()
  const [theme, setTheme] = useState(currentTheme)
  const next = theme === 'dark' ? 'light' : 'dark'
  const button =
    'flex min-h-9 w-full items-center gap-3 rounded-md px-3 py-1.5 font-medium text-muted hover:bg-subtle hover:text-ink'
  return (
    <div className="border-t border-line p-3">
      <div className="px-3 pb-2">
        <p className="truncate font-medium">{user?.name}</p>
        <p className="truncate text-[13px] text-muted">{user?.email}</p>
        <BackendStatus />
      </div>
      <button
        type="button"
        className={button}
        onClick={() => {
          saveTheme(next)
          setTheme(next)
        }}
      >
        {next === 'dark' ? <Moon aria-hidden className="size-[18px]" /> : <Sun aria-hidden className="size-[18px]" />}
        {next === 'dark' ? 'Dark theme' : 'Light theme'}
      </button>
      <button type="button" className={button} onClick={signOut}>
        <LogOut aria-hidden className="size-[18px]" />
        Sign out
      </button>
    </div>
  )
}

export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const main = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  const lastPath = useRef(pathname)

  // Start each new page at the top, with keyboard focus in the content.
  useEffect(() => {
    if (lastPath.current === pathname) return
    lastPath.current = pathname
    main.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="min-h-dvh lg:pl-60">
      <a
        href="#main"
        className="sr-only z-50 rounded bg-surface px-4 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <aside
        aria-label="Sidebar"
        className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-line bg-surface lg:flex"
      >
        <div className="px-6 pt-5 pb-2">
          <Brand />
        </div>
        <Navigation />
        <Account />
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-surface px-4 py-2.5 lg:hidden">
        <Brand />
        <button
          type="button"
          aria-label="Open menu"
          onClick={() => setMenuOpen(true)}
          className="rounded-md p-2 hover:bg-subtle"
        >
          <Menu aria-hidden className="size-6" />
        </button>
      </header>
      {menuOpen && (
        <Modal drawer title="Menu" onClose={() => setMenuOpen(false)}>
          <Navigation onNavigate={() => setMenuOpen(false)} />
          <Account />
        </Modal>
      )}

      <DemoBanner />
      <main ref={main} id="main" tabIndex={-1} className="mx-auto max-w-[1240px] px-4 py-6 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  )
}
