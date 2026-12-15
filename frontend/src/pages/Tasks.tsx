import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ListFilter, Plus, Search, Trash2 } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/AuthContext'
import api from '../lib/api'
import { formatDate, getApiErrorMessage } from '../lib/apiHelpers'
import {
  dataNoteClass,
  eyebrowClass,
  errorMessageClass,
  formLabelClass,
  iconButtonClass,
  inputClass,
  mutedTextClass,
  pageHeadingClass,
  primaryButtonClass,
  sectionHeadingClass,
  sectionTitleClass,
} from '../lib/styles'
import type { ApiEnvelope, Project, Task, TaskPriority, TaskStatus } from '../types/api'

const taskStatuses = [
  { value: 'ALL', label: 'Semua status' },
  { value: 'TODO', label: 'Belum mulai' },
  { value: 'IN_PROGRESS', label: 'Dikerjakan' },
  { value: 'DONE', label: 'Selesai' },
]
const statusLabels: Record<TaskStatus, string> = { TODO: 'Belum mulai', IN_PROGRESS: 'Dikerjakan', DONE: 'Selesai' }
const priorityLabels: Record<TaskPriority, string> = { LOW: 'Rendah', MEDIUM: 'Sedang', HIGH: 'Tinggi' }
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
const transitions: Record<TaskStatus, TaskStatus[]> = {
  TODO: ['IN_PROGRESS'],
  IN_PROGRESS: ['TODO', 'DONE'],
  DONE: ['IN_PROGRESS'],
}
const EMPTY_PROJECTS: Project[] = []
const EMPTY_TASKS: Task[] = []

interface CreateTaskInput {
  projectId: string
  title: string
  priority: TaskPriority
  deadline: string | null
  assigneeId: string
}

export default function Tasks() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const queryKey = ['user-tasks', user?.id] as const
  const tasksQuery = useQuery({
    queryKey,
    enabled: Boolean(user),
    queryFn: async () => {
      if (!user) return { projects: [] as Project[], tasks: [] as Task[] }
      const { data: projectResponse } = await api.get<ApiEnvelope<Project[]>>('/projects', { params: { limit: 100 } })
      const availableProjects = projectResponse.data
      const taskResponses = await Promise.all(availableProjects.map((project) => (
        api.get<ApiEnvelope<Task[]>>(`/projects/${project.id}/tasks`, {
          params: { assigneeId: user.id, limit: 100 },
        })
      )))
      return {
        projects: availableProjects,
        tasks: taskResponses.flatMap((response) => response.data.data),
      }
    },
  })
  const projects = tasksQuery.data?.projects ?? EMPTY_PROJECTS
  const tasks = tasksQuery.data?.tasks ?? EMPTY_TASKS
  const queryClientError = tasksQuery.error
    ? getApiErrorMessage(tasksQuery.error, 'Data tugas gagal dimuat.')
    : ''
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'ALL' | TaskStatus>('ALL')
  const [error, setError] = useState('')
  const [newTask, setNewTask] = useState<{ projectId: string; title: string; priority: TaskPriority; deadline: string }>({
    projectId: '',
    title: '',
    priority: 'MEDIUM',
    deadline: '',
  })
  const managerProjects = projects.filter((project) => project.projectRole === 'PROJECT_MANAGER')
  const createTaskMutation = useMutation({
    mutationFn: ({ projectId, ...task }: CreateTaskInput) => api.post(`/projects/${projectId}/tasks`, task),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  })
  const statusMutation = useMutation({
    mutationFn: ({ taskId, status }: { taskId: string; status: TaskStatus }) => (
      api.patch(`/tasks/${taskId}/status`, { status })
    ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  })
  const archiveMutation = useMutation({
    mutationFn: (taskId: string) => api.delete(`/tasks/${taskId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  })

  const shownTasks = useMemo(() => tasks.filter((task) => (
    (filter === 'ALL' || task.status === filter)
    && task.title.toLowerCase().includes(query.toLowerCase())
  )), [tasks, query, filter])

  async function createTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) return
    setError('')
    try {
      await createTaskMutation.mutateAsync({
        ...newTask,
        deadline: newTask.deadline ? new Date(`${newTask.deadline}T23:59:59.000Z`).toISOString() : null,
        assigneeId: user.id,
      })
      setNewTask({ projectId: '', title: '', priority: 'MEDIUM', deadline: '' })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Tugas gagal dibuat.'))
    }
  }

  async function updateStatus(taskId: string, status: TaskStatus) {
    setError('')
    try {
      await statusMutation.mutateAsync({ taskId, status })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Status tugas gagal diubah.'))
    }
  }

  async function archiveTask(task: Task) {
    if (!window.confirm(`Arsipkan tugas "${task.title}"?`)) return
    setError('')
    try {
      await archiveMutation.mutateAsync(task.id)
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Tugas gagal diarsipkan.'))
    }
  }

  const completedThisWeek = tasks.filter((task) => task.status === 'DONE').length

  return (
    <>
      <div className={pageHeadingClass}>
        <div>
          <div className={eyebrowClass}>WORKSPACE / PERSONAL</div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-neutral-950">Tugas Saya</h1>
          <p className={mutedTextClass}>Fokus pada langkah berikutnya. Satu per satu, pasti selesai.</p>
        </div>
        {managerProjects.length > 0 && (
          <details className="relative">
            <summary className={`${primaryButtonClass} list-none`}><Plus size={17} /> Tambah Tugas</summary>
            <form className="mt-3 grid gap-3 rounded-xl border border-neutral-200 bg-white p-5 shadow-sm" onSubmit={createTask}>
              <label className={formLabelClass} htmlFor="task-project">
                Proyek
                <select
                  className={inputClass}
                  id="task-project"
                  required
                  value={newTask.projectId}
                  onChange={(event) => setNewTask({ ...newTask, projectId: event.target.value })}
                >
                  <option value="">Pilih proyek</option>
                  {managerProjects.map((project) => <option value={project.id} key={project.id}>{project.name}</option>)}
                </select>
              </label>
              <label className={formLabelClass} htmlFor="task-title">
                Nama tugas
                <input
                  className={inputClass}
                  id="task-title"
                  required
                  maxLength={200}
                  value={newTask.title}
                  onChange={(event) => setNewTask({ ...newTask, title: event.target.value })}
                />
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className={formLabelClass} htmlFor="task-priority">
                  Prioritas
                  <select
                    className={inputClass}
                    id="task-priority"
                    value={newTask.priority}
                    onChange={(event) => setNewTask({ ...newTask, priority: event.target.value as TaskPriority })}
                  >
                    {Object.entries(priorityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <label className={formLabelClass} htmlFor="task-deadline">
                  Tenggat
                  <input
                    className={inputClass}
                    id="task-deadline"
                    type="date"
                    value={newTask.deadline}
                    onChange={(event) => setNewTask({ ...newTask, deadline: event.target.value })}
                  />
                </label>
              </div>
              <button className={primaryButtonClass} type="submit" disabled={createTaskMutation.isPending || projects.length === 0}>
                {createTaskMutation.isPending ? 'Menyimpan...' : 'Simpan Tugas'}
              </button>
            </form>
          </details>
        )}
      </div>

      <div className="mb-7 flex items-center justify-between gap-4 rounded-xl bg-[#eaf3dc] p-5 sm:p-6">
        <div>
          <span className={eyebrowClass}>TUGAS SELESAI</span>
          <h2 className="my-2 text-lg font-semibold text-neutral-900">Terus bergerak, kamu hebat!</h2>
          <p className="text-sm text-neutral-600">{completedThisWeek} tugas selesai dari proyek yang kamu ikuti.</p>
        </div>
        <div className="text-4xl font-semibold tracking-tight text-[#5e7847]">{completedThisWeek}</div>
      </div>

      {(error || queryClientError) && <p className={errorMessageClass} role="alert">{error || queryClientError}</p>}
      <div className={sectionHeadingClass}>
        <div>
          <h2 className={sectionTitleClass}>Semua tugas</h2>
          <p className={mutedTextClass}>{shownTasks.length} tugas ditampilkan</p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <label className="flex min-w-0 items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-neutral-400 sm:w-64">
            <Search size={16} />
            <input className="w-full min-w-0 border-0 bg-transparent text-xs text-neutral-800 outline-none placeholder:text-neutral-400" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari tugas..." />
          </label>
          <label className="flex items-center gap-2 text-xs text-neutral-500">
            <ListFilter size={15} />
            <select className={`${inputClass} w-auto`} value={filter} onChange={(event) => setFilter(event.target.value as 'ALL' | TaskStatus)}>
              {taskStatuses.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
            </select>
          </label>
        </div>
      </div>

      {tasksQuery.isLoading ? <p className={dataNoteClass} role="status">Memuat tugas...</p> : (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead>
              <tr className="bg-neutral-50 text-[11px] font-medium text-neutral-500">
                <th className="px-4 py-3">Nama Tugas</th>
                <th className="px-4 py-3">Proyek</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Prioritas</th>
                <th className="px-4 py-3">Tenggat</th>
                <th className="px-4 py-3">Penanggung Jawab</th>
                <th className="px-4 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {shownTasks.map((task) => {
                const isProjectManager = projects.some(
                  (project) => project.id === task.projectId && project.projectRole === 'PROJECT_MANAGER',
                )
                const canChangeStatus = isProjectManager || task.assigneeId === user?.id
                const choices = [task.status, ...transitions[task.status]]
                return (
                  <tr className="border-t border-neutral-100 text-neutral-600" key={task.id}>
                    <td className="px-4 py-3.5"><b className="font-semibold text-neutral-900">{task.title}</b></td>
                    <td className="px-4 py-3.5"><Link className="hover:underline" to={`/project/${task.projectId}`}>{task.project?.name || 'Proyek'}</Link></td>
                    <td className="px-4 py-3.5">
                      {canChangeStatus ? (
                        <select
                          className={`${inputClass} w-auto`}
                          aria-label={`Ubah status tugas ${task.title}`}
                          value={task.status}
                          onChange={(event) => updateStatus(task.id, event.target.value as TaskStatus)}
                        >
                          {choices.map((status) => <option value={status} key={status}>{statusLabels[status]}</option>)}
                        </select>
                      ) : (
                        <span className={`inline-block rounded-md px-2 py-1 text-[11px] ${statusBadgeClasses[task.status]}`}>
                          {statusLabels[task.status]}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5"><span className={priorityClasses[task.priority]}>{priorityLabels[task.priority]}</span></td>
                    <td className="px-4 py-3.5">{formatDate(task.deadline)}</td>
                    <td className="px-4 py-3.5">{task.assignee?.name || 'Belum ditugaskan'}</td>
                    <td className="px-4 py-3.5">
                      {isProjectManager && (
                        <button type="button" className={iconButtonClass} aria-label={`Arsipkan ${task.title}`} onClick={() => archiveTask(task)}>
                          <Trash2 size={16} />
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!tasksQuery.isLoading && shownTasks.length === 0 && (
            <div className="p-8 text-center text-sm text-neutral-500">Tidak ada tugas yang cocok.</div>
          )}
        </div>
      )}
    </>
  )
}
