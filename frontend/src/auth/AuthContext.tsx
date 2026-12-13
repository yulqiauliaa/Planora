import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { isAxiosError } from 'axios'
import api, { TOKEN_STORAGE_KEY } from '../lib/api'
import type {
  ApiEnvelope,
  AuthResult,
  ChangePasswordInput,
  User,
  UserRole,
} from '../types/api'

export type AuthStatus = 'loading' | 'anonymous' | 'authenticated' | 'verification-error'

interface LoginInput {
  email: string
  password: string
}

interface RegisterInput extends LoginInput {
  name: string
}

interface AuthContextValue {
  user: User | null
  status: AuthStatus
  error: string
  isAuthenticated: boolean
  login: (input: LoginInput) => Promise<User>
  register: (input: RegisterInput) => Promise<User>
  updateProfile: (input: { name: string }) => Promise<User>
  changePassword: (input: ChangePasswordInput) => Promise<User>
  logout: () => void
  retrySessionVerification: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)
const allowedRoles = new Set<UserRole>(['PROJECT_MANAGER', 'TEAM_MEMBER'])

function isValidUser(profile: User | undefined | null): profile is User {
  return !!profile && allowedRoles.has(profile.role)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [accessToken, setAccessToken] = useState<string | null>(() =>
    sessionStorage.getItem(TOKEN_STORAGE_KEY),
  )
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<AuthStatus>(accessToken ? 'loading' : 'anonymous')
  const [error, setError] = useState('')
  const [verificationAttempt, setVerificationAttempt] = useState(0)

  useEffect(() => {
    if (!accessToken) return undefined

    let active = true

    api
      .get<ApiEnvelope<User>>('/auth/me')
      .then(({ data }) => {
        const profile = data?.data
        if (!isValidUser(profile)) {
          throw new Error('Respons profil dari server tidak sesuai kontrak API.')
        }

        if (active) {
          setUser(profile)
          setStatus('authenticated')
        }
      })
      .catch((requestError: unknown) => {
        if (!active) return

        if (isAxiosError(requestError) && requestError.response?.status === 401) {
          sessionStorage.removeItem(TOKEN_STORAGE_KEY)
          setAccessToken(null)
          setUser(null)
          setStatus('anonymous')
          return
        }

        setError('Sesi tidak dapat diverifikasi. Pastikan backend tersedia, lalu coba lagi.')
        setStatus('verification-error')
      })

    return () => {
      active = false
    }
  }, [accessToken, verificationAttempt])

  const establishSession = useCallback((result: AuthResult | undefined): User => {
    if (!result?.accessToken || !isValidUser(result.user)) {
      throw new Error('Respons autentikasi dari server tidak sesuai kontrak API.')
    }

    sessionStorage.setItem(TOKEN_STORAGE_KEY, result.accessToken)
    setAccessToken(result.accessToken)
    setUser(result.user)
    setStatus('authenticated')
    setError('')

    return result.user
  }, [])

  const login = useCallback(
    async ({ email, password }: LoginInput) => {
      const { data } = await api.post<ApiEnvelope<AuthResult>>('/auth/login', { email, password })
      return establishSession(data?.data)
    },
    [establishSession],
  )

  const register = useCallback(
    async ({ name, email, password }: RegisterInput) => {
      const { data } = await api.post<ApiEnvelope<AuthResult>>('/auth/register', {
        name,
        email,
        password,
      })
      return establishSession(data?.data)
    },
    [establishSession],
  )

  const updateProfile = useCallback(async ({ name }: { name: string }) => {
    const { data } = await api.patch<ApiEnvelope<User>>('/auth/me', { name })
    setUser(data.data)
    return data.data
  }, [])

  const changePassword = useCallback(
    async (passwords: ChangePasswordInput) => {
      const { data } = await api.patch<ApiEnvelope<AuthResult>>('/auth/password', passwords)
      return establishSession(data?.data)
    },
    [establishSession],
  )

  const logout = useCallback(() => {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY)
    setAccessToken(null)
    setUser(null)
    setStatus('anonymous')
    setError('')
  }, [])

  const retrySessionVerification = useCallback(() => {
    setStatus('loading')
    setError('')
    setVerificationAttempt((attempt) => attempt + 1)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      error,
      isAuthenticated: status === 'authenticated',
      login,
      register,
      updateProfile,
      changePassword,
      logout,
      retrySessionVerification,
    }),
    [user, status, error, login, register, updateProfile, changePassword, logout, retrySessionVerification],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.')
  }

  return context
}
