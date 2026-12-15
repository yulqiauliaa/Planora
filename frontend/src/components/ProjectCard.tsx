import { Link } from 'react-router-dom'
import { CalendarClock, ListChecks, Users } from 'lucide-react'
import type { Project } from '../types/api'
import { formatDate } from '../lib/apiHelpers'
import { getProjectStatus } from '../lib/projectStatus'

interface ProjectCardProps {
  project: Project
  layout: 'grid' | 'list'
}

export default function ProjectCard({ project, layout }: ProjectCardProps) {
  const status = getProjectStatus(project)
  const done = status === 'Selesai'
  const progress = Math.max(0, Math.min(100, project.progress ?? 0))

  const chip = (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-3 py-1 text-[11px] font-medium ${
        done ? 'bg-mint-card text-neutral-800' : 'bg-lime-card text-neutral-800'
      }`}
    >
      {status}
    </span>
  )
  const roleChip = (
    <span className="inline-flex shrink-0 items-center rounded-full bg-[#eee9ff] px-3 py-1 text-[11px] font-medium text-neutral-800">
      {project.projectRole === 'PROJECT_MANAGER' ? 'Project Manager' : 'Anggota'}
    </span>
  )

  const progressBar = (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100" role="presentation">
      <div className="h-full rounded-full bg-neutral-900" style={{ width: `${progress}%` }} />
    </div>
  )

  const meta = (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-neutral-500">
      <span className="inline-flex items-center gap-1.5">
        <Users className="h-3.5 w-3.5" aria-hidden="true" /> {project._count.members} anggota
      </span>
      <span className="inline-flex items-center gap-1.5">
        <ListChecks className="h-3.5 w-3.5" aria-hidden="true" /> {project.tasks} tugas
      </span>
      <span className="inline-flex items-center gap-1.5">
        <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" /> Diperbarui {formatDate(project.updatedAt)}
      </span>
    </div>
  )

  const description = project.description?.trim() || 'Belum ada deskripsi.'

  if (layout === 'list') {
    return (
      <article className="flex flex-col gap-4 rounded-3xl border border-neutral-200 bg-white p-5 transition hover:border-neutral-300 md:flex-row md:items-center md:gap-8">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-neutral-950">{project.name}</h3>
            {chip}
            {roleChip}
          </div>
          <p className="mt-1.5 line-clamp-1 text-xs text-neutral-500">{description}</p>
        </div>
        <div className="w-full space-y-2 md:w-60">
          <p className="text-[11px] text-neutral-600">
            Progres {project.done}/{project.tasks} tugas · {progress}%
          </p>
          {progressBar}
        </div>
        <div className="md:w-[270px]">{meta}</div>
        <Link
          to={`/project/${project.id}`}
          className="shrink-0 text-xs font-semibold text-neutral-950 underline-offset-4 hover:underline"
        >
          Lihat proyek
        </Link>
      </article>
    )
  }

  return (
    <article className="flex flex-col rounded-3xl border border-neutral-200 bg-white p-6 transition hover:border-neutral-300">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm leading-snug font-semibold text-neutral-950">{project.name}</h3>
        <div className="flex flex-wrap justify-end gap-2">
          {chip}
          {roleChip}
        </div>
      </div>
      <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-xs leading-5 text-neutral-500">{description}</p>

      <div className="mt-5 space-y-2">
        <p className="text-[11px] text-neutral-600">
          Progres {project.done}/{project.tasks} tugas · {progress}%
        </p>
        {progressBar}
      </div>

      <div className="mt-5">{meta}</div>

      <Link
        to={`/project/${project.id}`}
        className="mt-6 inline-flex w-fit text-xs font-semibold text-neutral-950 underline-offset-4 hover:underline"
      >
        Lihat proyek
      </Link>
    </article>
  )
}
