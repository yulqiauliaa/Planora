import { NavLink, useNavigate } from 'react-router-dom'
import { CalendarDays, CheckSquare, FolderKanban, LogOut, Settings, Users } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import Brand from './Brand'

const links = [
  { to: '/', label: 'Daftar Proyek', icon: FolderKanban },
  { to: '/tasks', label: 'Tugas Saya', icon: CheckSquare },
  { to: '/team', label: 'Tim', icon: Users },
  { to: '/calendar', label: 'Kalender', icon: CalendarDays },
  { to: '/settings', label: 'Pengaturan', icon: Settings }
]

export default function Sidebar() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const roleLabel = user?.role === 'PROJECT_MANAGER' ? 'Project Manager' : 'Anggota Tim'

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="sidebar">
      <Brand />
      <nav aria-label="Navigasi utama">
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink
            end={to === '/'}
            key={to}
            to={to}
            className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}
          >
            <Icon size={18} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <span className="role-pill">{roleLabel}</span>
        <button
          type="button"
          className="icon-button logout-button"
          title={`Keluar dari akun ${user?.name || ''}`}
          aria-label="Keluar dari Planora"
          onClick={handleLogout}
        >
          <LogOut size={17} />
          <span>Keluar</span>
        </button>
      </div>
    </header>
  )
}