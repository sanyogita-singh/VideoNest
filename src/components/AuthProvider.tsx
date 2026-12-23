import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { User, Video } from '../types'
import api, { errorMessage, prepareCsrf } from '../services/api'
import { AuthContext } from '../services/auth-context'
import type { RegisterInput } from '../services/auth-context'

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [savedIds, setSavedIds] = useState<string[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      try {
        await prepareCsrf()
        const { data } = await api.get<{ user: User | null }>('auth/me/')
        if (active) setUser(data.user)
        const saved = data.user ? await api.get<Video[]>('watchlist/') : null
        if (active) setSavedIds(saved?.data.map(video => video.id) ?? [])
      } catch (err) {
        if (active) setError(errorMessage(err))
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [])

  async function login(username: string, password: string) {
    await prepareCsrf()
    const { data } = await api.post<{ user: User }>('auth/login/', { username, password })
    setUser(data.user)
    setError('')
    setSavedIds([])
    try {
      const saved = await api.get<Video[]>('watchlist/')
      setSavedIds(saved.data.map(video => video.id))
    } catch {
      setError('Signed in, but saved videos could not be loaded.')
    }
    return data.user
  }

  async function register(input: RegisterInput) {
    await prepareCsrf()
    await api.post('auth/register/', input)
  }

  async function logout() {
    await prepareCsrf()
    await api.post('auth/logout/', {})
    // Reload the public sign-in page after revoking the session, avoiding stale protected routes.
    window.location.replace('/login')
  }

  async function toggleSaved(id: string) {
    if (!user) throw new Error('Sign in to save videos.')
    const exists = savedIds.includes(id)
    if (exists) {
      await api.delete('watchlist/' + id + '/')
      setSavedIds(previous => previous.filter(value => value !== id))
    } else {
      await api.put('watchlist/' + id + '/', {})
      setSavedIds(previous => previous.includes(id) ? previous : [...previous, id])
    }
  }

  return <AuthContext.Provider value={{ user, loading, savedIds, error, login, register, logout, toggleSaved }}>{children}</AuthContext.Provider>
}
