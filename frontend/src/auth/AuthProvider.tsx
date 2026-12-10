import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '../lib/api'

export type StaffUser = {
  id: number; name: string; email: string; roles: string[]; pending_admin?: boolean; pending_student?: boolean
  student_id?: number | null; avatar_data?: string | null
  preferences?: { theme?: 'light' | 'dark'; notifications?: Record<string, boolean> }
}
type RegisterData = { name: string; email: string; password: string; password_confirmation: string; role: string }
type AuthContextValue = {
  user: StaffUser | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (data: RegisterData) => Promise<{ pending_approval: boolean; message: string }>
  logout: () => Promise<void>
  updateUser: (user: StaffUser) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<StaffUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('hecampus_token')
    if (!token) { setLoading(false); return }
    api.get<StaffUser>('/user')
      .then(({ data }) => setUser(data))
      .catch(() => { localStorage.removeItem('hecampus_token'); setUser(null) })
      .finally(() => setLoading(false))
  }, [])

  useLayoutEffect(() => {
    const accountTheme = user ? localStorage.getItem(`hecampus_theme_${user.id}`) : null
    const theme = user?.preferences?.theme ?? accountTheme ?? localStorage.getItem('hecampus_last_theme') ?? 'light'
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    localStorage.setItem('hecampus_last_theme', theme)
    if (user) localStorage.setItem(`hecampus_theme_${user.id}`, theme)
  }, [user?.id, user?.preferences?.theme])

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    updateUser: setUser,
    async login(email, password) {
      const { data } = await api.post<{ token: string; user: StaffUser }>('/auth/login', { email, password })
      localStorage.setItem('hecampus_token', data.token)
      setUser(data.user)
    },
    async register(formData) {
      const { data } = await api.post<{ token: string | null; user: StaffUser; pending_approval: boolean; message: string }>('/auth/register', formData)
      if (data.token) {
        localStorage.setItem('hecampus_token', data.token)
        setUser(data.user)
      }
      return { pending_approval: data.pending_approval, message: data.message }
    },
    async logout() {
      try { await api.post('/auth/logout') } catch { /* Local sign-out still works if the server is unavailable. */ } finally {
        localStorage.removeItem('hecampus_token')
        setUser(null)
      }
    },
  }), [user, loading])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
