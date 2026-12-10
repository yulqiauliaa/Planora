import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import Brand from '../components/Brand'
import api from '../lib/api'

function BrandPanel() {
  return (
    <div className="auth-art">
      <Brand to="/login" />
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

function getAuthError(error) {
  if (error.response?.status === 401) return 'Email atau kata sandi tidak benar.'
  if (error.response?.status === 404) return 'Layanan autentikasi tidak ditemukan. Pastikan backend sudah diperbarui.'
  if (error.response?.status === 409) return 'Email sudah terdaftar. Silakan masuk dengan akun tersebut.'
  if (error.response?.status === 400) {
    return error.response.data?.error?.message || 'Data yang dimasukkan belum valid.'
  }
  if (error.response?.data?.error?.message) return error.response.data.error.message
  if (!error.response) return 'Tidak dapat menghubungi backend. Pastikan server API sedang berjalan.'
  return 'Permintaan gagal diproses. Coba lagi beberapa saat.'
}

export default function Auth() {
  const { login, register } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isRegister = location.pathname === '/register'
  const isForgot = location.pathname === '/forgot-password'
  const isReset = location.pathname === '/reset-password'
  const isLogin = !isRegister && !isForgot && !isReset
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(location.state?.notice || '')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    if (isRegister && !acceptedTerms) {
      setError('Anda harus menyetujui ketentuan Planora untuk membuat akun.')
      return
    }
    if (isReset && password !== confirmPassword) {
      setError('Konfirmasi kata sandi baru tidak sama.')
      return
    }
    if (isReset && !searchParams.get('token')) {
      setError('Tautan pemulihan tidak valid. Minta tautan baru.')
      return
    }

    setSubmitting(true)
    try {
      if (isRegister) {
        await register({ name, email, password })
        navigate('/', { replace: true })
      } else if (isLogin) {
        await login({ email, password })
        const returnTo = location.state?.from?.pathname || '/'
        navigate(returnTo, { replace: true })
      } else if (isForgot) {
        const { data } = await api.post('/auth/forgot-password', { email })
        setNotice(data.message || 'Jika email terdaftar, tautan pemulihan akan dikirim.')
      } else {
        const { data } = await api.post('/auth/reset-password', {
          token: searchParams.get('token'),
          password,
        })
        navigate('/login', {
          replace: true,
          state: { notice: data.message || 'Kata sandi berhasil diubah. Silakan masuk kembali.' },
        })
      }
    } catch (requestError) {
      setError(getAuthError(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  const title = isRegister
    ? 'Buat akun Planora'
    : isForgot
      ? 'Lupa kata sandi?'
      : isReset
        ? 'Atur ulang kata sandi'
        : 'Masuk ke Planora'
  const submitLabel = isRegister
    ? 'Buat Akun'
    : isForgot
      ? 'Kirim Tautan Pemulihan'
      : isReset
        ? 'Simpan Kata Sandi Baru'
        : 'Masuk'

  return (
    <div className="auth-page">
      <BrandPanel />
      <div className="auth-form-side">
        <form className="auth-form" onSubmit={handleSubmit}>
          <span className="eyebrow">
            {isRegister ? 'GABUNG DENGAN PLANORA' : isForgot || isReset ? 'PEMULIHAN AKUN' : 'SELAMAT DATANG KEMBALI'}
          </span>
          <h1>{title}</h1>
          <p className="muted">
            {isRegister
              ? 'Daftar sebagai anggota tim untuk mulai berkolaborasi.'
              : isForgot
                ? 'Masukkan email akun Anda. Jika terdaftar, kami akan mengirim tautan pemulihan.'
                : isReset
                  ? 'Pilih kata sandi baru untuk akun Planora Anda.'
                  : 'Masukkan detail akun untuk melanjutkan.'}
          </p>

          {isRegister && (
            <label className="form-label" htmlFor="register-name">
              Nama lengkap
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

          {(isRegister || isLogin || isForgot) && (
            <label className="form-label" htmlFor="auth-email">
              Alamat email
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="nama@email.com"
              />
            </label>
          )}

          {(isRegister || isLogin || isReset) && (
            <label className="form-label" htmlFor="auth-password">
              {isReset ? 'Kata sandi baru' : 'Kata sandi'}
              <input
                id="auth-password"
                name="password"
                type="password"
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                required
                minLength={8}
                maxLength={72}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={isReset ? 'Minimal 8 karakter' : 'Masukkan kata sandi'}
              />
            </label>
          )}

          {isReset && (
            <label className="form-label" htmlFor="confirm-password">
              Konfirmasi kata sandi baru
              <input
                id="confirm-password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={72}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Ulangi kata sandi baru"
              />
            </label>
          )}

          {isRegister && (
            <label className="auth-consent">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(event) => setAcceptedTerms(event.target.checked)}
              />
              <span>Saya menyetujui Syarat Layanan dan Kebijakan Privasi Planora.</span>
            </label>
          )}

          {isLogin && (
            <div className="auth-options">
              <span />
              <Link to="/forgot-password">Lupa kata sandi?</Link>
            </div>
          )}

          {error && <p className="auth-error" role="alert">{error}</p>}
          {notice && <p className="success-message" role="status">{notice}</p>}

          <button className="primary-btn auth-submit" type="submit" disabled={submitting}>
            {submitting ? 'Memproses...' : submitLabel}
            {!submitting && <ArrowRight size={16} />}
          </button>

          {isRegister && (
            <p className="auth-account-note">
              Akun baru mendapat role Anggota Tim. Hubungi Project Manager untuk bergabung ke proyek.
            </p>
          )}
          {isLogin && (
            <p className="auth-account-note">Belum memiliki akun? Daftar sebagai anggota tim.</p>
          )}
          <p className="auth-switch-link">
            {isRegister ? (
              <>Sudah punya akun? <Link to="/login">Masuk</Link></>
            ) : isForgot || isReset ? (
              <>Ingat kata sandi? <Link to="/login">Kembali ke Login</Link></>
            ) : (
              <>Belum punya akun? <Link to="/register">Buat akun baru</Link></>
            )}
          </p>
        </form>
        <small className="mobile-auth-foot">© 2026 Planora</small>
      </div>
    </div>
  )
}
