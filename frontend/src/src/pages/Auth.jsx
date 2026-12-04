import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Sparkles } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'

function BrandPanel() {
  return (
    <div className="auth-art">
      <Link to="/login" className="brand auth-brand">
        <span className="brand-mark"><Sparkles size={17} /></span>
        <span>planora</span>
      </Link>
      <div className="auth-message">
        <span className="auth-kicker">PLANORA WORKSPACE</span>
        <h2>Kerja tim, lebih terarah.</h2>
        <p>Kelola proyek, tugas, dan tim dalam satu ruang kerja yang nyaman.</p>
        <div className="mini-project">
          <div className="mini-project-head">
            <span>Workspace Planora</span>
            <b>Siap bekerja</b>
          </div>
          <div className="progress-track"><span style={{ width: '75%' }} /></div>
          <div className="mini-lines"><i /><i /><i /></div>
        </div>
      </div>
      <small className="auth-foot">© 2026 Planora · Kerja tim, lebih terarah.</small>
    </div>
  )
}

function getLoginError(error) {
  if (error.response?.status === 401) {
    return 'Email atau kata sandi tidak benar.'
  }

  if (error.response?.status === 404) {
    return 'Endpoint autentikasi belum tersedia. Pastikan backend sudah diperbarui.'
  }

  if (error.response?.status === 409) {
    return 'Email sudah terdaftar. Silakan masuk dengan akun tersebut.'
  }

  if (error.response?.status === 400) {
    return error.response.data?.error?.message || 'Data yang dimasukkan belum valid.'
  }

  if (error.message?.includes('tidak sesuai kontrak API')) {
    return error.message
  }

  if (!error.response) {
    return 'Tidak dapat menghubungi backend. Pastikan server API sedang berjalan.'
  }

  return 'Login gagal karena server tidak dapat memproses permintaan.'
}

export default function Auth() {
  const { login, register } = useAuth()
  const location = useLocation()
  const isRegister = location.pathname === '/register'
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      if (isRegister) {
        await register({ name, email, password })
      } else {
        await login({ email, password })
      }
      const returnTo = location.state?.from?.pathname || '/'
      navigate(returnTo, { replace: true })
    } catch (loginError) {
      setError(getLoginError(loginError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <BrandPanel />
      <div className="auth-form-side">
        <form className="auth-form" onSubmit={handleSubmit}>
          <span className="eyebrow">{isRegister ? 'GABUNG DENGAN PLANORA' : 'SELAMAT DATANG KEMBALI'}</span>
          <h1>{isRegister ? 'Buat akun Planora' : 'Masuk ke Planora'}</h1>
          <p className="muted">
            {isRegister ? 'Daftar sebagai anggota tim untuk mulai berkolaborasi.' : 'Masukkan detail akun untuk melanjutkan.'}
          </p>

          {isRegister && (
            <label className="form-label" htmlFor="register-name">
              Nama
              <input
                id="register-name"
                name="name"
                type="text"
                autoComplete="name"
                required
                maxLength={100}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Nama lengkap"
              />
            </label>
          )}
          <label className="form-label" htmlFor="login-email">
            Alamat email
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="nama@email.com"
            />
          </label>

          <label className="form-label" htmlFor="login-password">
            Kata sandi
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              required
              minLength={8}
              maxLength={72}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Masukkan kata sandi"
            />
          </label>

          {error && <p className="auth-error" role="alert">{error}</p>}

          <button className="primary-btn auth-submit" type="submit" disabled={submitting}>
            {submitting ? 'Memproses...' : isRegister ? 'Daftar' : 'Masuk'}
            {!submitting && <ArrowRight size={16} />}
          </button>

          <p className="auth-account-note">
            {isRegister
              ? 'Akun baru mendapat role Anggota Tim. Hubungi Project Manager untuk bergabung ke proyek.'
              : 'Belum memiliki akun? Daftar sebagai anggota tim.'}
          </p>
          <Link className="auth-switch-link" to={isRegister ? '/login' : '/register'}>
            {isRegister ? 'Sudah punya akun? Masuk' : 'Buat akun baru'}
          </Link>
        </form>
        <small className="mobile-auth-foot">© 2026 Planora</small>
      </div>
    </div>
  )
}
