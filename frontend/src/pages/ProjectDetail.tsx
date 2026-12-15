import { useCallback, useEffect, useState } from 'react'
import type { FormEvent, SyntheticEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Activity, ArrowLeft, CalendarDays, MessageCircle, Plus, Trash2, Users } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/AuthContext'
import api from '../lib/api'
import { formatDate, getApiErrorMessage, toDateInput } from '../lib/apiHelpers'
import {
  dataNoteClass,
  eyebrowClass,
  errorMessageClass,
  formLabelClass,
  iconButtonClass,
  inputClass,
  mutedTextClass,
  outlineButtonClass,
  pageHeadingClass,
  primaryButtonClass,
  sectionHeadingClass,
  sectionTitleClass,
} from '../lib/styles'
import type {
  ApiEnvelope,
  Project,
  ProjectComment,
  ProjectMember,
  ProjectProgress,
  Task,
  TaskPriority,
  TaskStatus,
  TaskStatusHistoryEntry,
} from '../types/api'

const taskColumns = [
  { status: 'TODO', label: 'Belum mulai' },
  { status: 'IN_PROGRESS', label: 'Dikerjakan' },
  { status: 'DONE', label: 'Selesai' },
] as const satisfies readonly { status: TaskStatus; label: string }[]
const priorityLabels: Record<TaskPriority, string> = { LOW: 'Rendah', MEDIUM: 'Sedang', HIGH: 'Tinggi' }
const statusDotClasses: Record<TaskStatus, string> = {
  TODO: 'bg-[#aeb5a8]',
  IN_PROGRESS: 'bg-[#d4b46c]',
  DONE: 'bg-[#91b96b]',
}
const statusBadgeClasses: Record<TaskStatus, string> = {
  TODO: 'bg-slate-100 text-slate-600',
  IN_PROGRESS: 'bg-amber-50 text-amber-700',
  DONE: 'bg-green-50 text-green-700',
}
const priorityClasses: Record<TaskPriority, string> = {
  LOW: 'text-green-700',
  MEDIUM: 'text-amber-700',
  HIGH: 'text-rose-700',
}
const statusTransitions: Record<TaskStatus, TaskStatus[]> = {
  TODO: ['IN_PROGRESS'],
  IN_PROGRESS: ['TODO', 'DONE'],
  DONE: ['IN_PROGRESS'],
}
const projectTabs = [
  ['board', 'Papan Tugas'],
  ['list', 'Daftar'],
  ['activity', 'Aktivitas'],
] as const

interface ProjectMutationInput {
  method: 'POST' | 'PATCH' | 'DELETE'
  url: string
  data?: unknown
}

export default function ProjectDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const currentUserId = user?.id ?? ''
  const [comment, setComment] = useState('')
  const [activeTab, setActiveTab] = useState<(typeof projectTabs)[number][0]>('board')
  const [error, setError] = useState('')

  const loadProject = useCallback(async () => {
    const [projectResponse, tasksResponse, membersResponse, progressResponse, commentsResponse, historyResponse] = await Promise.all([
      api.get<ApiEnvelope<Project>>(`/projects/${id}`),
      api.get<ApiEnvelope<Task[]>>(`/projects/${id}/tasks`, { params: { limit: 100 } }),
      api.get<ApiEnvelope<ProjectMember[]>>(`/projects/${id}/members`),
      api.get<ApiEnvelope<ProjectProgress>>(`/projects/${id}/progress`),
      api.get<ApiEnvelope<ProjectComment[]>>(`/projects/${id}/comments`, { params: { limit: 100 } }),
      api.get<ApiEnvelope<TaskStatusHistoryEntry[]>>(`/projects/${id}/task-status-history`, { params: { limit: 100 } }),
    ])
    return {
      project: projectResponse.data.data,
      tasks: tasksResponse.data.data,
      members: membersResponse.data.data,
      progress: progressResponse.data.data,
      comments: commentsResponse.data.data,
      statusHistory: historyResponse.data.data,
    }
  }, [id])

  const projectQueryKey = ['project-detail', id] as const
  const projectQuery = useQuery({
    queryKey: projectQueryKey,
    queryFn: loadProject,
    enabled: Boolean(id),
  })
  const queryClient = useQueryClient()
  const projectMutation = useMutation({
    mutationFn: ({ method, url, data }: ProjectMutationInput) => api.request({ method, url, data }),
    onSuccess: async () => {
      setError('')
      await queryClient.invalidateQueries({ queryKey: projectQueryKey })
    },
  })
  const project = projectQuery.data?.project ?? null
  const tasks = projectQuery.data?.tasks ?? []
  const members = projectQuery.data?.members ?? []
  const progress = projectQuery.data?.progress ?? null
  const comments = projectQuery.data?.comments ?? []
  const statusHistory = projectQuery.data?.statusHistory ?? []
  const loading = projectQuery.isLoading
  const queryError = projectQuery.error
    ? getApiErrorMessage(projectQuery.error, 'Data proyek gagal dimuat.')
    : ''
  const visibleError = error || queryError
  const isManager = members.some((member) => member.id === user?.id && member.role === 'PROJECT_MANAGER')

  async function updateProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    try {
      await projectMutation.mutateAsync({
        method: 'PATCH',
        url: `/projects/${id}`,
        data: {
          name: formData.get('name'),
          description: formData.get('description'),
        },
      })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Perubahan proyek gagal disimpan.'))
    }
  }

  async function archiveProject() {
    if (!project || !window.confirm(`Arsipkan proyek "${project.name}"?`)) return
    try {
      await projectMutation.mutateAsync({ method: 'DELETE', url: `/projects/${id}` })
      navigate('/', { replace: true })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Proyek gagal diarsipkan.'))
    }
  }

  async function createTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    const deadlineValue = formData.get('deadline')
    try {
      await projectMutation.mutateAsync({
        method: 'POST',
        url: `/projects/${id}/tasks`,
        data: {
          title: formData.get('title'),
          description: formData.get('description'),
          priority: formData.get('priority'),
          deadline: deadlineValue ? new Date(`${deadlineValue}T23:59:59.000Z`).toISOString() : null,
          assigneeId: formData.get('assigneeId') || null,
        },
      })
      form.reset()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Tugas gagal dibuat.'))
    }
  }

  async function updateTask(event: FormEvent<HTMLFormElement>, task: Task) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const deadlineValue = formData.get('deadline')
    try {
      await projectMutation.mutateAsync({
        method: 'PATCH',
        url: `/tasks/${task.id}`,
        data: {
          title: formData.get('title'),
          description: formData.get('description'),
          priority: formData.get('priority'),
          deadline: deadlineValue ? new Date(`${deadlineValue}T23:59:59.000Z`).toISOString() : null,
          assigneeId: formData.get('assigneeId') || null,
        },
      })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Perubahan tugas gagal disimpan.'))
    }
  }

  async function changeStatus(task: Task, status: TaskStatus) {
    try {
      await projectMutation.mutateAsync({
        method: 'PATCH',
        url: `/tasks/${task.id}/status`,
        data: { status },
      })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Status tugas gagal diubah.'))
    }
  }

  async function archiveTask(task: Task) {
    if (!window.confirm(`Arsipkan tugas "${task.title}"?`)) return
    try {
      await projectMutation.mutateAsync({ method: 'DELETE', url: `/tasks/${task.id}` })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Tugas gagal diarsipkan.'))
    }
  }

  async function addProjectComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      await projectMutation.mutateAsync({
        method: 'POST',
        url: `/projects/${id}/comments`,
        data: { content: comment },
      })
      setComment('')
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Komentar gagal dikirim.'))
    }
  }

  async function removeProjectComment(commentId: string) {
    if (!window.confirm('Hapus komentar ini?')) return
    try {
      await projectMutation.mutateAsync({ method: 'DELETE', url: `/projects/${id}/comments/${commentId}` })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Komentar gagal dihapus.'))
    }
  }

  async function updateProjectComment(commentId: string, content: string): Promise<boolean> {
    try {
      await projectMutation.mutateAsync({
        method: 'PATCH',
        url: `/projects/${id}/comments/${commentId}`,
        data: { content },
      })
      return true
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Komentar gagal diubah.'))
      return false
    }
  }

  if (loading) return <p className={dataNoteClass} role="status">Memuat detail proyek...</p>
  if (visibleError && !project) {
    return (
      <section className="rounded-xl border border-neutral-200 bg-white p-8 text-center" role="alert">
        <h1 className="text-xl font-semibold text-neutral-900">Proyek tidak dapat dimuat</h1>
        <p className="my-3 text-sm text-neutral-600">{visibleError}</p>
        <Link to="/" className={outlineButtonClass}>Kembali ke proyek</Link>
      </section>
    )
  }
  if (!project) return null
  const dailyProgress = Object.entries(progress?.completedByDay ?? {})
    .sort(([left], [right]) => left.localeCompare(right))
    .slice(-7)
  const highestDailyCount = Math.max(1, ...dailyProgress.map(([, count]) => count))
  const creatorIsMember = members.some((member) => member.id === project.createdById)
  const canArchiveProject = isManager && (!creatorIsMember || project.createdById === user?.id)

  return (
    <>
      <Link to="/" className="mb-5 inline-flex items-center gap-2 text-xs text-neutral-500 hover:text-neutral-900">
        <ArrowLeft size={16} /> Kembali ke proyek
      </Link>
      <div className={`${pageHeadingClass} mb-5`}>
        <div>
          <div className={eyebrowClass}>PROJECT / DETAIL</div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-neutral-950">{project.name}</h1>
          <p className={mutedTextClass}>{project.description || 'Belum ada deskripsi.'}</p>
        </div>
        {isManager && (
          <div className="flex flex-wrap items-center gap-2">
            <details className="relative">
              <summary className={`${outlineButtonClass} list-none`}>Ubah Proyek</summary>
              <form className="absolute right-0 z-10 mt-2 grid w-[min(90vw,360px)] gap-2 rounded-xl border border-neutral-200 bg-white p-4 shadow-lg" onSubmit={updateProject}>
                <label className={formLabelClass}>Nama proyek
                  <input className={inputClass} name="name" required maxLength={150} defaultValue={project.name} />
                </label>
                <label className={formLabelClass}>Deskripsi
                  <textarea className={inputClass} name="description" rows={3} maxLength={5000} defaultValue={project.description || ''} />
                </label>
                <button className={primaryButtonClass} type="submit">Simpan</button>
              </form>
            </details>
            {canArchiveProject && (
              <button type="button" className={`${outlineButtonClass} border-red-200 text-red-700 hover:bg-red-50`} onClick={archiveProject}>
                <Trash2 size={15} /> Arsipkan
              </button>
            )}
          </div>
        )}
      </div>

      {visibleError && <p className={errorMessageClass} role="alert">{visibleError}</p>}

      <div className="mb-6 grid grid-cols-2 gap-4 rounded-xl border border-neutral-200 bg-white p-4 sm:grid-cols-4 sm:p-5">
        <div>
          <span className="text-xs text-neutral-500">Progres keseluruhan</span>
          <h2 className="my-2 text-2xl font-semibold text-neutral-900">
            {progress?.total ? Math.round((progress.byStatus.DONE / progress.total) * 100) : 0}%
          </h2>
          <div className="h-1.5 w-full max-w-[300px] overflow-hidden rounded-full bg-neutral-100">
            <span className="block h-full rounded-full bg-[#a8cd75]" style={{ width: `${progress?.total ? (progress.byStatus.DONE / progress.total) * 100 : 0}%` }} />
          </div>
        </div>
        <div className="flex items-center gap-2 border-l border-neutral-100 pl-3 text-neutral-500 sm:pl-4">
          <CalendarDays size={18} />
          <span><small className="block text-[11px]">Tugas terlambat</small><b className="mt-1 block text-xs text-neutral-900">{progress?.overdue ?? 0}</b></span>
        </div>
        <div className="flex items-center gap-2 border-l border-neutral-100 pl-3 text-neutral-500 sm:pl-4">
          <Users size={18} />
          <span><small className="block text-[11px]">Anggota</small><b className="mt-1 block text-xs text-neutral-900">{members.length} orang</b></span>
        </div>
        <div className="flex items-center gap-2 border-l border-neutral-100 pl-3 sm:pl-4">
          <span className="text-xl font-semibold text-neutral-900">{progress?.total ?? 0}</span>
          <span><small className="block text-[11px] text-neutral-500">Total tugas</small><b className="mt-1 block text-xs text-neutral-900">{progress?.byStatus.DONE ?? 0} selesai</b></span>
        </div>
      </div>

      <section className="mb-6 rounded-xl border border-neutral-200 bg-white p-4 sm:p-5" aria-label="Laporan progres harian">
        <div className={sectionHeadingClass}>
          <div>
            <h2 className={sectionTitleClass}>Progres penyelesaian</h2>
            <p className={mutedTextClass}>Jumlah tugas yang ditandai selesai per hari.</p>
          </div>
        </div>
        {dailyProgress.length ? (
          <div className="grid gap-2.5">
            {dailyProgress.map(([date, count]) => (
              <div className="grid grid-cols-[90px_minmax(50px,1fr)_24px] items-center gap-2.5 text-[11px] text-neutral-500" key={date}>
                <span className="truncate">{formatDate(date)}</span>
                <div className="h-2 overflow-hidden rounded-full bg-neutral-100">
                  <span className="block h-full rounded-full bg-[#a8cd75]" style={{ width: `${(count / highestDailyCount) * 100}%` }} />
                </div>
                <b className="text-right text-neutral-800">{count}</b>
              </div>
            ))}
          </div>
        ) : <p className={dataNoteClass}>Belum ada tugas yang diselesaikan.</p>}
      </section>

      {isManager && (
        <details className="relative mb-6">
          <summary className={`${primaryButtonClass} list-none`}><Plus size={17} /> Tambah Tugas</summary>
          <form className="mt-3 grid gap-3 rounded-xl border border-neutral-200 bg-white p-5 shadow-sm" onSubmit={createTask}>
            <label className={formLabelClass}>Nama tugas
              <input className={inputClass} name="title" required maxLength={200} />
            </label>
            <label className={formLabelClass}>Deskripsi
              <textarea className={inputClass} name="description" rows={2} maxLength={5000} />
            </label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className={formLabelClass}>Prioritas
                <select className={inputClass} name="priority" defaultValue="MEDIUM">
                  {Object.entries(priorityLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                </select>
              </label>
              <label className={formLabelClass}>Tenggat
                <input className={inputClass} name="deadline" type="date" />
              </label>
            </div>
            <label className={formLabelClass}>Penanggung jawab
              <select className={inputClass} name="assigneeId" defaultValue="">
                <option value="">Belum ditugaskan</option>
                {members.map((member) => <option value={member.id} key={member.id}>{member.name}</option>)}
              </select>
            </label>
            <button className={primaryButtonClass} type="submit">Simpan Tugas</button>
          </form>
        </details>
      )}

      <div className={sectionHeadingClass}>
        <div>
          <h2 className={sectionTitleClass}>{activeTab === 'activity' ? 'Aktivitas proyek' : 'Daftar tugas'}</h2>
          <p className={mutedTextClass}>
            {activeTab === 'activity'
              ? 'Riwayat perubahan status tugas tercatat otomatis.'
              : 'Aktivitas yang perlu diselesaikan dalam proyek ini.'}
          </p>
        </div>
        <Link className={outlineButtonClass} to={`/team?project=${id}`}>Kelola Anggota</Link>
      </div>

      <div className="mb-4 flex gap-2 overflow-x-auto border-b border-neutral-200" role="tablist" aria-label="Tampilan proyek">
        {projectTabs.map(([value, label]) => (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === value}
            className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs transition ${
              activeTab === value
                ? 'border-neutral-900 font-semibold text-neutral-900'
                : 'border-transparent text-neutral-500 hover:text-neutral-900'
            }`}
            key={value}
            onClick={() => setActiveTab(value)}
          >
            {value === 'activity' && <Activity size={14} />}
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'board' && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          {taskColumns.map((column) => {
            const columnTasks = tasks.filter((task) => task.status === column.status)
            return (
              <section className="min-h-64 rounded-xl bg-neutral-100 p-3" key={column.status} aria-label={`Tugas ${column.label}`}>
                <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-neutral-800">
                  <span className={`h-2 w-2 rounded-full ${statusDotClasses[column.status]}`} />
                  {column.label}
                  <span className="ml-auto inline-grid h-5 min-w-5 place-items-center rounded-full bg-white px-1.5 text-[10px] text-neutral-500">{columnTasks.length}</span>
                </div>
                {columnTasks.map((task) => (
                  <article className="mb-2 grid gap-2 rounded-lg border border-neutral-200 bg-white p-3" key={task.id}>
                    <span className={`w-fit rounded-md bg-amber-50 px-2 py-1 text-[10px] ${priorityClasses[task.priority]}`}>{priorityLabels[task.priority]}</span>
                    <b className="text-xs leading-relaxed text-neutral-900">{task.title}</b>
                    <small className="text-[11px] text-neutral-500">{task.assignee?.name || 'Belum ditugaskan'}</small>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-neutral-500">
                      <span>{formatDate(task.deadline)}</span>
                      <span className="inline-flex items-center gap-2">
                        {(isManager || task.assigneeId === user?.id) && (
                          <select
                            className={`${inputClass} w-auto px-2 py-1`}
                            aria-label={`Ubah status tugas ${task.title}`}
                            value={task.status}
                            onChange={(event) => changeStatus(task, event.target.value as TaskStatus)}
                          >
                            {[task.status, ...statusTransitions[task.status]].map((status) => (
                              <option value={status} key={status}>{status}</option>
                            ))}
                          </select>
                        )}
                        {isManager && (
                          <button type="button" className={iconButtonClass} aria-label={`Arsipkan tugas ${task.title}`} onClick={() => archiveTask(task)}>
                            <Trash2 size={14} />
                          </button>
                        )}
                      </span>
                    </div>
                    {isManager && (
                      <details className="mt-2 text-xs text-neutral-600">
                        <summary className="cursor-pointer py-1">Ubah detail</summary>
                        <form className="mt-2 grid gap-2" onSubmit={(event) => updateTask(event, task)}>
                          <label className={formLabelClass}>Judul
                            <input className={inputClass} name="title" required maxLength={200} defaultValue={task.title} />
                          </label>
                          <label className={formLabelClass}>Deskripsi
                            <textarea className={inputClass} name="description" rows={2} maxLength={5000} defaultValue={task.description || ''} />
                          </label>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <label className={formLabelClass}>Prioritas
                              <select className={inputClass} name="priority" defaultValue={task.priority}>
                                {Object.entries(priorityLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                              </select>
                            </label>
                            <label className={formLabelClass}>Tenggat
                              <input className={inputClass} name="deadline" type="date" defaultValue={toDateInput(task.deadline)} />
                            </label>
                          </div>
                          <label className={formLabelClass}>Penanggung jawab
                            <select className={inputClass} name="assigneeId" defaultValue={task.assigneeId || ''}>
                              <option value="">Belum ditugaskan</option>
                              {members.map((member) => <option value={member.id} key={member.id}>{member.name}</option>)}
                            </select>
                          </label>
                          <button type="submit" className={outlineButtonClass}>Simpan Perubahan</button>
                        </form>
                      </details>
                    )}
                    <TaskComments taskId={task.id} currentUserId={currentUserId} />
                  </article>
                ))}
                {columnTasks.length === 0 && <p className="py-2 text-xs leading-relaxed text-neutral-500">Belum ada tugas di kolom ini.</p>}
              </section>
            )
          })}
        </div>
      )}

      {activeTab === 'list' && (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead>
              <tr className="bg-neutral-50 text-[11px] font-medium text-neutral-500">
                <th className="px-4 py-3">Tugas</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Prioritas</th>
                <th className="px-4 py-3">Penanggung jawab</th>
                <th className="px-4 py-3">Tenggat</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => (
                <tr className="border-t border-neutral-100 text-neutral-600" key={task.id}>
                  <td className="px-4 py-3.5"><b className="font-semibold text-neutral-900">{task.title}</b></td>
                  <td className="px-4 py-3.5">
                    <span className={`inline-block rounded-md px-2 py-1 text-[11px] ${statusBadgeClasses[task.status]}`}>
                      {taskColumns.find((column) => column.status === task.status)?.label}
                    </span>
                  </td>
                  <td className={`px-4 py-3.5 ${priorityClasses[task.priority]}`}>{priorityLabels[task.priority]}</td>
                  <td className="px-4 py-3.5">{task.assignee?.name || 'Belum ditugaskan'}</td>
                  <td className="px-4 py-3.5">{formatDate(task.deadline)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {tasks.length === 0 && <div className="p-8 text-center text-sm text-neutral-500">Belum ada tugas dalam proyek ini.</div>}
        </div>
      )}

      {activeTab === 'activity' && (
        <div className="grid gap-px overflow-hidden rounded-xl border border-neutral-200 bg-neutral-200">
          {statusHistory.map((entry) => (
            <article className="grid grid-cols-[10px_minmax(0,1fr)_auto] items-start gap-3 bg-white px-4 py-3.5 max-sm:grid-cols-[10px_minmax(0,1fr)]" key={entry.id}>
              <span className={`mt-1 h-2 w-2 rounded-full ${statusDotClasses[entry.newStatus]}`} />
              <div className="min-w-0">
                <b className="text-xs text-neutral-800">{entry.task.title}</b>
                <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                  {entry.changedBy.name} mengubah status dari {taskColumns.find((column) => column.status === entry.oldStatus)?.label} ke {taskColumns.find((column) => column.status === entry.newStatus)?.label}.
                </p>
              </div>
              <time className="text-[11px] text-neutral-400 max-sm:col-start-2" dateTime={entry.changedAt}>{formatDate(entry.changedAt)}</time>
            </article>
          ))}
          {statusHistory.length === 0 && <div className="bg-white p-8 text-center text-sm text-neutral-500">Belum ada perubahan status yang tercatat.</div>}
        </div>
      )}

      <section className="mt-7 rounded-xl border border-neutral-200 bg-white p-4 sm:p-5">
        <div className={sectionHeadingClass}>
          <div>
            <h2 className={`${sectionTitleClass} flex items-center gap-2`}><MessageCircle size={18} /> Diskusi Proyek</h2>
            <p className={mutedTextClass}>Komentar untuk seluruh anggota proyek.</p>
          </div>
        </div>
        <form className="mb-4 flex flex-col items-stretch gap-2 sm:flex-row sm:items-end" onSubmit={addProjectComment}>
          <textarea
            className={`${inputClass} min-w-0 flex-1 resize-y`}
            required
            maxLength={4000}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="Tulis komentar proyek..."
            aria-label="Komentar proyek"
          />
          <button type="submit" className={primaryButtonClass}>Kirim</button>
        </form>
        <CommentList
          comments={comments}
          currentUserId={currentUserId}
          onDelete={removeProjectComment}
          onEdit={updateProjectComment}
        />
      </section>
    </>
  )
}

interface TaskCommentsProps {
  taskId: string
  currentUserId: string
}

function TaskComments({ taskId, currentUserId }: TaskCommentsProps) {
  const [open, setOpen] = useState(false)
  const [comments, setComments] = useState<ProjectComment[]>([])
  const [content, setContent] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    api.get(`/tasks/${taskId}/comments`, { params: { limit: 100 } })
      .then(({ data }) => setComments(data.data))
      .catch((requestError) => setError(getApiErrorMessage(requestError, 'Komentar tugas gagal dimuat.')))
  }, [open, taskId])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      const { data } = await api.post(`/tasks/${taskId}/comments`, { content })
      setComments((current) => [...current, data.data])
      setContent('')
      setError('')
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Komentar gagal dikirim.'))
    }
  }

  async function remove(commentId: string) {
    try {
      await api.delete(`/tasks/${taskId}/comments/${commentId}`)
      setComments((current) => current.filter((comment) => comment.id !== commentId))
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Komentar gagal dihapus.'))
    }
  }

  async function edit(commentId: string, nextContent: string): Promise<boolean> {
    try {
      const { data } = await api.patch(`/tasks/${taskId}/comments/${commentId}`, { content: nextContent })
      setComments((current) => current.map((item) => (item.id === commentId ? data.data : item)))
      setError('')
      return true
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Komentar gagal diubah.'))
      return false
    }
  }

  return (
    <details className="mt-2 text-xs text-neutral-600" onToggle={(event: SyntheticEvent<HTMLDetailsElement>) => setOpen(event.currentTarget.open)}>
      <summary className="inline-flex cursor-pointer items-center gap-1.5 py-1"><MessageCircle size={13} /> Komentar</summary>
      {error && <p className={errorMessageClass} role="alert">{error}</p>}
      <CommentList comments={comments} currentUserId={currentUserId} onDelete={remove} onEdit={edit} />
      <form className="mt-2 flex flex-col items-stretch gap-2 sm:flex-row" onSubmit={submit}>
        <input
          className={`${inputClass} min-w-0 flex-1`}
          required
          maxLength={4000}
          value={content}
          onChange={(event) => setContent(event.target.value)}
          placeholder="Tulis komentar..."
          aria-label="Komentar tugas"
        />
        <button type="submit" className={outlineButtonClass}>Kirim</button>
      </form>
    </details>
  )
}

interface CommentListProps {
  comments: ProjectComment[]
  currentUserId: string
  onDelete: (commentId: string) => Promise<void>
  onEdit: (commentId: string, content: string) => Promise<boolean>
}

function CommentList({ comments, currentUserId, onDelete, onEdit }: CommentListProps) {
  const [editingId, setEditingId] = useState('')
  const [content, setContent] = useState('')

  if (comments.length === 0) return <p className="py-2 text-xs leading-relaxed text-neutral-500">Belum ada komentar.</p>
  return (
    <div className="grid gap-2">
      {comments.map((item) => (
        <article className="rounded-lg bg-neutral-50 p-3" key={item.id}>
          <div className="flex items-start justify-between gap-2">
            <b className="text-xs font-semibold text-neutral-800">{item.user?.name || 'Anggota'}</b>
            <small className="text-[11px] text-neutral-500">{formatDate(item.createdAt)}</small>
          </div>
          {editingId === item.id ? (
            <form
              className="mt-2 flex flex-col items-stretch gap-2 sm:flex-row"
              onSubmit={async (event: FormEvent<HTMLFormElement>) => {
                event.preventDefault()
                if (await onEdit(item.id, content)) setEditingId('')
              }}
            >
              <input className={`${inputClass} min-w-0 flex-1`} required maxLength={4000} value={content} onChange={(event) => setContent(event.target.value)} />
              <button type="submit" className={outlineButtonClass}>Simpan</button>
              <button type="button" className="cursor-pointer px-2 py-1 text-xs text-red-700 hover:underline" onClick={() => setEditingId('')}>Batal</button>
            </form>
          ) : <p className="my-2 whitespace-pre-wrap text-xs leading-relaxed text-neutral-700">{item.content}</p>}
          {item.userId === currentUserId && editingId !== item.id && (
            <div className="flex gap-3">
              <button
                type="button"
                className="cursor-pointer p-0 text-[11px] text-red-700 hover:underline"
                onClick={() => {
                  setContent(item.content)
                  setEditingId(item.id)
                }}
              >
                Ubah
              </button>
              <button type="button" className="cursor-pointer p-0 text-[11px] text-red-700 hover:underline" onClick={() => onDelete(item.id)}>Hapus</button>
            </div>
          )}
        </article>
      ))}
    </div>
  )
}
