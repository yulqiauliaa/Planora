import { NavLink, useNavigate } from 'react-router-dom'
import { LayoutDashboard, FolderKanban, CheckSquare, Users, CalendarDays, Settings, LogOut, Sparkles } from 'lucide-react'
const links = [
  { to: '/', label: 'Daftar Proyek', icon: FolderKanban },
  { to: '/tasks', label: 'Tugas Saya', icon: CheckSquare },
  { to: '/team', label: 'Tim', icon: Users },
  { to: '/calendar', label: 'Kalender', icon: CalendarDays },
  { to: '/settings', label: 'Pengaturan', icon: Settings }
]
export default function Sidebar() {
  const navigate = useNavigate()
  return <aside className="sidebar">
    <button className="brand" onClick={() => navigate('/')}><span className="brand-mark"><Sparkles size={17}/></span><span>planora</span></button>
    <div className="workspace-switch"><div className="workspace-avatar">P</div><div><b>Planora Workspace</b><small>Personal workspace</small></div><span className="chevron">⌄</span></div>
    <div className="nav-caption">MENU UTAMA</div>
    <nav>{links.map(({to,label,icon:Icon}) => <NavLink end={to === '/'} key={to} to={to} className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}><Icon size={18}/><span>{label}</span></NavLink>)}</nav>
    <div className="sidebar-bottom">
      <div className="help-card"><div className="help-icon"><Sparkles size={16}/></div><b>Butuh bantuan?</b><p>Temukan tips untuk mengelola proyek dengan lebih baik.</p><button onClick={() => alert('Pusat bantuan Planora akan segera tersedia.')}>Pusat Bantuan <span>→</span></button></div>
      <div className="profile-mini"><div className="avatar avatar-dark">SR</div><div className="profile-info"><b>Suci Ramadhani</b><small>Administrator</small></div><button className="icon-button" title="Keluar" onClick={() => navigate('/login')}><LogOut size={17}/></button></div>
    </div>
  </aside>
}