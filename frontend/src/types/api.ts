// Tipe data yang mengikuti respons backend Planora (lihat docs/API-CONTRACT.md).

export type ProjectRole = 'PROJECT_MANAGER' | 'TEAM_MEMBER'

export interface User {
  id: string
  name: string
  email: string
}

export interface AuthResult {
  accessToken: string
  user: User
}

export interface ApiEnvelope<T> {
  data: T
  message?: string
}

export interface ApiErrorBody {
  error?: {
    code?: string
    message?: string
  }
  message?: string
}

export interface ChangePasswordInput {
  currentPassword: string
  newPassword: string
}

export interface ApiListMeta {
  page: number
  limit: number
  total: number
}

export interface Project {
  id: string
  name: string
  description: string | null
  createdById: string
  createdAt: string
  updatedAt: string
  projectRole: ProjectRole
  /** jumlah tugas aktif */
  tasks: number
  /** jumlah tugas berstatus DONE */
  done: number
  /** persen selesai, 0-100 */
  progress: number
  _count: {
    members: number
    tasks: number
  }
}

export interface DashboardStats {
  totalProjects: number
  totalTasks: number
  completedTasks: number
  inProgressTasks: number
  overdueTasks: number
}
