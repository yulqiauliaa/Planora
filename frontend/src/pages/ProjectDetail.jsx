import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Activity, ArrowLeft, CalendarDays, MessageCircle, Plus, Trash2, Users } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import api from '../lib/api'
import { formatDate, getApiErrorMessage, toDateInput } from '../lib/apiHelpers'

const taskColumns = [
  { status: 'TODO', label: 'Belum mulai' },
  { status: 'IN_PROGRESS', label: 'Dikerjakan' },
  { status: 'DONE', label: 'Selesai' },
]
const priorityLabels = { LOW: 'Rendah', MEDIUM: 'Sedang', HIGH: 'Tinggi' }
const statusTransitions = {
  TODO: ['IN_PROGRESS'],
  IN_PROGRESS: ['TODO', 'DONE'],
  DONE: ['IN_PROGRESS'],
}

export default function ProjectDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [project, setProject] = useState(null)
  const [tasks, setTasks] = useState([])
  const [members, setMembers] = useState([])
  const [progress, setProgress] = useState(null)
  const [statusHistory, setStatusHistory] = useState([])
  const [comments, setComments] = useState([])
  const [comment, setComment] = useState('')
  const [activeTab, setActiveTab] = useState('board')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const isManager = members.some((member) => member.id === user?.id && member.role === 'PROJECT_MANAGER')

  const loadProject = useCallback(async () => {
    const [projectResponse, tasksResponse, membersResponse, progressResponse, commentsResponse, historyResponse] = await Promise.all([
      api.get(`/projects/${id}`),
      api.get(`/projects/${id}/tasks`, { params: { limit: 100 } }),
      api.get(`/projects/${id}/members`),
      api.get(`/projects/${id}/progress`),
      api.get(`/projects/${id}/comments`, { params: { limit: 100 } }),
      api.get(`/projects/${id}/task-status-history`, { params: { limit: 100 } }),
    ])
    setProject(projectResponse.data.data)
    setTasks(tasksResponse.data.data)
    setMembers(membersResponse.data.data)
    setProgress(progressResponse.data.data)
    setComments(commentsResponse.data.data)
    setStatusHistory(historyResponse.data.data)
  }, [id])

  useEffect(() => {
    let active = true
    loadProject()
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError, 'Data proyek gagal dimuat.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [loadProject])

  async function refresh() {
    setError('')
    try {
      await loadProject()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Data proyek gagal diperbarui.'))
    }
  }

  async function updateProject(event) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    try {
      await api.patch(`/projects/${id}`, {
        name: formData.get('name'),
        description: formData.get('description'),
      })
      await refresh()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Perubahan proyek gagal disimpan.'))
    }
  }

  async function archiveProject() {
    if (!window.confirm(`Arsipkan proyek "${project.name}"?`)) return
    try {
      await api.delete(`/projects/${id}`)
      navigate('/', { replace: true })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Proyek gagal diarsipkan.'))
    }
  }

  async function createTask(event) {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    const deadlineValue = formData.get('deadline')
    try {
      await api.post(`/projects/${id}/tasks`, {
        title: formData.get('title'),
        description: formData.get('description'),
        priority: formData.get('priority'),
        deadline: deadlineValue ? new Date(`${deadlineValue}T23:59:59.000Z`).toISOString() : null,
        assigneeId: formData.get('assigneeId') || null,
      })
      form.reset()
      await refresh()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Tugas gagal dibuat.'))
    }
  }

  async function updateTask(event, task) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const deadlineValue = formData.get('deadline')
    try {
      await api.patch(`/tasks/${task.id}`, {
        title: formData.get('title'),
        description: formData.get('description'),
        priority: formData.get('priority'),
        deadline: deadlineValue ? new Date(`${deadlineValue}T23:59:59.000Z`).toISOString() : null,
        assigneeId: formData.get('assigneeId') || null,
      })
      await refresh()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Perubahan tugas gagal disimpan.'))
    }
  }

  async function changeStatus(task, status) {
    try {
      await api.patch(`/tasks/${task.id}/status`, { status })
      await refresh()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Status tugas gagal diubah.'))
    }
  }

  async function archiveTask(task) {
    if (!window.confirm(`Arsipkan tugas "${task.title}"?`)) return
    try {
      await api.delete(`/tasks/${task.id}`)
      await refresh()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Tugas gagal diarsipkan.'))
    }
  }

  async function addProjectComment(event) {
    event.preventDefault()
    try {
      await api.post(`/projects/${id}/comments`, { content: comment })
      setComment('')
      await refresh()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Komentar gagal dikirim.'))
    }
  }

  async function removeProjectComment(commentId) {
    if (!window.confirm('Hapus komentar ini?')) return
    try {
      await api.delete(`/projects/${id}/comments/${commentId}`)
      await refresh()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Komentar gagal dihapus.'))
    }
  }

  async function updateProjectComment(commentId, content) {
    try {
      await api.patch(`/projects/${id}/comments/${commentId}`, { content })
      await refresh()
      return true
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Komentar gagal diubah.'))
      return false
    }
  }

  if (loading) return <p className="data-note" role="status">Memuat detail proyek...</p>
  if (error && !project) {
    return (
      <section className="empty-state" role="alert">
        <h1>Proyek tidak dapat dimuat</h1>
        <p>{error}</p>
        <Link to="/" className="outline-btn">Kembali ke proyek</Link>
      </section>
    )
  }
  if (!project) return null
  const dailyProgress = Object.entries(progress?.completedByDay || {})
    .sort(([left], [right]) => left.localeCompare(right))
    .slice(-7)
  const highestDailyCount = Math.max(1, ...dailyProgress.map(([, count]) => count))
  const creatorIsMember = members.some((member) => member.id === project.createdById)
  const canArchiveProject = isManager && (!creatorIsMember || project.createdById === user?.id)

  return (
    <>
      <Link to="/" className="back-link"><ArrowLeft size={16} /> Kembali ke proyek</Link>
      <div className="page-heading detail-heading">
        <div>
          <div className="eyebrow">PROJECT / DETAIL</div>
          <h1>{project.name}</h1>
          <p className="muted">{project.description || 'Belum ada deskripsi.'}</p>
        </div>
        {isManager && (
          <div className="project-actions">
            <details>
              <summary className="outline-btn">Ubah Proyek</summary>
              <form className="form-card inline-edit-form" onSubmit={updateProject}>
                <label className="form-label">Nama proyek
                  <input name="name" required maxLength={150} defaultValue={project.name} />
                </label>
                <label className="form-label">Deskripsi
                  <textarea name="description" rows="3" maxLength={5000} defaultValue={project.description || ''} />
                </label>
                <button className="primary-btn" type="submit">Simpan</button>
              </form>
            </details>
            {canArchiveProject && (
              <button type="button" className="outline-btn danger-btn" onClick={archiveProject}>
                <Trash2 size={15} /> Arsipkan
              </button>
            )}
          </div>
        )}
      </div>

      {error && <p className="auth-error" role="alert">{error}</p>}

      <div className="project-summary">
        <div>
          <span className="muted">Progres keseluruhan</span>
          <h2>{progress?.total ? Math.round((progress.byStatus.DONE / progress.total) * 100) : 0}%</h2>
          <div className="progress-track wide">
            <span style={{ width: `${progress?.total ? (progress.byStatus.DONE / progress.total) * 100 : 0}%` }} />
          </div>
        </div>
        <div className="summary-item">
          <CalendarDays />
          <span><small>Tugas terlambat</small><b>{progress?.overdue ?? 0}</b></span>
        </div>
        <div className="summary-item">
          <Users />
          <span><small>Anggota</small><b>{members.length} orang</b></span>
        </div>
        <div className="summary-item">
          <span className="summary-number">{progress?.total ?? 0}</span>
          <span><small>Total tugas</small><b>{progress?.byStatus.DONE ?? 0} selesai</b></span>
        </div>
      </div>

      <section className="progress-report" aria-label="Laporan progres harian">
        <div className="section-heading">
          <div>
            <h2>Progres penyelesaian</h2>
            <p className="muted">Jumlah tugas yang ditandai selesai per hari.</p>
          </div>
        </div>
        {dailyProgress.length ? (
          <div className="progress-days">
            {dailyProgress.map(([date, count]) => (
              <div className="progress-day" key={date}>
                <span>{formatDate(date)}</span>
                <div className="progress-track"><span style={{ width: `${(count / highestDailyCount) * 100}%` }} /></div>
                <b>{count}</b>
              </div>
            ))}
          </div>
        ) : <p className="data-note">Belum ada tugas yang diselesaikan.</p>}
      </section>

      {isManager && (
        <details className="task-create project-task-create">
          <summary className="primary-btn"><Plus size={17} /> Tambah Tugas</summary>
          <form className="form-card task-create-form" onSubmit={createTask}>
            <label className="form-label">Nama tugas
              <input name="title" required maxLength={200} />
            </label>
            <label className="form-label">Deskripsi
              <textarea name="description" rows="2" maxLength={5000} />
            </label>
            <div className="form-two">
              <label className="form-label">Prioritas
                <select name="priority" defaultValue="MEDIUM">
                  {Object.entries(priorityLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                </select>
              </label>
              <label className="form-label">Tenggat
                <input name="deadline" type="date" />
              </label>
            </div>
            <label className="form-label">Penanggung jawab
              <select name="assigneeId" defaultValue="">
                <option value="">Belum ditugaskan</option>
                {members.map((member) => <option value={member.id} key={member.id}>{member.name}</option>)}
              </select>
            </label>
            <button className="primary-btn" type="submit">Simpan Tugas</button>
          </form>
        </details>
      )}

      <div className="section-heading">
        <div>
          <h2>{activeTab === 'activity' ? 'Aktivitas proyek' : 'Daftar tugas'}</h2>
          <p className="muted">
            {activeTab === 'activity'
              ? 'Riwayat perubahan status tugas tercatat otomatis.'
              : 'Aktivitas yang perlu diselesaikan dalam proyek ini.'}
          </p>
        </div>
        <Link className="outline-btn" to={`/team?project=${id}`}>Kelola Anggota</Link>
      </div>

      <div className="project-tabs" role="tablist" aria-label="Tampilan proyek">
        {[
          ['board', 'Papan Tugas'],
          ['list', 'Daftar'],
          ['activity', 'Aktivitas'],
        ].map(([value, label]) => (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === value}
            className={activeTab === value ? 'project-tab active' : 'project-tab'}
            key={value}
            onClick={() => setActiveTab(value)}
          >
            {value === 'activity' && <Activity size={14} />}
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'board' && (
        <div className="task-board">
          {taskColumns.map((column) => {
            const columnTasks = tasks.filter((task) => task.status === column.status)
            return (
              <section className="task-column" key={column.status} aria-label={`Tugas ${column.label}`}>
                <div className="column-title">
                  <span className={`status-dot status-dot-${column.status}`} />
                  {column.label}
                  <span className="count-pill">{columnTasks.length}</span>
                </div>
                {columnTasks.map((task) => (
                  <article className="kanban-card" key={task.id}>
                    <span className={`task-tag priority-${task.priority}`}>{priorityLabels[task.priority]}</span>
                    <b>{task.title}</b>
                    <small>{task.assignee?.name || 'Belum ditugaskan'}</small>
                    <div className="kanban-foot">
                      <span>{formatDate(task.deadline)}</span>
                      <span className="task-card-actions">
                        {(isManager || task.assigneeId === user?.id) && (
                          <select
                            className="select-control"
                            aria-label={`Ubah status tugas ${task.title}`}
                            value={task.status}
                            onChange={(event) => changeStatus(task, event.target.value)}
                          >
                            {[task.status, ...statusTransitions[task.status]].map((status) => (
                              <option value={status} key={status}>{status}</option>
                            ))}
                          </select>
                        )}
                        {isManager && (
                          <button type="button" className="icon-button" aria-label={`Arsipkan tugas ${task.title}`} onClick={() => archiveTask(task)}>
                            <Trash2 size={14} />
                          </button>
                        )}
                      </span>
                    </div>
                    {isManager && (
                      <details className="task-edit">
                        <summary>Ubah detail</summary>
                        <form className="inline-edit-form" onSubmit={(event) => updateTask(event, task)}>
                          <label className="form-label">Judul
                            <input name="title" required maxLength={200} defaultValue={task.title} />
                          </label>
                          <label className="form-label">Deskripsi
                            <textarea name="description" rows="2" maxLength={5000} defaultValue={task.description || ''} />
                          </label>
                          <div className="form-two">
                            <label className="form-label">Prioritas
                              <select name="priority" defaultValue={task.priority}>
                                {Object.entries(priorityLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                              </select>
                            </label>
                            <label className="form-label">Tenggat
                              <input name="deadline" type="date" defaultValue={toDateInput(task.deadline)} />
                            </label>
                          </div>
                          <label className="form-label">Penanggung jawab
                            <select name="assigneeId" defaultValue={task.assigneeId || ''}>
                              <option value="">Belum ditugaskan</option>
                              {members.map((member) => <option value={member.id} key={member.id}>{member.name}</option>)}
                            </select>
                          </label>
                          <button type="submit" className="outline-btn">Simpan Perubahan</button>
                        </form>
                      </details>
                    )}
                    <TaskComments taskId={task.id} currentUserId={user.id} />
                  </article>
                ))}
                {columnTasks.length === 0 && <p className="column-empty">Belum ada tugas di kolom ini.</p>}
              </section>
            )
          })}
        </div>
      )}

      {activeTab === 'list' && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Tugas</th><th>Status</th><th>Prioritas</th><th>Penanggung jawab</th><th>Tenggat</th></tr>
            </thead>
            <tbody>
              {tasks.map((task) => (
                <tr key={task.id}>
                  <td><b>{task.title}</b></td>
                  <td>{taskColumns.find((column) => column.status === task.status)?.label}</td>
                  <td>{priorityLabels[task.priority]}</td>
                  <td>{task.assignee?.name || 'Belum ditugaskan'}</td>
                  <td>{formatDate(task.deadline)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {tasks.length === 0 && <div className="empty-state">Belum ada tugas dalam proyek ini.</div>}
        </div>
      )}

      {activeTab === 'activity' && (
        <div className="activity-list">
          {statusHistory.map((entry) => (
            <article className="activity-item" key={entry.id}>
              <span className={`status-dot status-dot-${entry.newStatus}`} />
              <div>
                <b>{entry.task.title}</b>
                <p>{entry.changedBy.name} mengubah status dari {taskColumns.find((column) => column.status === entry.oldStatus)?.label} ke {taskColumns.find((column) => column.status === entry.newStatus)?.label}.</p>
              </div>
              <time dateTime={entry.changedAt}>{formatDate(entry.changedAt)}</time>
            </article>
          ))}
          {statusHistory.length === 0 && <div className="empty-state">Belum ada perubahan status yang tercatat.</div>}
        </div>
      )}

      <section className="project-comments">
        <div className="section-heading">
          <div><h2><MessageCircle size={18} /> Diskusi Proyek</h2><p className="muted">Komentar untuk seluruh anggota proyek.</p></div>
        </div>
        <form className="comment-form" onSubmit={addProjectComment}>
          <textarea
            required
            maxLength={4000}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="Tulis komentar proyek..."
            aria-label="Komentar proyek"
          />
          <button type="submit" className="primary-btn">Kirim</button>
        </form>
        <CommentList
          comments={comments}
          currentUserId={user.id}
          onDelete={removeProjectComment}
          onEdit={updateProjectComment}
        />
      </section>
    </>
  )
}

function TaskComments({ taskId, currentUserId }) {
  const [open, setOpen] = useState(false)
  const [comments, setComments] = useState([])
  const [content, setContent] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    api.get(`/tasks/${taskId}/comments`, { params: { limit: 100 } })
      .then(({ data }) => setComments(data.data))
      .catch((requestError) => setError(getApiErrorMessage(requestError, 'Komentar tugas gagal dimuat.')))
  }, [open, taskId])

  async function submit(event) {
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

  async function remove(commentId) {
    try {
      await api.delete(`/tasks/${taskId}/comments/${commentId}`)
      setComments((current) => current.filter((comment) => comment.id !== commentId))
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Komentar gagal dihapus.'))
    }
  }

  async function edit(commentId, nextContent) {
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
    <details className="task-comments" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary><MessageCircle size={13} /> Komentar</summary>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <CommentList comments={comments} currentUserId={currentUserId} onDelete={remove} onEdit={edit} />
      <form className="comment-form compact" onSubmit={submit}>
        <input
          required
          maxLength={4000}
          value={content}
          onChange={(event) => setContent(event.target.value)}
          placeholder="Tulis komentar..."
          aria-label="Komentar tugas"
        />
        <button type="submit" className="outline-btn">Kirim</button>
      </form>
    </details>
  )
}

function CommentList({ comments, currentUserId, onDelete, onEdit }) {
  const [editingId, setEditingId] = useState('')
  const [content, setContent] = useState('')

  if (comments.length === 0) return <p className="column-empty">Belum ada komentar.</p>
  return (
    <div className="comment-list">
      {comments.map((item) => (
        <article className="comment-item" key={item.id}>
          <div><b>{item.user?.name || 'Anggota'}</b><small>{formatDate(item.createdAt)}</small></div>
          {editingId === item.id ? (
            <form
              className="comment-form compact"
              onSubmit={async (event) => {
                event.preventDefault()
                if (await onEdit(item.id, content)) setEditingId('')
              }}
            >
              <input required maxLength={4000} value={content} onChange={(event) => setContent(event.target.value)} />
              <button type="submit" className="outline-btn">Simpan</button>
              <button type="button" className="text-button" onClick={() => setEditingId('')}>Batal</button>
            </form>
          ) : <p>{item.content}</p>}
          {item.userId === currentUserId && editingId !== item.id && (
            <div className="comment-actions">
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setContent(item.content)
                  setEditingId(item.id)
                }}
              >
                Ubah
              </button>
              <button type="button" className="text-button" onClick={() => onDelete(item.id)}>Hapus</button>
            </div>
          )}
        </article>
      ))}
    </div>
  )
}
