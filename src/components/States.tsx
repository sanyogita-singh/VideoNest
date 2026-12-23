import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return <div className="state-panel" role="status"><div className="spinner-border spinner-border-sm text-primary" aria-hidden="true" /><p className="mb-0">{label}</p></div>
}

export function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <div className="alert alert-danger d-flex align-items-center justify-content-between gap-3" role="alert"><span>{message}</span>{onRetry && <button type="button" className="btn btn-sm btn-outline-danger flex-shrink-0" onClick={onRetry}>Retry</button>}</div>
}

export function EmptyState({ icon = 'collection-play', title, text, action }: { icon?: string; title: string; text: string; action?: ReactNode }) {
  return <div className="state-panel empty-state"><i className={'bi bi-' + icon + ' state-icon'} aria-hidden="true" /><h2 className="h5 mb-1">{title}</h2><p className="text-secondary mb-2">{text}</p>{action}</div>
}

export function NotFound() {
  return <main className="container page"><EmptyState title="Page not found" icon="compass" text="This page may have moved or no longer exists." action={<Link className="btn btn-primary" to="/">Return home</Link>} /></main>
}
