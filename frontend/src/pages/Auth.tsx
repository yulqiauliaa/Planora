import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { isAxiosError } from 'axios'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import Brand from '../components/Brand'
import api from '../lib/api'
import type { ApiErrorBody } from '../types/api'

type AuthView = 'login' | 'register' | 'forgot' | 'reset'

interface AuthLocationState {
  notice?: string
  from?: { pathname?: string }
}

interface MessageResponse {
  message?: string
}

const inputClass =
  'w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none'

const primaryButtonClass =
  'flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-ink py-3.5 text-xs font-medium text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-60'

function viewFromPath(pathname: string): AuthView {
  if (pathname === '/register') return 'register'
  if (pathname === '/forgot-password') return 'forgot'
  if (pathname === '/reset-password') return 'reset'
  return 'login'
}

function getAuthError(error: unknown): string {
  if (!isAxiosError<ApiErrorBody>(error)) {
    return error instanceof Error ? error.message : 'Permintaan gagal diproses. Coba lagi beberapa saat.'
  }
  const status = error.response?.status
  const serverMessage = error.response?.data?.error?.message
  if (status === 401) return 'Email atau kata sandi tidak benar.'
  if (status === 404) return 'Layanan autentikasi tidak ditemukan. Pastikan backend sudah diperbarui.'
  if (status === 409) return 'Email sudah terdaftar. Silakan masuk dengan akun tersebut.'
  if (status === 400) return serverMessage || 'Data yang dimasukkan belum valid.'
  if (serverMessage) return serverMessage
  if (!error.response) return 'Tidak dapat menghubungi backend. Pastikan server API sedang berjalan.'
  return 'Permintaan gagal diproses. Coba lagi beberapa saat.'
}

const COPY: Record<
  AuthView,
  { kicker: string; title: string; subtitle: string; submit: string; heading: [string, string] }
> = {
  login: {
    kicker: 'Selamat datang kembali',
    title: 'Masuk ke Planora',
    subtitle: 'Lanjutkan progres bersama tim Anda.',
    submit: 'Masuk',
    heading: ['Kerja tim,', 'lebih terarah.'],
  },
  register: {
    kicker: 'Mulai bersama Planora',
    title: 'Buat akun Anda',
    subtitle: 'Satu ruang untuk ide, tugas, dan tim Anda.',
    submit: 'Buat akun',
    heading: ['Ide besar.', 'Langkah nyata.'],
  },
  forgot: {
    kicker: 'Pemulihan akun',
    title: 'Lupa kata sandi?',
    subtitle: 'Kami akan mengirimkan tautan untuk mengatur ulang kata sandi Anda.',
    submit: 'Kirim tautan pemulihan',
    heading: ['Kembali ke', 'ritme tim.'],
  },
  reset: {
    kicker: 'Pemulihan akun',
    title: 'Atur ulang kata sandi',
    subtitle: 'Pilih kata sandi baru untuk akun Planora Anda.',
    submit: 'Simpan kata sandi baru',
    heading: ['Kembali ke', 'ritme tim.'],
  },
}

function HeaderSwitch({ view }: { view: AuthView }) {
  const linkClass = 'font-semibold text-neutral-950 hover:underline'
  if (view === 'login') {
    return (
      <p className="text-xs text-neutral-500">
        Belum punya akun? <Link to="/register" className={linkClass}>Daftar</Link>
      </p>
    )
  }
  if (view === 'register') {
    return (
      <p className="text-xs text-neutral-500">
        Sudah punya akun? <Link to="/login" className={linkClass}>Masuk</Link>
      </p>
    )
  }
  return (
    <p className="text-xs text-neutral-500">
      Ingat kata sandi? <Link to="/login" className={linkClass}>Masuk</Link>
    </p>
  )
}

function Showcase({ view }: { view: AuthView }) {
  const [line1, line2] = COPY[view].heading
  return (
    <aside className="hidden flex-col justify-between rounded-[32px] bg-lime-card p-11 lg:col-span-6 lg:flex lg:min-h-[620px]">
      <div>
        <p className="text-[10px] font-semibold tracking-wider text-neutral-700 uppercase">
          Satu ruang. Banyak kemajuan.
        </p>

        <h2 className="mt-5 text-[46px] leading-[1.12] font-semibold tracking-tight text-neutral-950">
          {line1}
          <br />
          {line2}
        </h2>

        <p className="mt-4 max-w-md text-sm leading-relaxed text-neutral-700">
          Kelola ide, rapikan tugas, dan jaga tim tetap selaras - dari awal hingga selesai.
        </p>

        <div className="mt-9 rounded-3xl bg-white p-6">
          <p className="text-[10px] font-semibold tracking-wider text-neutral-400 uppercase">
            Proyek pilihan
          </p>
          <p className="mt-1.5 text-lg font-semibold text-neutral-950">Redesign Website</p>
          <p className="mt-1 text-xs text-neutral-500">24 dari 32 tugas selesai</p>

          <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
            <div className="h-full w-3/4 rounded-full bg-ink" />
          </div>

          <ul className="mt-5 space-y-2.5 text-xs">
            <li className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2.5 text-neutral-700">
                <Check className="h-3.5 w-3.5 text-neutral-800" aria-hidden="true" />
                Riset &amp; kebutuhan pengguna
              </span>
              <span className="text-[11px] text-neutral-500">Selesai</span>
            </li>
            <li className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2.5 text-neutral-700">
                <Check className="h-3.5 w-3.5 text-neutral-800" aria-hidden="true" />
                Wireframe halaman utama
              </span>
              <span className="text-[11px] text-neutral-500">Selesai</span>
            </li>
            <li className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2.5 text-neutral-700">
                <ArrowRight className="h-3.5 w-3.5 text-neutral-800" aria-hidden="true" />
                Finalisasi desain homepage
              </span>
              <span className="text-[11px] text-neutral-500">Berjalan</span>
            </li>
          </ul>
        </div>
      </div>

      <p className="mt-8 text-[10px] font-semibold tracking-wider text-neutral-700 uppercase">
        Planora &nbsp;/&nbsp; Ruang kerja tim
      </p>
    </aside>
  )
}

interface FieldProps {
  label: string
  children: (id: string) => ReactNode
  hint?: string
}

function Field({ label, children, hint }: FieldProps) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-neutral-800">
        {label}
      </label>
      {children(id)}
      {hint && <p className="mt-1.5 text-[11px] text-neutral-400">{hint}</p>}
    </div>
  )
}

interface PasswordInputProps {
  id: string
  value: string
  onChange: (value: string) => void
  placeholder: string
  autoComplete: 'current-password' | 'new-password'
}

function PasswordInput({ id, value, onChange, placeholder, autoComplete }: PasswordInputProps) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="relative">
      <input
        id={id}
        name={id}
        type={visible ? 'text' : 'password'}
        autoComplete={autoComplete}
        required
        minLength={8}
        maxLength={72}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`${inputClass} pr-24`}
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
        className="absolute top-1/2 right-4 -translate-y-1/2 cursor-pointer text-[11px] font-medium text-neutral-500 hover:text-neutral-900"
      >
        {visible ? 'Sembunyikan' : 'Tampilkan'}
      </button>
    </div>
  )
}

function AuthScreen({ view }: { view: AuthView }) {
  const { login, register } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const locationState = (location.state ?? null) as AuthLocationState | null

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(locationState?.notice ?? '')
  const [submitting, setSubmitting] = useState(false)

  const copy = COPY[view]

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')

    if (view === 'register' && !acceptedTerms) {
      setError('Anda harus menyetujui ketentuan Planora untuk membuat akun.')
      return
    }
    if (view === 'reset' && password !== confirmPassword) {
      setError('Konfirmasi kata sandi baru tidak sama.')
      return
    }
    const resetToken = searchParams.get('token')
    if (view === 'reset' && !resetToken) {
      setError('Tautan pemulihan tidak valid. Minta tautan baru.')
      return
    }

    setSubmitting(true)
    try {
      if (view === 'register') {
        await register({ name, email, password })
        navigate('/', { replace: true })
      } else if (view === 'login') {
        await login({ email, password })
        navigate(locationState?.from?.pathname || '/', { replace: true })
      } else if (view === 'forgot') {
        const { data } = await api.post<MessageResponse>('/auth/forgot-password', { email })
        setNotice(data.message || 'Jika email terdaftar, tautan pemulihan akan dikirim.')
      } else {
        const { data } = await api.post<MessageResponse>('/auth/reset-password', {
          token: resetToken,
          password,
        })
        navigate('/login', {
          replace: true,
          state: {
            notice: data.message || 'Kata sandi berhasil diubah. Silakan masuk kembali.',
          } satisfies AuthLocationState,
        })
      }
    } catch (requestError) {
      setError(getAuthError(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-white font-sans text-neutral-950">
      <header className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-5 sm:px-8 [&_.brand]:m-0 [&_.brand]:p-0">
        <Brand to="/login" />
        <HeaderSwitch view={view} />
      </header>

      <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-10 px-5 py-4 sm:px-8 lg:grid-cols-12">
        <Showcase view={view} />

        <div className="mx-auto flex w-full max-w-md flex-col justify-between py-4 lg:col-span-6 lg:min-h-[600px]">
          <form onSubmit={handleSubmit} className="my-auto">
            <p className="text-[10px] font-semibold tracking-wider text-neutral-400 uppercase">
              {copy.kicker}
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-neutral-950">
              {copy.title}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-neutral-500">{copy.subtitle}</p>

            <div className="mt-7 space-y-4">
              {view === 'register' && (
                <Field label="Nama lengkap">
                  {(id) => (
                    <input
                      id={id}
                      name="name"
                      type="text"
                      autoComplete="name"
                      required
                      maxLength={100}
                      placeholder="Masukkan nama lengkap"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      className={inputClass}
                    />
                  )}
                </Field>
              )}

              {view !== 'reset' && (
                <Field label="Email kerja">
                  {(id) => (
                    <input
                      id={id}
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      placeholder="nama@perusahaan.com"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      className={inputClass}
                    />
                  )}
                </Field>
              )}

              {(view === 'login' || view === 'register' || view === 'reset') && (
                <Field
                  label={view === 'reset' ? 'Kata sandi baru' : 'Kata sandi'}
                  hint={
                    view === 'register' || view === 'reset'
                      ? 'Gunakan minimal 8 karakter dengan kombinasi huruf dan angka.'
                      : undefined
                  }
                >
                  {(id) => (
                    <PasswordInput
                      id={id}
                      value={password}
                      onChange={setPassword}
                      placeholder={view === 'login' ? 'Masukkan kata sandi' : 'Minimal 8 karakter'}
                      autoComplete={view === 'login' ? 'current-password' : 'new-password'}
                    />
                  )}
                </Field>
              )}

              {view === 'reset' && (
                <Field label="Konfirmasi kata sandi baru">
                  {(id) => (
                    <PasswordInput
                      id={id}
                      value={confirmPassword}
                      onChange={setConfirmPassword}
                      placeholder="Ulangi kata sandi baru"
                      autoComplete="new-password"
                    />
                  )}
                </Field>
              )}

              {view === 'register' && (
                <label className="flex cursor-pointer items-start gap-2.5 text-[11px] leading-relaxed text-neutral-600">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(event) => setAcceptedTerms(event.target.checked)}
                    className="mt-0.5 rounded border-neutral-300 accent-neutral-950"
                  />
                  <span>Saya menyetujui Syarat Layanan dan Kebijakan Privasi Planora.</span>
                </label>
              )}

              {view === 'login' && (
                <div className="flex justify-end text-xs">
                  <Link to="/forgot-password" className="font-medium text-neutral-700 hover:underline">
                    Lupa kata sandi?
                  </Link>
                </div>
              )}
            </div>

            {error && (
              <p role="alert" className="mt-4 rounded-2xl bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
                {error}
              </p>
            )}
            {notice && (
              <p role="status" className="mt-4 rounded-2xl bg-mint-card px-4 py-2.5 text-xs text-neutral-900">
                {notice}
              </p>
            )}

            <button type="submit" disabled={submitting} className={`mt-6 ${primaryButtonClass}`}>
              {submitting ? 'Memproses...' : copy.submit}
            </button>

            {view === 'login' && (
              <p className="mt-5 text-center text-xs text-neutral-500">
                Belum punya akun?{' '}
                <Link to="/register" className="font-semibold text-neutral-950 hover:underline">
                  Daftar sekarang
                </Link>
              </p>
            )}
            {view === 'register' && (
              <p className="mt-5 text-center text-xs text-neutral-500">
                Sudah punya akun?{' '}
                <Link to="/login" className="font-semibold text-neutral-950 hover:underline">
                  Masuk
                </Link>
              </p>
            )}
            {(view === 'forgot' || view === 'reset') && (
              <Link
                to="/login"
                className="mx-auto mt-5 flex w-fit items-center gap-1.5 text-xs font-medium text-neutral-600 hover:text-neutral-950"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Kembali ke halaman masuk
              </Link>
            )}
          </form>

          <p className="mt-10 text-center text-[11px] text-neutral-400">© 2026 Planora</p>
        </div>
      </div>
    </div>
  )
}

export default function Auth() {
  const { pathname } = useLocation()
  const view = viewFromPath(pathname)
  // key = view agar isi form ter-reset saat pindah antar halaman auth
  return <AuthScreen key={view} view={view} />
}
