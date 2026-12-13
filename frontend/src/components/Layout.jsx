import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'

export default function Layout() {
  return (
    <div className="app-shell">
      <Sidebar />
      <main className="main-area">
        <div className="page-content"><Outlet /></div>
        <footer className="footer">© 2026 Planora. Bekerja lebih terarah, bersama-sama.</footer>
      </main>
    </div>
  )
}