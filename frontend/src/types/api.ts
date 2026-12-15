// Tipe data yang mengikuti respons backend Planora (lihat docs/API-CONTRACT.md).

export type ProjectRole = 'PROJECT_MANAGER' | 'TEAM_MEMBER'
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE'
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH'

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

export interface ProjectMember extends User {
  role: ProjectRole
}

export interface Task {
  id: string
  projectId: string
  title: string
  description: string | null
  status: TaskStatus
  priority: TaskPriority
  deadline: string | null
  assigneeId: string | null
  assignee?: Pick<User, 'id' | 'name'> | null
  project?: Pick<Project, 'id' | 'name'> | null
}

export interface ProjectProgress {
  total: number
  overdue: number
  byStatus: Record<TaskStatus, number>
  completedByDay: Record<string, number>
}

export interface TaskStatusHistoryEntry {
  id: string
  oldStatus: TaskStatus
  newStatus: TaskStatus
  changedAt: string
  task: Pick<Task, 'title'>
  changedBy: Pick<User, 'name'>
}

export interface ProjectComment {
  id: string
  userId: string
  content: string
  createdAt: string
  user?: Pick<User, 'name'> | null
}

export interface NotificationPreferences {
  taskAssignments: boolean
  deadlineReminders: boolean
  weeklySummary: boolean
}

export interface DashboardStats {
  totalProjects: number
  totalTasks: number
  completedTasks: number
  inProgressTasks: number
  overdueTasks: number
}
