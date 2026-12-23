import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage } from '../services/api'
import type { Category, Video, VideoPage } from '../types'
import VideoCard, { Thumbnail } from '../components/VideoCard'
import { EmptyState, ErrorNotice, Loading } from '../components/States'

export function CategoryIcon({ name }: { name: string }) {
  const value = name.toLowerCase()
  const icon = value.includes('python') ? 'code-slash' : value.includes('django') ? 'braces' : value.includes('database') || value.includes('sql') ? 'database' : value.includes('tool') || value.includes('git') ? 'git' : value.includes('web') ? 'window' : 'journal-code'
  return <span className={'category-icon icon-' + icon}><i className={'bi bi-' + icon} aria-hidden="true" /></span>
}

export default function Home() {
  const [categories, setCategories] = useState<Category[]>([])
  const [videos, setVideos] = useState<Video[]>([])
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    Promise.all([api.get<Category[]>('categories/'), api.get<VideoPage>('videos/', { params: { page_size: 6 } })])
      .then(([cats, lessons]) => { if (active) {
        setCategories(cats.data); setVideos(lessons.data.results); setCount(lessons.data.count); setError('')
      } })
      .catch(err => { if (active) setError(errorMessage(err)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [retry])

  const featured = videos[0]
  return <main>
    <section className="container hero-wrap">
      <div className="hero">
        <div className="hero-copy">
          <div className="hero-eyebrow"><span className="hero-dot" /> YOUR PERSONAL LEARNING SPACE</div>
          <h1>Learn something<br className="d-none d-md-block" /> new, <em>every day.</em></h1>
          <p>Build practical skills with a curated library of free educational videos. Find your next lesson, watch at your own pace, and save what matters.</p>
          <div className="hero-actions"><Link to="/explore" className="btn btn-primary btn-lg">Explore courses <i className="bi bi-arrow-right ms-2" /></Link><Link to="/my-library" className="btn btn-hero-secondary btn-lg"><i className="bi bi-bookmark me-2" />My library</Link></div>
          {!loading && !error && count > 0 && <div className="hero-stats"><span><i className="bi bi-collection-play" /> {count} lessons</span><span><i className="bi bi-grid" /> {categories.length} subjects</span><span><i className="bi bi-unlock" /> Free to explore</span></div>}
        </div>
        <div className="hero-visual">
          {featured ? <Link className="hero-feature" to={'/videos/' + featured.id}>
            <div className="hero-feature-top"><span><i className="bi bi-play-circle me-2" />FEATURED LESSON</span><span className="hero-feature-level">{featured.level}</span></div>
            <Thumbnail video={featured} />
            <div className="hero-feature-info"><span><strong>{featured.title}</strong><small>{featured.category_name} · {featured.creator || 'YouTube'}</small></span><span className="hero-feature-arrow"><i className="bi bi-arrow-up-right" /></span></div>
          </Link> : <div className="hero-placeholder"><i className="bi bi-mortarboard" aria-hidden="true" /><span>Explore the library</span></div>}
        </div>
      </div>
    </section>
    <div className="container home-content">
      {loading ? <Loading label="Loading your course library…" /> : error ? <ErrorNotice message={error} onRetry={() => { setLoading(true); setRetry(v => v + 1) }} /> : <>
        <section className="home-section" aria-labelledby="categories-heading">
          <div className="section-heading"><div><h2 id="categories-heading">Explore by subject</h2><p>Choose a topic to start your learning journey.</p></div><Link className="section-link" to="/explore">View all <i className="bi bi-arrow-up-right" /></Link></div>
          {categories.length ? <div className="category-grid">{categories.map(category => <Link key={category.id} to={'/explore?category=' + category.id} className="category-tile"><CategoryIcon name={category.name} /><span className="category-label"><strong>{category.name}</strong><small>{category.video_count} {category.video_count === 1 ? 'lesson' : 'lessons'}</small></span><i className="bi bi-chevron-right category-arrow" /></Link>)}</div> : <EmptyState title="No subjects yet" text="Courses will appear here as the library grows." />}
        </section>
        <section className="home-section" aria-labelledby="lessons-heading">
          <div className="section-heading"><div><h2 id="lessons-heading">Featured lessons</h2><p>Hand-picked videos to help you build real skills.</p></div><Link className="section-link" to="/explore">Browse videos <i className="bi bi-arrow-up-right" /></Link></div>
          {videos.length ? <div className="video-grid">{videos.map(video => <VideoCard key={video.id} video={video} />)}</div> : <EmptyState title="No lessons available" text="Check back after an administrator adds videos." />}
        </section>
      </>}
    </div>
  </main>
}
