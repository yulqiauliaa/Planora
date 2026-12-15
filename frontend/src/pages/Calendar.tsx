import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import api from '../lib/api'
import { formatDate, getApiErrorMessage } from '../lib/apiHelpers'
import {
  dataNoteClass,
  eyebrowClass,
  errorMessageClass,
  iconButtonClass,
  mutedTextClass,
  pageHeadingClass,
} from '../lib/styles'
import type { ApiEnvelope, Project, Task } from '../types/api'

const weekdays = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const localDateKey = (date: Date) => (
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
)

function hasDeadline(task: Task): task is Task & { deadline: string } {
  return task.deadline !== null
}

export default function Calendar() {
  const [monthDate, setMonthDate] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const [tasks, setTasks] = useState<Task[]>([])
  const [error, setError] = useState('')
  const [selectedDate, setSelectedDate] = useState(() => localDateKey(new Date()))

  useEffect(() => {
    let active = true
    async function loadDeadlines() {
      try {
        const { data } = await api.get<ApiEnvelope<Project[]>>('/projects', { params: { limit: 100 } })
        const responses = await Promise.all(data.data.map((project) => (
          api.get<ApiEnvelope<Task[]>>(`/projects/${project.id}/tasks`, {
            params: { dueAfter: new Date().toISOString(), limit: 100 },
          })
        )))
        if (active) setTasks(responses.flatMap((response) => response.data.data).filter(hasDeadline))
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

  function changeMonth(offset: number) {
    setMonthDate((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1))
  }

  const tasksWithDeadline = tasks.filter(hasDeadline)
  const selectedTasks = tasksWithDeadline.filter((task) => (
    new Date(task.deadline).toISOString().slice(0, 10) === selectedDate
  ))
  const upcomingTasks = tasksWithDeadline
    .sort((left, right) => new Date(left.deadline).getTime() - new Date(right.deadline).getTime())
    .slice(0, 5)

  return (
    <>
      <div className={pageHeadingClass}>
        <div>
          <div className={eyebrowClass}>WORKSPACE / PLANNING</div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-neutral-950">Kalender</h1>
          <p className={mutedTextClass}>Tenggat tugas dari proyek yang kamu ikuti.</p>
        </div>
      </div>

      {error && <p className={errorMessageClass} role="alert">{error}</p>}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
        <section className="min-w-0 rounded-xl border border-neutral-200 bg-white p-4 sm:p-5" aria-label={`Kalender ${monthLabel}`}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-neutral-900">{monthLabel}</h2>
              <p className={mutedTextClass}>Pilih tanggal untuk melihat tenggat tugas.</p>
            </div>
            <div className="flex gap-1.5">
              <button type="button" className={iconButtonClass} aria-label="Bulan sebelumnya" onClick={() => changeMonth(-1)}>
                <ChevronLeft />
              </button>
              <button type="button" className={iconButtonClass} aria-label="Bulan berikutnya" onClick={() => changeMonth(1)}>
                <ChevronRight />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 border-t border-l border-neutral-100">
            {weekdays.map((day) => (
              <div className="border-r border-b border-neutral-100 px-1 py-2 text-center text-[10px] text-neutral-400" key={day}>
                {day}
              </div>
            ))}
            {cells.map((date) => {
              const dateKey = localDateKey(date)
              const isOutsideMonth = date.getMonth() !== monthDate.getMonth()
              const now = new Date()
              const isToday = date.getFullYear() === now.getFullYear()
                && date.getMonth() === now.getMonth()
                && date.getDate() === now.getDate()
              const dayTasks = tasksWithDeadline.filter((task) => new Date(task.deadline).toISOString().slice(0, 10) === dateKey)
              return (
                <button
                  type="button"
                  className={`relative flex min-h-14 w-full items-start justify-start border-r border-b border-neutral-100 p-1.5 text-left text-xs transition hover:bg-neutral-50 sm:min-h-[76px] sm:p-2 ${
                    isOutsideMonth ? 'text-neutral-300' : 'text-neutral-700'
                  } ${dateKey === selectedDate ? 'bg-[#f3f7ec]' : 'bg-white'}`}
                  key={dateKey}
                  onClick={() => setSelectedDate(dateKey)}
                  aria-label={`${date.getDate()} ${dayTasks.length ? `, ${dayTasks.length} tenggat tugas` : ''}`}
                >
                  <span className={isToday
                    ? 'grid h-6 w-6 place-items-center rounded-full bg-ink font-semibold text-white'
                    : 'grid h-6 w-6 place-items-center'}
                  >
                    {date.getDate()}
                  </span>
                  {dayTasks.length > 0 && <i className="absolute bottom-2 left-2.5 h-1.5 w-1.5 rounded-full bg-[#8da969]" aria-hidden="true" />}
                </button>
              )
            })}
          </div>
        </section>

        <aside className="rounded-xl border border-neutral-200 bg-white p-4 sm:p-5">
          <span className={eyebrowClass}>TENGGAT TUGAS</span>
          <h3 className="my-2 text-sm font-semibold text-neutral-900">{formatDate(selectedDate)}</h3>
          {selectedTasks.length ? selectedTasks.map((task) => (
            <p className="mb-3 grid gap-1 text-xs text-neutral-800" key={task.id}>
              <Link className="font-medium hover:underline" to={`/project/${task.projectId}`}>{task.title}</Link>
              <small className="text-[11px] text-neutral-500">{task.project?.name} · {task.status}</small>
            </p>
          )) : <p className={dataNoteClass}>Tidak ada tugas dengan tenggat pada tanggal ini.</p>}
          <h3 className="mt-4 border-t border-neutral-100 pt-4 text-sm font-semibold text-neutral-900">Mendatang</h3>
          {upcomingTasks.map((task) => (
            <p className="mb-3 grid gap-1 text-xs text-neutral-800" key={task.id}>
              <Link className="font-medium hover:underline" to={`/project/${task.projectId}`}>{task.title}</Link>
              <small className="text-[11px] text-neutral-500">{formatDate(task.deadline)} · {task.project?.name}</small>
            </p>
          ))}
        </aside>
      </div>
    </>
  )
}
