import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Plus } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import api from '../lib/api'
import { getApiErrorMessage } from '../lib/apiHelpers'

export default function NewProject() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const { data } = await api.post('/projects', { name, description })
      navigate(`/project/${data.data.id}`, { replace: true })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Proyek gagal dibuat.'))
    } finally {
      setSubmitting(false)
    }
  }

  if (user?.role !== 'PROJECT_MANAGER') {
    return (
      <section className="empty-state">
        <h1>Akses khusus Project Manager</h1>
        <p>Hanya Project Manager yang dapat membuat proyek.</p>
        <Link to="/" className="outline-btn">Kembali</Link>
      </section>
    )
  }

  return (
    <>
      <Link to="/" className="back-link"><ArrowLeft size={16} /> Kembali ke proyek</Link>
      <div className="page-heading">
        <div>
          <div className="eyebrow">PROJECT / CREATE</div>
          <h1>Mulai proyek baru</h1>
          <p className="muted">Buat ruang kerja baru untuk ide hebat berikutnya.</p>
        </div>
      </div>

      <div className="new-project-layout">
        <form className="form-card" onSubmit={handleSubmit}>
          <h2>Informasi proyek</h2>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <label className="form-label" htmlFor="project-name">
            Nama proyek
            <input
              id="project-name"
              required
              maxLength={150}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Contoh: Redesign Website"
            />
          </label>
          <label className="form-label" htmlFor="project-description">
            Deskripsi
            <textarea
              id="project-description"
              rows="4"
              maxLength={5000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Ceritakan tujuan dan gambaran proyek..."
            />
          </label>
          <button className="primary-btn" type="submit" disabled={submitting}>
            <Plus size={16} /> {submitting ? 'Membuat...' : 'Buat Proyek'}
          </button>
          <div className="form-actions"><Link className="outline-btn" to="/">Kembali</Link></div>
        </form>

        <aside className="project-tip">
          <span className="tip-icon">✦</span>
          <h3>Awali dengan rencana yang jelas.</h3>
          <p>Setelah proyek dibuat, kamu otomatis menjadi anggota dan dapat mengundang anggota lain.</p>
          <ul>
            <li>Tentukan tujuan yang spesifik</li>
            <li>Bagikan tugas dengan jelas</li>
            <li>Pantau progres secara berkala</li>
          </ul>
        </aside>
      </div>
    </>
  )
}
