import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ListFilter, Plus, Search, Trash2 } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import api from '../lib/api'
import { formatDate, getApiErrorMessage } from '../lib/apiHelpers'

const taskStatuses = [
  { value: 'ALL', label: 'Semua status' },
  { value: 'TODO', label: 'Belum mulai' },
  { value: 'IN_PROGRESS', label: 'Dikerjakan' },
  { value: 'DONE', label: 'Selesai' },
]
const statusLabels = { TODO: 'Belum mulai', IN_PROGRESS: 'Dikerjakan', DONE: 'Selesai' }
const priorityLabels = { LOW: 'Rendah', MEDIUM: 'Sedang', HIGH: 'Tinggi' }
const transitions = {
  TODO: ['IN_PROGRESS'],
  IN_PROGRESS: ['TODO', 'DONE'],
  DONE: ['IN_PROGRESS'],
}

export default function Tasks() {
  const { user } = useAuth()
  const [projects, setProjects] = useState([])
  const [tasks, setTasks] = useState([])
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('ALL')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [newTask, setNewTask] = useState({ projectId: '', title: '', priority: 'MEDIUM', deadline: '' })
  const managerProjects = projects.filter((project) => project.projectRole === 'PROJECT_MANAGER')

  async function loadTasks() {
    const { data: projectResponse } = await api.get('/projects', { params: { limit: 100 } })
    const availableProjects = projectResponse.data
    const taskResponses = await Promise.all(availableProjects.map((project) => (
      api.get(`/projects/${project.id}/tasks`, {
        params: { assigneeId: user.id, limit: 100 },
      })
    )))
    setProjects(availableProjects)
    setTasks(taskResponses.flatMap((response) => response.data.data))
  }

  useEffect(() => {
    let active = true
    loadTasks()
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError, 'Data tugas gagal dimuat.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [user.id])

  const shownTasks = useMemo(() => tasks.filter((task) => (
    (filter === 'ALL' || task.status === filter)
    && task.title.toLowerCase().includes(query.toLowerCase())
  )), [tasks, query, filter])

  async function createTask(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const { data } = await api.post(`/projects/${newTask.projectId}/tasks`, {
        title: newTask.title,
        priority: newTask.priority,
        deadline: newTask.deadline ? new Date(`${newTask.deadline}T23:59:59.000Z`).toISOString() : null,
        assigneeId: user.id,
      })
      setTasks((current) => [...current, data.data])
      setNewTask({ projectId: '', title: '', priority: 'MEDIUM', deadline: '' })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Tugas gagal dibuat.'))
    } finally {
      setSubmitting(false)
    }
  }

  async function updateStatus(taskId, status) {
    setError('')
    try {
      const { data } = await api.patch(`/tasks/${taskId}/status`, { status })
      setTasks((current) => current.map((task) => (task.id === taskId ? { ...task, ...data.data } : task)))
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Status tugas gagal diubah.'))
    }
  }

  async function archiveTask(task) {
    if (!window.confirm(`Arsipkan tugas "${task.title}"?`)) return
    setError('')
    try {
      await api.delete(`/tasks/${task.id}`)
      setTasks((current) => current.filter((item) => item.id !== task.id))
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Tugas gagal diarsipkan.'))
    }
  }

  const completedThisWeek = tasks.filter((task) => task.status === 'DONE').length

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">WORKSPACE / PERSONAL</div>
          <h1>Tugas Saya</h1>
          <p className="muted">Fokus pada langkah berikutnya. Satu per satu, pasti selesai.</p>
        </div>
        {managerProjects.length > 0 && (
          <details className="task-create">
            <summary className="primary-btn"><Plus size={17} /> Tambah Tugas</summary>
            <form className="form-card task-create-form" onSubmit={createTask}>
              <label className="form-label" htmlFor="task-project">
                Proyek
                <select
                  id="task-project"
                  required
                  value={newTask.projectId}
                  onChange={(event) => setNewTask({ ...newTask, projectId: event.target.value })}
                >
                  <option value="">Pilih proyek</option>
                  {managerProjects.map((project) => <option value={project.id} key={project.id}>{project.name}</option>)}
                </select>
              </label>
              <label className="form-label" htmlFor="task-title">
                Nama tugas
                <input
                  id="task-title"
                  required
                  maxLength={200}
                  value={newTask.title}
                  onChange={(event) => setNewTask({ ...newTask, title: event.target.value })}
                />
              </label>
              <div className="form-two">
                <label className="form-label" htmlFor="task-priority">
                  Prioritas
                  <select
                    id="task-priority"
                    value={newTask.priority}
                    onChange={(event) => setNewTask({ ...newTask, priority: event.target.value })}
                  >
                    {Object.entries(priorityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <label className="form-label" htmlFor="task-deadline">
                  Tenggat
                  <input
                    id="task-deadline"
                    type="date"
                    value={newTask.deadline}
                    onChange={(event) => setNewTask({ ...newTask, deadline: event.target.value })}
                  />
                </label>
              </div>
              <button className="primary-btn" type="submit" disabled={submitting || projects.length === 0}>
                {submitting ? 'Menyimpan...' : 'Simpan Tugas'}
              </button>
            </form>
          </details>
        )}
      </div>

      <div className="task-highlight">
        <div>
          <span className="eyebrow">TUGAS SELESAI</span>
          <h2>Terus bergerak, kamu hebat!</h2>
          <p>{completedThisWeek} tugas selesai dari proyek yang kamu ikuti.</p>
        </div>
        <div className="highlight-number">{completedThisWeek}</div>
      </div>

      {error && <p className="auth-error" role="alert">{error}</p>}
      <div className="section-heading">
        <div>
          <h2>Semua tugas</h2>
          <p className="muted">{shownTasks.length} tugas ditampilkan</p>
        </div>
        <div className="project-tools">
          <label className="search-field">
            <Search size={16} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari tugas..." />
          </label>
          <label className="filter-select-label">
            <ListFilter size={15} />
            <select className="select-control" value={filter} onChange={(event) => setFilter(event.target.value)}>
              {taskStatuses.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
            </select>
          </label>
        </div>
      </div>

      {loading ? <p className="data-note" role="status">Memuat tugas...</p> : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nama Tugas</th>
                <th>Proyek</th>
                <th>Status</th>
                <th>Prioritas</th>
                <th>Tenggat</th>
                <th>Penanggung Jawab</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {shownTasks.map((task) => {
                const isProjectManager = projects.some(
                  (project) => project.id === task.projectId && project.projectRole === 'PROJECT_MANAGER',
                )
                const canChangeStatus = isProjectManager || task.assigneeId === user.id
                const choices = [task.status, ...transitions[task.status]]
                return (
                  <tr key={task.id}>
                    <td><b>{task.title}</b></td>
                    <td><Link to={`/project/${task.projectId}`}>{task.project?.name || 'Proyek'}</Link></td>
                    <td>
                      {canChangeStatus ? (
                        <select
                          className="select-control"
                          aria-label={`Ubah status tugas ${task.title}`}
                          value={task.status}
                          onChange={(event) => updateStatus(task.id, event.target.value)}
                        >
                          {choices.map((status) => <option value={status} key={status}>{statusLabels[status]}</option>)}
                        </select>
                      ) : <span className={`status-label status-${task.status}`}>{statusLabels[task.status]}</span>}
                    </td>
                    <td><span className={`priority priority-${task.priority}`}>{priorityLabels[task.priority]}</span></td>
                    <td>{formatDate(task.deadline)}</td>
                    <td>{task.assignee?.name || 'Belum ditugaskan'}</td>
                    <td>
                      {isProjectManager && (
                        <button type="button" className="icon-button" aria-label={`Arsipkan ${task.title}`} onClick={() => archiveTask(task)}>
                          <Trash2 size={16} />
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!loading && shownTasks.length === 0 && <div className="empty-state">Tidak ada tugas yang cocok.</div>}
        </div>
      )}
    </>
  )
}
