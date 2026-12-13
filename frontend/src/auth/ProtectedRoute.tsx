import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const location = useLocation()
  const { status, error, retrySessionVerification, logout } = useAuth()

  if (status === 'loading') {
    return <main className="route-state" role="status">Memverifikasi sesi...</main>
  }

  if (status === 'verification-error') {
    return (
      <main className="route-state" role="alert">
        <h1>Sesi belum dapat diverifikasi</h1>
        <p>{error}</p>
        <div className="route-state-actions">
          <button type="button" className="primary-btn" onClick={retrySessionVerification}>Coba lagi</button>
          <button type="button" className="outline-btn" onClick={logout}>Keluar</button>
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
    return <main className="route-state" role="status">Memverifikasi sesi...</main>
  }

  if (status === 'authenticated') {
    return <Navigate to="/" replace />
  }

  return children
}
