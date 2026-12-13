import { useEffect, useState } from 'react'
import { Bell, ShieldCheck, SlidersHorizontal, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import api from '../lib/api'
import { getApiErrorMessage } from '../lib/apiHelpers'

const settingsTabs = [
  ['Profil', UserRound],
  ['Notifikasi', Bell],
  ['Keamanan', ShieldCheck],
  ['Preferensi', SlidersHorizontal],
]

const defaultPreferences = {
  taskAssignments: true,
  deadlineReminders: true,
  weeklySummary: false,
}

const notificationLabels = [
  ['taskAssignments', 'Tugas ditugaskan kepada Anda'],
  ['deadlineReminders', 'Pengingat tenggat tugas'],
  ['weeklySummary', 'Ringkasan mingguan'],
]

function roleLabel(role) {
  return role === 'PROJECT_MANAGER' ? 'Project Manager' : 'Anggota Tim'
}

export default function Settings() {
  const { user, updateProfile, changePassword } = useAuth()
  const [tab, setTab] = useState('Profil')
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
    setName(user?.name || '')
  }, [user?.name])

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

  async function saveProfile(event) {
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

  async function savePreferences(event) {
    event.preventDefault()
    clearFeedback()
    setBusy(true)
    try {
      const { data } = await api.patch('/settings', preferences)
      setPreferences({ ...defaultPreferences, ...data.data })
      setNotice('Preferensi berhasil disimpan.')
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Preferensi gagal disimpan.'))
    } finally {
      setBusy(false)
    }
  }

  async function savePassword(event) {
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

  function togglePreference(key) {
    setPreferences((current) => ({ ...current, [key]: !current[key] }))
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">WORKSPACE / PREFERENCES</div>
          <h1>Pengaturan</h1>
          <p className="muted">Kelola profil, keamanan, dan preferensi akun Anda.</p>
        </div>
      </div>

      <div className="settings-layout">
        <aside className="settings-menu" aria-label="Kategori pengaturan">
          {settingsTabs.map(([title, Icon]) => (
            <button
              type="button"
              key={title}
              onClick={() => { setTab(title); clearFeedback() }}
              className={tab === title ? 'settings-tab active' : 'settings-tab'}
              aria-pressed={tab === title}
            >
              <Icon size={17} />{title}
            </button>
          ))}
        </aside>

        <section className="settings-panel" aria-live="polite">
          <div className="section-heading">
            <div>
              <h2>{tab}</h2>
              <p className="muted">{tabDescription(tab)}</p>
            </div>
          </div>

          {error && <p className="auth-error" role="alert">{error}</p>}
          {notice && <p className="success-message" role="status">{notice}</p>}

          {tab === 'Profil' && (
            <form onSubmit={saveProfile}>
              <label className="form-label" htmlFor="profile-name">
                Nama lengkap
                <input
                  id="profile-name"
                  name="name"
                  autoComplete="name"
                  maxLength={100}
                  required
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </label>
              <label className="form-label" htmlFor="profile-email">
                Alamat email
                <input id="profile-email" value={user?.email || ''} disabled />
              </label>
              <label className="form-label" htmlFor="profile-role">
                Peran
                <input id="profile-role" value={roleLabel(user?.role)} disabled />
              </label>
              <p className="data-note">Email dan peran dikelola dengan aman dan tidak dapat diubah dari halaman ini.</p>
              <button type="submit" className="primary-btn" disabled={busy || !name.trim()}>
                {busy ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </form>
          )}

          {tab === 'Notifikasi' && (
            <form onSubmit={savePreferences}>
              <p className="data-note">
                Simpan preferensi pemberitahuan akun. Pengiriman notifikasi otomatis belum termasuk fitur inti proposal.
              </p>
              {notificationLabels.map(([key, label]) => (
                <div className="toggle-row" key={key}>
                  <span>{label}</span>
                  <button
                    type="button"
                    className={preferences[key] ? 'toggle on' : 'toggle'}
                    role="switch"
                    aria-checked={preferences[key]}
                    aria-label={label}
                    onClick={() => togglePreference(key)}
                  >
                    <i />
                  </button>
                </div>
              ))}
              <button type="submit" className="primary-btn settings-save" disabled={busy || preferencesLoading}>
                {busy ? 'Menyimpan...' : 'Simpan Preferensi'}
              </button>
            </form>
          )}

          {tab === 'Keamanan' && (
            <form onSubmit={savePassword}>
              <p className="data-note">Gunakan kata sandi baru minimal 8 karakter. Mengubah kata sandi akan mengakhiri sesi lama.</p>
              <label className="form-label" htmlFor="current-password">
                Kata sandi saat ini
                <input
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
              <label className="form-label" htmlFor="new-password">
                Kata sandi baru
                <input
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
              <label className="form-label" htmlFor="confirm-password">
                Konfirmasi kata sandi baru
                <input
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
              <button type="submit" className="primary-btn" disabled={busy}>
                {busy ? 'Memproses...' : 'Ubah Kata Sandi'}
              </button>
              <p className="data-note"><Link to="/forgot-password">Lupa kata sandi saat ini?</Link></p>
            </form>
          )}

          {tab === 'Preferensi' && (
            <div className="workspace-preferences">
              <div><span>Bahasa</span><b>Bahasa Indonesia</b></div>
              <div><span>Zona waktu</span><b>Jakarta (WIB)</b></div>
              <p className="data-note">Bahasa dan zona waktu mengikuti pengaturan ruang kerja saat ini.</p>
            </div>
          )}
        </section>

        <aside className="settings-tip">
          <span className="tip-icon">✦</span>
          <h3>Ruang kerja yang aman.</h3>
          <p>Pengaturan akun tersimpan untuk pengguna yang sedang masuk.</p>
        </aside>
      </div>
    </>
  )
}

function tabDescription(tab) {
  if (tab === 'Profil') return 'Informasi akun yang terlihat oleh rekan satu tim.'
  if (tab === 'Notifikasi') return 'Atur jenis pemberitahuan yang Anda inginkan.'
  if (tab === 'Keamanan') return 'Lindungi akses ke akun Planora Anda.'
  return 'Atur bahasa dan zona waktu ruang kerja.'
}
