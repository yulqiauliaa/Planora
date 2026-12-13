// Tipe data yang mengikuti respons backend Planora (lihat docs/API-CONTRACT.md).

export type UserRole = 'PROJECT_MANAGER' | 'TEAM_MEMBER'

export interface User {
  id: string
  name: string
  email: string
  role: UserRole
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
