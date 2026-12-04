import { NavLink, useNavigate } from 'react-router-dom'
import { CalendarDays, CheckSquare, FolderKanban, LogOut, Settings, Sparkles, Users } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'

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
  const initials = user?.name
    ?.split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || 'U'
  const roleLabel = user?.role === 'PROJECT_MANAGER' ? 'Project Manager' : 'Anggota Tim'

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return <aside className="sidebar">
    <button type="button" className="brand" onClick={() => navigate('/')}><span className="brand-mark"><Sparkles size={17}/></span><span>planora</span></button>
    <div className="workspace-switch"><div className="workspace-avatar">P</div><div><b>Planora Workspace</b><small>Project workspace</small></div></div>
    <div className="nav-caption">MENU UTAMA</div>
    <nav>{links.map(({to,label,icon:Icon}) => <NavLink end={to === '/'} key={to} to={to} className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}><Icon size={18}/><span>{label}</span></NavLink>)}</nav>
    <div className="sidebar-bottom">
      <div className="help-card"><div className="help-icon"><Sparkles size={16}/></div><b>Butuh bantuan?</b><p>Pusat bantuan belum tersedia di versi ini.</p><button type="button" disabled title="Pusat bantuan belum tersedia." aria-label="Pusat bantuan belum tersedia">Pusat Bantuan <span>→</span></button></div>
      <div className="profile-mini"><div className="avatar avatar-dark">{initials}</div><div className="profile-info"><b>{user?.name || 'Pengguna'}</b><small>{roleLabel}</small></div><button type="button" className="icon-button" title="Keluar dari Planora" aria-label="Keluar dari Planora" onClick={handleLogout}><LogOut size={17}/></button></div>
    </div>
  </aside>
}