import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import type { Video } from '../types'
import { useAuth } from '../services/auth-context'
import { errorMessage } from '../services/api'

export function Thumbnail({ video, className = '' }: { video: Video; className?: string }) {
  const [failed, setFailed] = useState(false)
  const category = video.category_name.toLowerCase()
  const topic = category.includes('python') ? 'python' : category.includes('django') ? 'django' : category.includes('database') || category.includes('sql') ? 'database' : category.includes('web') ? 'web' : category.includes('tool') || category.includes('git') ? 'tools' : 'general'
  const icons = { python: 'code-slash', django: 'braces', database: 'database', web: 'window', tools: 'git', general: 'journal-code' }
  return <div className={'thumbnail topic-' + topic + ' ' + className}>
    <div className="thumbnail-fallback"><i className={'bi bi-' + icons[topic]} aria-hidden="true" /><span>{video.category_name}</span></div>
    {!failed && <img src={'https://i.ytimg.com/vi/' + video.youtube_id + '/mqdefault.jpg'} alt={video.title + ' preview'} loading="lazy" onError={() => setFailed(true)} />}
    <span className="play-icon" aria-hidden="true"><i className="bi bi-play-fill" /></span>
  </div>
}

export function SaveButton({ videoId, compact = false }: { videoId: string; compact?: boolean }) {
  const { user, savedIds, toggleSaved } = useAuth()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const navigate = useNavigate()
  const location = useLocation()
  const saved = savedIds.includes(videoId)
  const label = saved ? 'Remove from My Library' : 'Save to My Library'

  async function toggle() {
    if (!user) {
      navigate('/login?next=' + encodeURIComponent(location.pathname + location.search))
      return
    }
    setBusy(true)
    setMessage('')
    try { await toggleSaved(videoId) }
    catch (error) { setMessage(errorMessage(error, 'Could not update your library.')) }
    finally { setBusy(false) }
  }

  return <div className={compact ? 'save-compact' : 'save-control'}>
    <button type="button" className={compact ? 'bookmark-button' + (saved ? ' saved' : '') : 'btn btn-outline-primary'} disabled={busy} aria-pressed={saved} aria-label={label} title={label} onClick={toggle}>
      <i className={'bi bi-bookmark' + (saved ? '-fill' : '') + (compact ? '' : ' me-2')} aria-hidden="true" />{!compact && (saved ? 'Saved to library' : 'Save video')}
    </button>
    {message && <span className={compact ? 'card-error' : 'd-block text-danger small mt-2'} role="alert">{message}</span>}
  </div>
}

export default function VideoCard({ video }: { video: Video }) {
  return <article className="video-card">
    <div className="position-relative">
      <Link to={'/videos/' + video.id} aria-label={'Watch ' + video.title}><Thumbnail video={video} /></Link>
      <SaveButton videoId={video.id} compact />
    </div>
    <div className="video-card-body">
      <div className="video-meta"><Link to={'/explore?category=' + video.category_id}>{video.category_name}</Link><span>{video.level}</span></div>
      <h3><Link to={'/videos/' + video.id}>{video.title}</Link></h3>
      <p>{video.description}</p>
      <div className="card-bottom"><span>{video.creator || 'YouTube lesson'}</span><Link to={'/videos/' + video.id} className="card-link">Watch <i className="bi bi-arrow-right" aria-hidden="true" /></Link></div>
    </div>
  </article>
}
