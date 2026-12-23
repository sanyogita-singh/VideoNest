import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api, { errorMessage } from '../services/api'
import type { Video } from '../types'
import { ErrorNotice, Loading } from '../components/States'
import { SaveButton } from '../components/VideoCard'

export default function VideoDetail() {
  const { id } = useParams()
  const [video, setVideo] = useState<Video | null>(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    api.get<Video>('videos/' + id + '/').then(({ data }) => {
      if (active) { setVideo(data); setError('') }
    }).catch(err => { if (active) setError(errorMessage(err, 'Video not found.')) })
    return () => { active = false }
  }, [id, retry])

  return <main className="container page lesson-page">
    <Link to="/explore" className="back-link"><i className="bi bi-arrow-left" /> Back to explore</Link>
    {error ? <ErrorNotice message={error} onRetry={() => { setError(''); setRetry(i => i + 1) }} /> : !video ? <Loading /> : <>
      <div className="lesson-grid">
        <section>
          <div className="player-wrap"><iframe title={video.title} src={'https://www.youtube-nocookie.com/embed/' + video.youtube_id} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /></div>
          <div className="lesson-description">
            <div className="video-meta"><Link to={'/explore?category=' + video.category_id}>{video.category_name}</Link><span>{video.level}</span></div>
            <h1>{video.title}</h1><p className="lesson-creator">{video.creator || 'YouTube lesson'}</p>
            <h2>About this lesson</h2><p className="lesson-text">{video.description}</p>
          </div>
        </section>
        <aside className="lesson-sidebar">
          <div className="panel"><h2 className="h5">Lesson details</h2><dl className="lesson-facts"><dt>Subject</dt><dd>{video.category_name}</dd><dt>Level</dt><dd>{video.level}</dd><dt>Source</dt><dd>YouTube</dd></dl><SaveButton videoId={video.id} /><a className="btn btn-outline-secondary w-100 mt-3" href={video.youtube_url} target="_blank" rel="noreferrer"><i className="bi bi-box-arrow-up-right me-2" />Watch on YouTube</a></div>
          <div className="panel mt-3"><h2 className="h5">Keep learning</h2><p className="text-secondary">Find more videos in this subject.</p><Link to={'/explore?category=' + video.category_id} className="btn btn-primary w-100">Explore {video.category_name}</Link></div>
        </aside>
      </div>
    </>}
  </main>
}
