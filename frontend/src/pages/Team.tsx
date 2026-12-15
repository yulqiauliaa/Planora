import { useEffect, useState } from 'react'
import { Mail, Plus, Search, UserMinus } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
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
  outlineButtonClass,
  pageHeadingClass,
  sectionHeadingClass,
  sectionTitleClass,
} from '../lib/styles'
import type { ApiEnvelope, Project, ProjectMember, ProjectRole, User } from '../types/api'

const memberAvatarColors = [
  'bg-[#eee9ff] text-[#7964b9]',
  'bg-[#e4f2db] text-[#668e4b]',
  'bg-[#fff0df] text-[#b47f52]',
  'bg-[#e5f0fa] text-[#668bad]',
] as const

function roleLabel(role: ProjectRole) {
  return role === 'PROJECT_MANAGER' ? 'Project Manager' : 'Anggota Tim'
}

export default function Team() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const requestedProjectId = searchParams.get('project')
  const [projects, setProjects] = useState<Project[]>([])
  const [projectId, setProjectId] = useState('')
  const [members, setMembers] = useState<ProjectMember[]>([])
  const [search, setSearch] = useState('')
  const [candidates, setCandidates] = useState<User[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  async function loadMembers(targetProjectId = projectId) {
    if (!targetProjectId) {
      setMembers([])
      return
    }
    const { data } = await api.get<ApiEnvelope<ProjectMember[]>>(`/projects/${targetProjectId}/members`)
    setMembers(data.data)
  }

  useEffect(() => {
    let active = true
    api.get<ApiEnvelope<Project[]>>('/projects')
      .then(({ data }) => {
        if (!active) return
        setProjects(data.data)
        const firstId = requestedProjectId && data.data.some((project) => project.id === requestedProjectId)
          ? requestedProjectId
          : data.data[0]?.id || ''
        setProjectId(firstId)
        if (firstId) return api.get<ApiEnvelope<ProjectMember[]>>(`/projects/${firstId}/members`)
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

  async function changeProject(event: React.ChangeEvent<HTMLSelectElement>) {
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

  async function searchMembers(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setCandidates([])
    if (search.trim().length < 2) {
      setError('Masukkan minimal 2 karakter untuk mencari akun.')
      return
    }
    try {
      const { data } = await api.get<ApiEnvelope<User[]>>(`/projects/${projectId}/member-candidates`, {
        params: { search: search.trim() },
      })
      setCandidates(data.data)
      if (data.data.length === 0) setError('Tidak ada akun yang cocok atau semua sudah menjadi anggota.')
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Pencarian anggota gagal.'))
    }
  }

  async function addMember(userId: string) {
    setError('')
    try {
      await api.post(`/projects/${projectId}/members`, { userId })
      await loadMembers()
      setCandidates((current) => current.filter((candidate) => candidate.id !== userId))
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Anggota gagal ditambahkan.'))
    }
  }

  async function removeMember(member: ProjectMember) {
    const isSelf = member.id === user?.id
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

  async function changeMemberRole(member: ProjectMember, role: ProjectRole) {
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
      <div className={pageHeadingClass}>
        <div>
          <div className={eyebrowClass}>WORKSPACE / COLLABORATION</div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-neutral-950">Tim</h1>
          <p className={mutedTextClass}>Lihat dan kelola anggota pada proyek yang kamu ikuti.</p>
        </div>
      </div>

      {projects.length > 0 && (
        <label className={`${formLabelClass} mb-5 max-w-md`} htmlFor="team-project">
          Pilih proyek
          <select id="team-project" className={inputClass} value={projectId} onChange={changeProject}>
            {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
          </select>
        </label>
      )}

      {error && <p className={errorMessageClass} role="alert">{error}</p>}
      {loading && <p className={dataNoteClass} role="status">Memuat anggota...</p>}
      {!loading && projects.length === 0 && (
        <div className="rounded-xl border border-dashed border-neutral-200 p-10 text-center text-sm text-neutral-500">
          Kamu belum tergabung dalam proyek.
        </div>
      )}

      {!loading && activeProject && (
        <>
          <div className={sectionHeadingClass}>
            <div>
              <h2 className={sectionTitleClass}>
                {activeProject.name}{' '}
                <span className="inline-grid h-5 min-w-5 place-items-center rounded-full bg-neutral-100 px-1.5 align-middle text-[10px] font-medium text-neutral-500">
                  {members.length}
                </span>
              </h2>
              <p className={mutedTextClass}>Anggota proyek</p>
            </div>
          </div>

          {isProjectManager && (
            <form className="my-4 flex flex-col gap-2 sm:flex-row sm:items-center" onSubmit={searchMembers}>
              <label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-neutral-400">
                <Search size={16} />
                <input
                  className="w-full min-w-0 border-0 bg-transparent text-xs text-neutral-800 outline-none placeholder:text-neutral-400"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Cari nama atau email akun..."
                  aria-label="Cari anggota berdasarkan nama atau email"
                />
              </label>
              <button type="submit" className={outlineButtonClass}>Cari akun</button>
            </form>
          )}

          {candidates.length > 0 && (
            <div className="mb-5 grid gap-2">
              {candidates.map((candidate) => (
                <article className="flex items-center justify-between gap-3 rounded-lg border border-neutral-200 bg-white px-3 py-2.5" key={candidate.id}>
                  <div className="min-w-0">
                    <b className="block truncate text-xs font-semibold text-neutral-800">{candidate.name}</b>
                    <small className="mt-1 block truncate text-[11px] text-neutral-500">{candidate.email}</small>
                  </div>
                  <button type="button" className={outlineButtonClass} onClick={() => addMember(candidate.id)}>
                    <Plus size={15} /> Tambahkan
                  </button>
                </article>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {members.map((member, index) => (
              <article className="relative rounded-xl border border-neutral-200 bg-white px-4 py-6 text-center" key={member.id}>
                <div className={`mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full text-sm font-bold ${memberAvatarColors[index % memberAvatarColors.length]}`}>
                  {member.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}
                </div>
                <h3 className="mb-3 text-sm font-semibold text-neutral-900">{member.name}</h3>
                {isProjectManager ? (
                  <label className={`${formLabelClass} text-left`}>
                    Peran proyek
                    <select
                      className={inputClass}
                      value={member.role}
                      onChange={(event) => changeMemberRole(member, event.target.value as ProjectRole)}
                      aria-label={`Ubah peran ${member.name}`}
                    >
                      <option value="PROJECT_MANAGER">Project Manager</option>
                      <option value="TEAM_MEMBER">Anggota Tim</option>
                    </select>
                  </label>
                ) : (
                  <span className="inline-block rounded-full bg-neutral-100 px-3 py-1 text-[11px] text-neutral-600">
                    {roleLabel(member.role)}
                  </span>
                )}
                <p className="my-3 flex items-center justify-center gap-1.5 break-all text-[11px] text-neutral-500">
                  <Mail size={14} />{member.email}
                </p>
                {((isProjectManager && member.id !== user?.id) || member.id === user?.id) && (
                  <button type="button" className={`${outlineButtonClass} w-full`} onClick={() => removeMember(member)}>
                    <UserMinus size={15} /> {member.id === user?.id ? 'Keluar proyek' : 'Hapus dari proyek'}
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
