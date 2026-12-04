import { Link } from 'react-router-dom'
import { ArrowUpRight, Users } from 'lucide-react'
import { formatDate } from '../lib/apiHelpers'

export default function ProjectCard({ project, index = 0 }) {
  const colors = ['purple', 'green', 'yellow', 'blue', 'pink', 'orange']
  const memberCount = project._count?.members ?? 0

  return (
    <article className="project-card">
      <div className="project-card-top">
        <span className={`project-symbol ${colors[index % colors.length]}`}>
          {project.name.slice(0, 1).toUpperCase()}
        </span>
        <span className="project-member-count"><Users size={14} /> {memberCount}</span>
      </div>
      <Link to={`/project/${project.id}`} className="project-name">
        {project.name}<ArrowUpRight size={15} />
      </Link>
      <p className="muted project-desc">{project.description || 'Belum ada deskripsi.'}</p>
      <div className="progress-label"><span>Progres</span><b>{project.progress ?? 0}%</b></div>
      <div className="progress-track">
        <span style={{ width: `${project.progress ?? 0}%` }} />
      </div>
      <div className="project-card-bottom">
        <span>{project.tasks ?? 0} tugas</span>
        <span>Diperbarui {formatDate(project.updatedAt)}</span>
      </div>
      <div className="project-meta">
        <span>{project.done ?? 0}/{project.tasks ?? 0} tugas selesai</span>
      </div>
    </article>
  )
}