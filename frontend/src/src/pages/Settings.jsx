import { useState } from 'react'
import { Bell, ShieldCheck, SlidersHorizontal, UserRound } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'

const settingsTabs = [
  ['Profil', UserRound],
  ['Notifikasi', Bell],
  ['Keamanan', ShieldCheck],
  ['Preferensi', SlidersHorizontal],
]

function roleLabel(role) {
  return role === 'PROJECT_MANAGER' ? 'Project Manager' : 'Anggota Tim'
}

export default function Settings() {
  const [tab, setTab] = useState('Profil')
  const { user } = useAuth()
  const initials = user?.name
    ?.split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || 'U'

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">WORKSPACE / PREFERENCES</div>
          <h1>Pengaturan</h1>
          <p className="muted">Atur ruang kerja agar terasa lebih nyaman untukmu.</p>
        </div>
      </div>

      <div className="settings-layout">
        <aside className="settings-menu" aria-label="Kategori pengaturan">
          {settingsTabs.map(([title, Icon]) => (
            <button
              type="button"
              key={title}
              onClick={() => setTab(title)}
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

          {tab === 'Profil' && (
            <>
              <div className="profile-edit">
                <div className="avatar avatar-large avatar-dark">{initials}</div>
                <div>
                  <b>Foto profil</b>
                  <p className="muted">Pengelolaan foto belum tersedia.</p>
                  <button type="button" className="outline-btn" disabled title="Unggah foto belum tersedia.">
                    Ubah Foto
                  </button>
                </div>
              </div>
              <label className="form-label" htmlFor="profile-name">
                Nama lengkap
                <input id="profile-name" value={user?.name || ''} disabled />
              </label>
              <label className="form-label" htmlFor="profile-email">
                Alamat email
                <input id="profile-email" value={user?.email || ''} disabled />
              </label>
              <label className="form-label" htmlFor="profile-role">
                Peran
                <input id="profile-role" value={roleLabel(user?.role)} disabled />
              </label>
              <button type="button" className="primary-btn" disabled title="Perubahan profil belum didukung API.">
                Simpan Perubahan
              </button>
              <p className="data-note">Profil hanya ditampilkan; perubahan belum dapat disimpan ke server.</p>
            </>
          )}

          {tab === 'Notifikasi' && (
            <div className="settings-unavailable">
              <p>Preferensi notifikasi belum tersedia di API. Kontrol ini dinonaktifkan agar tidak memberi kesan perubahan tersimpan.</p>
              {['Notifikasi tugas dan tenggat', 'Aktivitas proyek dan komentar', 'Ringkasan mingguan melalui email'].map((label) => (
                <div className="toggle-row" key={label}>
                  <span>{label}</span>
                  <button type="button" className="toggle" disabled aria-label={`${label} belum tersedia`}>
                    <i />
                  </button>
                </div>
              ))}
            </div>
          )}

          {tab === 'Keamanan' && (
            <p className="settings-unavailable">
              Pengaturan keamanan dan penggantian kata sandi belum tersedia. Autentikasi dikelola melalui backend.
            </p>
          )}

          {tab === 'Preferensi' && (
            <p className="settings-unavailable">
              Preferensi tampilan belum memiliki penyimpanan. Pengaturan akan ditambahkan setelah kebutuhan dan API disepakati.
            </p>
          )}
        </section>

        <aside className="settings-tip">
          <span className="tip-icon">✦</span>
          <h3>Tetap terhubung</h3>
          <p>Pengaturan akan tersedia setelah layanan backend yang diperlukan siap.</p>
        </aside>
      </div>
    </>
  )
}

function tabDescription(tab) {
  if (tab === 'Profil') return 'Informasi akun dari sesi aktif.'
  if (tab === 'Notifikasi') return 'Preferensi pemberitahuan akun.'
  if (tab === 'Keamanan') return 'Pengaturan autentikasi dan keamanan akun.'
  return 'Preferensi tampilan dan penggunaan aplikasi.'
}
