import { useEffect, useState } from 'react'
import { Mail, Plus, Search, UserMinus } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import api from '../lib/api'
import { getApiErrorMessage } from '../lib/apiHelpers'

function roleLabel(role) {
  return role === 'PROJECT_MANAGER' ? 'Project Manager' : 'Anggota Tim'
}

export default function Team() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const requestedProjectId = searchParams.get('project')
  const [projects, setProjects] = useState([])
  const [projectId, setProjectId] = useState('')
  const [members, setMembers] = useState([])
  const [search, setSearch] = useState('')
  const [candidates, setCandidates] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  async function loadMembers(targetProjectId = projectId) {
    if (!targetProjectId) {
      setMembers([])
      return
    }
    const { data } = await api.get(`/projects/${targetProjectId}/members`)
    setMembers(data.data)
  }

  useEffect(() => {
    let active = true
    api.get('/projects')
      .then(({ data }) => {
        if (!active) return
        setProjects(data.data)
        const firstId = data.data.some((project) => project.id === requestedProjectId)
          ? requestedProjectId
          : data.data[0]?.id || ''
        setProjectId(firstId)
        if (firstId) return api.get(`/projects/${firstId}/members`)
        return null
      })
      .then((response) => {
        if (active && response) setMembers(response.data.data)
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError, 'Data tim gagal dimuat.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [requestedProjectId])

  async function changeProject(event) {
    const nextProjectId = event.target.value
    setProjectId(nextProjectId)
    setError('')
    setCandidates([])
    try {
      await loadMembers(nextProjectId)
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Anggota proyek gagal dimuat.'))
    }
  }

  async function searchMembers(event) {
    event.preventDefault()
    setError('')
    setCandidates([])
    if (search.trim().length < 2) {
      setError('Masukkan minimal 2 karakter untuk mencari akun.')
      return
    }
    try {
      const { data } = await api.get(`/projects/${projectId}/member-candidates`, {
        params: { search: search.trim() },
      })
      setCandidates(data.data)
      if (data.data.length === 0) setError('Tidak ada akun yang cocok atau semua sudah menjadi anggota.')
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Pencarian anggota gagal.'))
    }
  }

  async function addMember(userId) {
    setError('')
    try {
      await api.post(`/projects/${projectId}/members`, { userId })
      await loadMembers()
      setCandidates((current) => current.filter((candidate) => candidate.id !== userId))
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Anggota gagal ditambahkan.'))
    }
  }

  async function removeMember(member) {
    const isSelf = member.id === user.id
    const action = isSelf ? 'Keluar dari proyek' : 'Hapus dari proyek'
    if (!window.confirm(`${action}: ${member.name}?`)) return
    setError('')
    try {
      await api.delete(`/projects/${projectId}/members/${member.id}`)
      await loadMembers()
      if (isSelf) {
        setProjectId('')
        setMembers([])
      }
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Keanggotaan proyek gagal diperbarui.'))
    }
  }

  async function changeMemberRole(member, role) {
    setError('')
    try {
      await api.patch(`/projects/${projectId}/members/${member.id}`, { role })
      await loadMembers()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Peran anggota gagal diubah.'))
    }
  }

  const activeProject = projects.find((project) => project.id === projectId)
  const isProjectManager = activeProject?.projectRole === 'PROJECT_MANAGER'

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">WORKSPACE / COLLABORATION</div>
          <h1>Tim</h1>
          <p className="muted">Lihat dan kelola anggota pada proyek yang kamu ikuti.</p>
        </div>
      </div>

      {projects.length > 0 && (
        <label className="form-label project-picker" htmlFor="team-project">
          Pilih proyek
          <select id="team-project" value={projectId} onChange={changeProject}>
            {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
          </select>
        </label>
      )}

      {error && <p className="auth-error" role="alert">{error}</p>}
      {loading && <p className="data-note" role="status">Memuat anggota...</p>}
      {!loading && projects.length === 0 && <div className="empty-state">Kamu belum tergabung dalam proyek.</div>}

      {!loading && activeProject && (
        <>
          <div className="section-heading">
            <div>
              <h2>{activeProject.name} <span className="count-pill">{members.length}</span></h2>
              <p className="muted">Anggota proyek</p>
            </div>
          </div>

          {isProjectManager && (
            <form className="member-search-form" onSubmit={searchMembers}>
              <label className="search-field">
                <Search size={16} />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Cari nama atau email akun..."
                  aria-label="Cari anggota berdasarkan nama atau email"
                />
              </label>
              <button type="submit" className="outline-btn">Cari akun</button>
            </form>
          )}

          {candidates.length > 0 && (
            <div className="candidate-list">
              {candidates.map((candidate) => (
                <article className="candidate-row" key={candidate.id}>
                  <div><b>{candidate.name}</b><small>{candidate.email}</small></div>
                  <button type="button" className="outline-btn" onClick={() => addMember(candidate.id)}>
                    <Plus size={15} /> Tambahkan
                  </button>
                </article>
              ))}
            </div>
          )}

          <div className="member-grid">
            {members.map((member, index) => (
              <article className="member-card" key={member.id}>
                <div className={`member-avatar m${index % 4}`}>
                  {member.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}
                </div>
                <h3>{member.name}</h3>
                {isProjectManager ? (
                  <label className="form-label">
                    Peran proyek
                    <select
                      value={member.role}
                      onChange={(event) => changeMemberRole(member, event.target.value)}
                      aria-label={`Ubah peran ${member.name}`}
                    >
                      <option value="PROJECT_MANAGER">Project Manager</option>
                      <option value="TEAM_MEMBER">Anggota Tim</option>
                    </select>
                  </label>
                ) : <span className="role-pill">{roleLabel(member.role)}</span>}
                <p><Mail size={14} />{member.email}</p>
                {((isProjectManager && member.id !== user.id) || member.id === user.id) && (
                  <button type="button" className="outline-btn full-btn" onClick={() => removeMember(member)}>
                    <UserMinus size={15} /> {member.id === user.id ? 'Keluar proyek' : 'Hapus dari proyek'}
                  </button>
                )}
              </article>
            ))}
          </div>
        </>
      )}
    </>
  )
}
