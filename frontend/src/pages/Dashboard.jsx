import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Clock3, FolderKanban, Plus, Search, SlidersHorizontal, Users } from 'lucide-react'
import ProjectCard from '../components/ProjectCard'
import { useAuth } from '../auth/AuthContext'
import api from '../lib/api'
import { getApiErrorMessage } from '../lib/apiHelpers'

export default function Dashboard() {
  const [query, setQuery] = useState('')
  const [projects, setProjects] = useState([])
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const { user } = useAuth()
  const filteredProjects = useMemo(() => projects.filter((project) => (
    project.name.toLowerCase().includes(query.toLowerCase())
  )), [projects, query])

  useEffect(() => {
    let active = true
    Promise.all([api.get('/projects'), api.get('/dashboard')])
      .then(([projectResponse, dashboardResponse]) => {
        if (!active) return
        setProjects(projectResponse.data.data)
        setStats(dashboardResponse.data.data.stats)
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError, 'Data proyek gagal dimuat.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const today = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date())
  const memberCount = projects.reduce((count, project) => count + (project._count?.members ?? 0), 0)

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">{today}</div>
          <h1>Daftar Proyek</h1>
          <p className="muted">Pantau semua pekerjaan dan capai tujuan bersama tim.</p>
        </div>
        {user?.role === 'PROJECT_MANAGER' && (
          <Link className="primary-btn" to="/project/new"><Plus size={17} /> Proyek Baru</Link>
        )}
      </div>

      <section className="stats-grid">
        <Stat icon={FolderKanban} label="Total Proyek" value={stats?.totalProjects ?? '—'} note="Proyek yang kamu ikuti" tone="lavender" />
        <Stat icon={CheckCircle2} label="Tugas Selesai" value={stats?.completedTasks ?? '—'} note={`Dari ${stats?.totalTasks ?? '—'} tugas`} tone="mint" />
        <Stat icon={Clock3} label="Dalam Proses" value={stats?.inProgressTasks ?? '—'} note="Semua proyek yang diikuti" tone="cream" />
        <Stat icon={Users} label="Anggota Tim" value={memberCount} note="Total keanggotaan proyek" tone="bluewash" />
      </section>

      <div className="section-heading">
        <div>
          <h2>Proyek kamu <span className="count-pill">{filteredProjects.length}</span></h2>
          <p className="muted">Semua proyek yang dapat kamu akses.</p>
        </div>
        <div className="project-tools">
          <label className="search-field">
            <Search size={16} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari proyek..." />
          </label>
          <button type="button" className="outline-btn" onClick={() => setQuery('')}>
            <SlidersHorizontal size={15} /> Reset
          </button>
        </div>
      </div>

      {error && <p className="auth-error" role="alert">{error}</p>}
      {loading && <p className="data-note" role="status">Memuat proyek...</p>}
      {!loading && !error && (
        <>
          <div className="project-grid">
            {filteredProjects.map((project, index) => (
              <ProjectCard key={project.id} project={project} index={index} />
            ))}
          </div>
          {filteredProjects.length === 0 && (
            <div className="empty-state">
              {query ? 'Tidak ada proyek yang cocok dengan pencarianmu.' : 'Kamu belum tergabung dalam proyek.'}
            </div>
          )}
        </>
      )}
    </>
  )
}

function Stat({ icon: Icon, label, value, note, tone }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${tone}`}><Icon size={18} /></div>
      <span className="stat-label">{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </div>
  )
}
