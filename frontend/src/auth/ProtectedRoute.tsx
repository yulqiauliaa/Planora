import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { outlineButtonClass, primaryButtonClass } from '../lib/styles'

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const location = useLocation()
  const { status, error, retrySessionVerification, logout } = useAuth()

  if (status === 'loading') {
    return <main className="grid min-h-screen place-content-center justify-items-center gap-3 p-6 text-center text-sm text-neutral-600" role="status">Memverifikasi sesi...</main>
  }

  if (status === 'verification-error') {
    return (
      <main className="grid min-h-screen place-content-center justify-items-center gap-3 p-6 text-center" role="alert">
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900">Sesi belum dapat diverifikasi</h1>
        <p className="max-w-md text-sm leading-6 text-neutral-600">{error}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" className={primaryButtonClass} onClick={retrySessionVerification}>Coba lagi</button>
          <button type="button" className={outlineButtonClass} onClick={logout}>Keluar</button>
        </div>
      </main>
    )
  }

  if (status !== 'authenticated') {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  return children
}

export function GuestRoute({ children }: { children: ReactNode }) {
  const { status } = useAuth()

  if (status === 'loading') {
    return <main className="grid min-h-screen place-content-center justify-items-center gap-3 p-6 text-center text-sm text-neutral-600" role="status">Memverifikasi sesi...</main>
  }

  if (status === 'authenticated') {
    return <Navigate to="/" replace />
  }

  return children
}
