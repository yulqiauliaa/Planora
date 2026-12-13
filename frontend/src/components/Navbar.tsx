import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import Brand from './Brand'

interface NavItem {
  to: string
  label: string
  /** awalan path lain yang juga menandai menu ini aktif */
  alsoActiveFor?: string
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Proyek', alsoActiveFor: '/project' },
  { to: '/tasks', label: 'Tugas saya' },
  { to: '/team', label: 'Tim' },
  { to: '/calendar', label: 'Kalender' },
  { to: '/settings', label: 'Pengaturan' },
]

function isItemActive(item: NavItem, pathname: string): boolean {
  if (item.to === '/') return pathname === '/' || pathname.startsWith(item.alsoActiveFor ?? '/project')
  return pathname === item.to || pathname.startsWith(`${item.to}/`)
}

function getInitials(name: string | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
}

export default function Navbar() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { user, logout } = useAuth()

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="sticky top-0 z-30 border-b border-neutral-100 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-5 sm:px-8">
        <div className="flex items-center gap-6">
          <Brand />
          <span className="hidden text-xs font-medium text-neutral-600 lg:inline">Ruang kerja tim</span>
        </div>

        <nav aria-label="Navigasi utama" className="hidden items-center gap-7 md:flex">
          {NAV_ITEMS.map((item) => {
            const active = isItemActive(item, pathname)
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                aria-current={active ? 'page' : undefined}
                className={`relative py-1 text-xs transition ${
                  active ? 'font-semibold text-neutral-950' : 'font-medium text-neutral-500 hover:text-neutral-900'
                }`}
              >
                {item.label}
                {active && <span className="absolute right-0 -bottom-1 left-0 h-[2px] rounded-full bg-neutral-950" />}
              </NavLink>
            )
          })}
        </nav>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5" title={user?.email}>
            <span
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-lime-card text-[11px] font-semibold text-neutral-900"
            >
              {getInitials(user?.name)}
            </span>
            <span className="hidden max-w-[140px] truncate text-xs font-medium text-neutral-800 sm:inline">
              {user?.name}
            </span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Keluar dari Planora"
            className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-neutral-200 bg-white px-3.5 py-1.5 text-xs font-medium text-neutral-800 transition hover:bg-neutral-50"
          >
            <LogOut className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </div>

      <nav
        aria-label="Navigasi utama (ponsel)"
        className="flex items-center gap-5 overflow-x-auto border-t border-neutral-100 px-5 py-2 md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const active = isItemActive(item, pathname)
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              aria-current={active ? 'page' : undefined}
              className={`shrink-0 text-xs ${
                active ? 'font-semibold text-neutral-950 underline underline-offset-4' : 'text-neutral-500'
              }`}
            >
              {item.label}
            </NavLink>
          )
        })}
      </nav>
    </header>
  )
}
