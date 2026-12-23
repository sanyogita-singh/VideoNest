import type { ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../services/auth-context'
import { EmptyState, Loading } from './States'

export default function ProtectedRoute({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <main className="container page"><Loading /></main>
  if (!user) return <Navigate to={'/login?next=' + encodeURIComponent(location.pathname + location.search)} replace />
  if (admin && user.role !== 'admin') return <main className="container page"><EmptyState title="Admin access required" text="Only administrators can manage the course library." icon="shield-lock" action={<Link to="/explore" className="btn btn-primary">Explore videos</Link>} /></main>
  return <>{children}</>
}
