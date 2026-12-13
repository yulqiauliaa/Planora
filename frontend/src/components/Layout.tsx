import { Outlet } from 'react-router-dom'
import Navbar from './Navbar'

export default function Layout() {
  return (
    <div className="flex min-h-screen flex-col bg-white font-sans text-neutral-950">
      <Navbar />
      <main className="mx-auto w-full max-w-[1280px] flex-1 px-5 pt-8 pb-4 sm:px-8">
        <Outlet />
      </main>
      <footer className="mt-12 border-t border-neutral-100">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-5 py-6 text-[11px] text-neutral-400 sm:px-8">
          <span>© 2026 Planora</span>
          <span>Dibuat untuk kerja tim yang lebih terarah.</span>
        </div>
      </footer>
    </div>
  )
}
