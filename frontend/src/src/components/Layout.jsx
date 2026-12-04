import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import { Bell, Search } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'

export default function Layout() {
  const location = useLocation()
  const { user } = useAuth()
  const titles = {'/':'Daftar Proyek','/tasks':'Tugas Saya','/team':'Tim','/calendar':'Kalender','/settings':'Pengaturan','/project/new':'Buat Proyek'}
  const initials = user?.name
    ?.split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || 'U'

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">Workspace <span>/</span> <b>{titles[location.pathname] || 'Detail Proyek'}</b></div>
          <div className="top-actions">
            <button type="button" className="search-shortcut" disabled title="Pencarian global tersedia setelah API pencarian siap.">
              <Search size={15} /> Cari apa saja... <kbd>⌘ K</kbd>
            </button>
            <button type="button" className="notification" disabled title="Notifikasi belum tersedia." aria-label="Notifikasi belum tersedia">
              <Bell size={18} /><i />
            </button>
            <div className="avatar avatar-dark" aria-label={`Pengguna ${user?.name || ''}`}>{initials}</div>
          </div>
        </header>
        <div className="page-content"><Outlet /></div>
        <footer className="footer">© 2026 Planora. Bekerja lebih terarah, bersama-sama.</footer>
      </main>
    </div>
  )
}