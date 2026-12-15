import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Bell, ShieldCheck, SlidersHorizontal, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import api from '../lib/api'
import { getApiErrorMessage } from '../lib/apiHelpers'
import {
  dataNoteClass,
  eyebrowClass,
  errorMessageClass,
  formLabelClass,
  inputClass,
  mutedTextClass,
  pageHeadingClass,
  primaryButtonClass,
  sectionHeadingClass,
  sectionTitleClass,
} from '../lib/styles'
import type { ApiEnvelope, NotificationPreferences } from '../types/api'

type SettingsTab = 'Profil' | 'Notifikasi' | 'Keamanan' | 'Preferensi'
type PreferenceKey = keyof NotificationPreferences

const settingsTabs = [
  ['Profil', UserRound],
  ['Notifikasi', Bell],
  ['Keamanan', ShieldCheck],
  ['Preferensi', SlidersHorizontal],
] as const satisfies readonly (readonly [SettingsTab, typeof UserRound])[]

const defaultPreferences: NotificationPreferences = {
  taskAssignments: true,
  deadlineReminders: true,
  weeklySummary: false,
}

const notificationLabels = [
  ['taskAssignments', 'Tugas ditugaskan kepada Anda'],
  ['deadlineReminders', 'Pengingat tenggat tugas'],
  ['weeklySummary', 'Ringkasan mingguan'],
] as const satisfies readonly (readonly [PreferenceKey, string])[]

export default function Settings() {
  const { user, updateProfile, changePassword } = useAuth()
  const [tab, setTab] = useState<SettingsTab>('Profil')
  const [name, setName] = useState(user?.name || '')
  const [preferences, setPreferences] = useState(defaultPreferences)
  const [preferencesLoading, setPreferencesLoading] = useState(true)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    api.get('/settings')
      .then(({ data }) => {
        if (active) setPreferences({ ...defaultPreferences, ...data.data })
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError, 'Preferensi gagal dimuat.'))
      })
      .finally(() => {
        if (active) setPreferencesLoading(false)
      })
    return () => { active = false }
  }, [])

  function clearFeedback() {
    setError('')
    setNotice('')
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    clearFeedback()
    setBusy(true)
    try {
      await updateProfile({ name })
      setNotice('Profil berhasil disimpan.')
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Profil gagal disimpan.'))
    } finally {
      setBusy(false)
    }
  }

  async function savePreferences(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    clearFeedback()
    setBusy(true)
    try {
      const { data } = await api.patch<ApiEnvelope<NotificationPreferences>>('/settings', preferences)
      setPreferences({ ...defaultPreferences, ...data.data })
      setNotice('Preferensi berhasil disimpan.')
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Preferensi gagal disimpan.'))
    } finally {
      setBusy(false)
    }
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    clearFeedback()
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi kata sandi baru tidak sama.')
      return
    }

    setBusy(true)
    try {
      await changePassword({ currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setNotice('Kata sandi berhasil diubah.')
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Kata sandi gagal diubah.'))
    } finally {
      setBusy(false)
    }
  }

  function togglePreference(key: PreferenceKey) {
    setPreferences((current) => ({ ...current, [key]: !current[key] }))
  }

  return (
    <>
      <div className={pageHeadingClass}>
        <div>
          <div className={eyebrowClass}>WORKSPACE / PREFERENCES</div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-neutral-950">Pengaturan</h1>
          <p className={mutedTextClass}>Kelola profil, keamanan, dan preferensi akun Anda.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[175px_minmax(0,1fr)_190px]">
        <aside className="flex gap-1 overflow-x-auto rounded-xl border border-neutral-200 bg-white p-2 lg:grid" aria-label="Kategori pengaturan">
          {settingsTabs.map(([title, Icon]) => (
            <button
              type="button"
              key={title}
              onClick={() => { setTab(title); clearFeedback() }}
              className={`flex shrink-0 cursor-pointer items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs transition ${
                tab === title ? 'bg-[#edf5e3] font-semibold text-[#455d32]' : 'text-neutral-500 hover:bg-neutral-50'
              }`}
              aria-pressed={tab === title}
            >
              <Icon size={17} />{title}
            </button>
          ))}
        </aside>

        <section className="rounded-xl border border-neutral-200 bg-white p-4 sm:p-6" aria-live="polite">
          <div className={sectionHeadingClass}>
            <div>
              <h2 className={sectionTitleClass}>{tab}</h2>
              <p className={mutedTextClass}>{tabDescription(tab)}</p>
            </div>
          </div>

          {error && <p className={errorMessageClass} role="alert">{error}</p>}
          {notice && (
            <p className="my-3 rounded-lg border border-green-200 bg-green-50 px-3 py-2.5 text-xs leading-relaxed text-green-800" role="status">
              {notice}
            </p>
          )}

          {tab === 'Profil' && (
            <form onSubmit={saveProfile}>
              <label className={formLabelClass} htmlFor="profile-name">
                Nama lengkap
                <input
                  className={inputClass}
                  id="profile-name"
                  name="name"
                  autoComplete="name"
                  maxLength={100}
                  required
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </label>
              <label className={formLabelClass} htmlFor="profile-email">
                Alamat email
                <input className={inputClass} id="profile-email" value={user?.email || ''} disabled />
              </label>
              <p className={dataNoteClass}>Peran ditentukan untuk setiap proyek dan ditampilkan di daftar proyek.</p>
              <button type="submit" className={primaryButtonClass} disabled={busy || !name.trim()}>
                {busy ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </form>
          )}

          {tab === 'Notifikasi' && (
            <form onSubmit={savePreferences}>
              <p className={dataNoteClass}>
                Simpan preferensi pemberitahuan akun. Pengiriman notifikasi otomatis belum termasuk fitur inti proposal.
              </p>
              {notificationLabels.map(([key, label]) => (
                <div className="flex items-center justify-between gap-3 border-b border-neutral-100 py-4 text-xs text-neutral-700" key={key}>
                  <span>{label}</span>
                  <button
                    type="button"
                    className={`relative h-5 w-9 shrink-0 cursor-pointer rounded-full p-0.5 transition ${
                      preferences[key] ? 'bg-[#a9ca7a]' : 'bg-neutral-300'
                    }`}
                    role="switch"
                    aria-checked={preferences[key]}
                    aria-label={label}
                    onClick={() => togglePreference(key)}
                  >
                    <span className={`block h-4 w-4 rounded-full bg-white transition-transform ${preferences[key] ? 'translate-x-4' : 'translate-x-0'}`} />
                  </button>
                </div>
              ))}
              <button type="submit" className={`${primaryButtonClass} mt-5`} disabled={busy || preferencesLoading}>
                {busy ? 'Menyimpan...' : 'Simpan Preferensi'}
              </button>
            </form>
          )}

          {tab === 'Keamanan' && (
            <form onSubmit={savePassword}>
              <p className={dataNoteClass}>Gunakan kata sandi baru minimal 8 karakter. Mengubah kata sandi akan mengakhiri sesi lama.</p>
              <label className={formLabelClass} htmlFor="current-password">
                Kata sandi saat ini
                <input
                  className={inputClass}
                  id="current-password"
                  type="password"
                  autoComplete="current-password"
                  minLength={8}
                  maxLength={72}
                  required
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                />
              </label>
              <label className={formLabelClass} htmlFor="new-password">
                Kata sandi baru
                <input
                  className={inputClass}
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
                  required
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                />
              </label>
              <label className={formLabelClass} htmlFor="confirm-password">
                Konfirmasi kata sandi baru
                <input
                  className={inputClass}
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
                  required
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                />
              </label>
              <button type="submit" className={primaryButtonClass} disabled={busy}>
                {busy ? 'Memproses...' : 'Ubah Kata Sandi'}
              </button>
              <p className={dataNoteClass}><Link className="font-semibold text-neutral-700 hover:underline" to="/forgot-password">Lupa kata sandi saat ini?</Link></p>
            </form>
          )}

          {tab === 'Preferensi' && (
            <div className="grid gap-3">
              <div className="flex justify-between gap-3 border-b border-neutral-100 py-3 text-xs">
                <span className="text-neutral-500">Bahasa</span><b className="font-semibold text-neutral-800">Bahasa Indonesia</b>
              </div>
              <div className="flex justify-between gap-3 border-b border-neutral-100 py-3 text-xs">
                <span className="text-neutral-500">Zona waktu</span><b className="font-semibold text-neutral-800">Jakarta (WIB)</b>
              </div>
              <p className={dataNoteClass}>Bahasa dan zona waktu mengikuti pengaturan ruang kerja saat ini.</p>
            </div>
          )}
        </section>

        <aside className="rounded-xl bg-[#eef5e4] p-5 lg:col-start-3">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#dcecbf] text-sm">✦</span>
          <h3 className="mt-3 text-sm font-semibold text-neutral-900">Ruang kerja yang aman.</h3>
          <p className="mt-2 text-xs leading-relaxed text-neutral-600">Pengaturan akun tersimpan untuk pengguna yang sedang masuk.</p>
        </aside>
      </div>
    </>
  )
}

function tabDescription(tab: SettingsTab) {
  if (tab === 'Profil') return 'Informasi akun yang terlihat oleh rekan satu tim.'
  if (tab === 'Notifikasi') return 'Atur jenis pemberitahuan yang Anda inginkan.'
  if (tab === 'Keamanan') return 'Lindungi akses ke akun Planora Anda.'
  return 'Atur bahasa dan zona waktu ruang kerja.'
}
