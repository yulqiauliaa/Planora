import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import api, { TOKEN_STORAGE_KEY } from '../lib/api'

const AuthContext = createContext(null)
const allowedRoles = new Set(['PROJECT_MANAGER', 'TEAM_MEMBER'])

export function AuthProvider({ children }) {
  const [accessToken, setAccessToken] = useState(() => sessionStorage.getItem(TOKEN_STORAGE_KEY))
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState(accessToken ? 'loading' : 'anonymous')
  const [error, setError] = useState('')
  const [verificationAttempt, setVerificationAttempt] = useState(0)

  useEffect(() => {
    if (!accessToken) {
      setUser(null)
      setStatus('anonymous')
      setError('')
      return undefined
    }

    let active = true
    setStatus('loading')
    setError('')

    api.get('/auth/me')
      .then(({ data }) => {
        const profile = data?.data
        if (!profile || !allowedRoles.has(profile.role)) {
          throw new Error('Respons profil dari server tidak sesuai kontrak API.')
        }

        if (active) {
          setUser(profile)
          setStatus('authenticated')
        }
      })
      .catch((requestError) => {
        if (!active) return

        if (requestError.response?.status === 401) {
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

  const establishSession = useCallback((result) => {
    if (!result?.accessToken || !allowedRoles.has(result.user?.role)) {
      throw new Error('Respons autentikasi dari server tidak sesuai kontrak API.')
    }

    sessionStorage.setItem(TOKEN_STORAGE_KEY, result.accessToken)
    setAccessToken(result.accessToken)
    setUser(result.user)
    setStatus('authenticated')
    setError('')

    return result.user
  }, [])

  const login = useCallback(async ({ email, password }) => {
    const { data } = await api.post('/auth/login', { email, password })
    return establishSession(data?.data)
  }, [establishSession])

  const register = useCallback(async ({ name, email, password }) => {
    const { data } = await api.post('/auth/register', { name, email, password })
    return establishSession(data?.data)
  }, [establishSession])

  const updateProfile = useCallback(async ({ name }) => {
    const { data } = await api.patch('/auth/me', { name })
    setUser(data.data)
    return data.data
  }, [])

  const changePassword = useCallback(async (passwords) => {
    const { data } = await api.patch('/auth/password', passwords)
    return establishSession(data?.data)
  }, [establishSession])

  const logout = useCallback(() => {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY)
    setAccessToken(null)
    setUser(null)
    setStatus('anonymous')
    setError('')
  }, [])

  const retrySessionVerification = useCallback(() => {
    setVerificationAttempt((attempt) => attempt + 1)
  }, [])

  const value = useMemo(() => ({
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
  }), [user, status, error, login, register, updateProfile, changePassword, logout, retrySessionVerification])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.')
  }

  return context
}
