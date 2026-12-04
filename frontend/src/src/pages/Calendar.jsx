import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import api from '../lib/api'
import { formatDate, getApiErrorMessage } from '../lib/apiHelpers'

const weekdays = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const localDateKey = (date) => (
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
)

export default function Calendar() {
  const [monthDate, setMonthDate] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const [tasks, setTasks] = useState([])
  const [error, setError] = useState('')
  const [selectedDate, setSelectedDate] = useState(() => localDateKey(new Date()))

  useEffect(() => {
    let active = true
    async function loadDeadlines() {
      try {
        const { data } = await api.get('/projects', { params: { limit: 100 } })
        const responses = await Promise.all(data.data.map((project) => (
          api.get(`/projects/${project.id}/tasks`, {
            params: { dueAfter: new Date().toISOString(), limit: 100 },
          })
        )))
        if (active) setTasks(responses.flatMap((response) => response.data.data).filter((task) => task.deadline))
      } catch (requestError) {
        if (active) setError(getApiErrorMessage(requestError, 'Data tenggat gagal dimuat.'))
      }
    }
    loadDeadlines()
    return () => { active = false }
  }, [])

  const cells = useMemo(() => {
    const year = monthDate.getFullYear()
    const month = monthDate.getMonth()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const mondayOffset = (new Date(year, month, 1).getDay() + 6) % 7
    const cellCount = Math.ceil((mondayOffset + daysInMonth) / 7) * 7
    return Array.from({ length: cellCount }, (_, index) => (
      new Date(year, month, index - mondayOffset + 1)
    ))
  }, [monthDate])

  const monthLabel = new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(monthDate)

  function changeMonth(offset) {
    setMonthDate((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1))
  }

  const selectedTasks = tasks.filter((task) => (
    new Date(task.deadline).toISOString().slice(0, 10) === selectedDate
  ))
  const upcomingTasks = tasks
    .filter((task) => new Date(task.deadline).getTime() >= Date.now())
    .sort((left, right) => new Date(left.deadline) - new Date(right.deadline))
    .slice(0, 5)

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">WORKSPACE / PLANNING</div>
          <h1>Kalender</h1>
          <p className="muted">Tenggat tugas dari proyek yang kamu ikuti.</p>
        </div>
      </div>

      {error && <p className="auth-error" role="alert">{error}</p>}
      <div className="calendar-layout">
        <section className="calendar-card" aria-label={`Kalender ${monthLabel}`}>
          <div className="calendar-head">
            <div><h2>{monthLabel}</h2><p className="muted">Pilih tanggal untuk melihat tenggat tugas.</p></div>
            <div className="calendar-controls">
              <button type="button" className="icon-button" aria-label="Bulan sebelumnya" onClick={() => changeMonth(-1)}>
                <ChevronLeft />
              </button>
              <button type="button" className="icon-button" aria-label="Bulan berikutnya" onClick={() => changeMonth(1)}>
                <ChevronRight />
              </button>
            </div>
          </div>
          <div className="calendar-grid">
            {weekdays.map((day) => <div className="day-name" key={day}>{day}</div>)}
            {cells.map((date) => {
              const dateKey = localDateKey(date)
              const isOutsideMonth = date.getMonth() !== monthDate.getMonth()
              const now = new Date()
              const isToday = date.getFullYear() === now.getFullYear()
                && date.getMonth() === now.getMonth()
                && date.getDate() === now.getDate()
              const dayTasks = tasks.filter((task) => new Date(task.deadline).toISOString().slice(0, 10) === dateKey)
              return (
                <button
                  type="button"
                  className={`calendar-day${isOutsideMonth ? ' outside' : ''}${isToday ? ' today' : ''}${dateKey === selectedDate ? ' selected' : ''}`}
                  key={dateKey}
                  onClick={() => setSelectedDate(dateKey)}
                  aria-label={`${date.getDate()} ${dayTasks.length ? `, ${dayTasks.length} tenggat tugas` : ''}`}
                >
                  <span>{date.getDate()}</span>
                  {dayTasks.length > 0 && <i className="calendar-task-dot" aria-hidden="true" />}
                </button>
              )
            })}
          </div>
        </section>

        <aside className="agenda-card">
          <span className="eyebrow">TENGGAT TUGAS</span>
          <h3>{formatDate(selectedDate)}</h3>
          {selectedTasks.length ? selectedTasks.map((task) => (
            <p className="calendar-task" key={task.id}>
              <Link to={`/project/${task.projectId}`}>{task.title}</Link>
              <small>{task.project?.name} · {task.status}</small>
            </p>
          )) : <p className="calendar-empty">Tidak ada tugas dengan tenggat pada tanggal ini.</p>}
          <h3 className="upcoming-title">Mendatang</h3>
          {upcomingTasks.map((task) => (
            <p className="calendar-task" key={task.id}>
              <Link to={`/project/${task.projectId}`}>{task.title}</Link>
              <small>{formatDate(task.deadline)} · {task.project?.name}</small>
            </p>
          ))}
        </aside>
      </div>
    </>
  )
}
