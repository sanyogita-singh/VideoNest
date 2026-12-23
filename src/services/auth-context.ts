import { createContext, useContext } from 'react'
import type { User } from '../types'

export interface RegisterInput { username: string; name: string; email: string; password: string }
export interface AuthState {
  user: User | null
  loading: boolean
  savedIds: string[]
  error: string
  login: (username: string, password: string) => Promise<User>
  register: (input: RegisterInput) => Promise<void>
  logout: () => Promise<void>
  toggleSaved: (id: string) => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('AuthProvider is missing')
  return context
}
