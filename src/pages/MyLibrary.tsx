import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage } from '../services/api'
import { useAuth } from '../services/auth-context'
import type { Video } from '../types'
import VideoCard from '../components/VideoCard'
import { EmptyState, ErrorNotice, Loading } from '../components/States'

export default function MyLibrary() {
  const { savedIds } = useAuth()
  const [videos, setVideos] = useState<Video[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    api.get<Video[]>('watchlist/').then(({ data }) => { if (active) { setVideos(data); setError('') } })
      .catch(err => { if (active) setError(errorMessage(err)) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [retry])

  const saved = videos.filter(video => savedIds.includes(video.id))
  return <main className="container page">
    <div className="page-heading"><h1>My Library</h1><p>Keep your saved lessons in one place and return whenever you're ready.</p></div>
    {loading ? <Loading /> : error ? <ErrorNotice message={error} onRetry={() => { setLoading(true); setRetry(i => i + 1) }} /> : saved.length ? <>
      <div className="results-line"><strong>{saved.length} saved {saved.length === 1 ? 'lesson' : 'lessons'}</strong></div>
      <div className="video-grid">{saved.map(video => <VideoCard key={video.id} video={video} />)}</div>
    </> : <EmptyState icon="bookmark" title="Your library is empty" text="Save a lesson while exploring to build your own learning collection." action={<Link to="/explore" className="btn btn-primary">Browse videos</Link>} />}
  </main>
}
