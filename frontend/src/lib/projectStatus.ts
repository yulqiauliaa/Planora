import type { Project } from '../types/api'

export type ProjectStatus = 'Berjalan' | 'Selesai'

/** Proyek dianggap selesai bila punya tugas dan semuanya berstatus DONE. */
export function getProjectStatus(project: Pick<Project, 'tasks' | 'done'>): ProjectStatus {
  return project.tasks > 0 && project.done >= project.tasks ? 'Selesai' : 'Berjalan'
}
