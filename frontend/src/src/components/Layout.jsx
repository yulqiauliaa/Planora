import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import { Bell, Search } from 'lucide-react'
export default function Layout() {
  const location = useLocation()
  const titles = {'/':'Daftar Proyek','/tasks':'Tugas Saya','/team':'Tim','/calendar':'Kalender','/settings':'Pengaturan','/project/new':'Buat Proyek'}
  return <div className="app-shell"><Sidebar/><main className="main-area"><header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <b>{titles[location.pathname] || 'Detail Proyek'}</b></div><div className="top-actions"><button className="search-shortcut" onClick={() => document.querySelector('.global-search')?.focus()}><Search size={15}/> Cari apa saja... <kbd>⌘ K</kbd></button><button className="notification" onClick={() => alert('Belum ada notifikasi baru.')}><Bell size={18}/><i/></button><div className="avatar avatar-dark">SR</div></div></header><div className="page-content"><Outlet/></div><footer className="footer">© 2026 Planora. Bekerja lebih terarah, bersama-sama.</footer></main></div>
}