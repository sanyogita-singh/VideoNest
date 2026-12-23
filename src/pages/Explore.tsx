import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import api, { errorMessage } from '../services/api'
import type { Category, VideoPage } from '../types'
import VideoCard from '../components/VideoCard'
import { EmptyState, ErrorNotice, Loading } from '../components/States'

export default function Explore() {
  const [params, setParams] = useSearchParams()
  const query = params.get('q') || ''
  const category = params.get('category') || ''
  const page = Math.max(1, Number(params.get('page')) || 1)
  const [search, setSearch] = useState(query)
  const [categories, setCategories] = useState<Category[]>([])
  const [result, setResult] = useState<VideoPage | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [retry, setRetry] = useState(0)

  useEffect(() => { setSearch(query) }, [query])

  useEffect(() => {
    let active = true
    api.get<Category[]>('categories/').then(({ data }) => { if (active) setCategories(data) }).catch(() => { /* The video list remains usable without filters. */ })
    return () => { active = false }
  }, [retry])

  useEffect(() => {
    let active = true
    setLoading(true)
    api.get<VideoPage>('videos/', { params: { q: query, category, page, page_size: 12 } })
      .then(({ data }) => { if (active) { setResult(data); setError('') } })
      .catch(err => { if (active) setError(errorMessage(err)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [query, category, page, retry])

  function update(q: string, cat: string, nextPage = 1) {
    const next = new URLSearchParams()
    if (q) next.set('q', q)
    if (cat) next.set('category', cat)
    if (nextPage > 1) next.set('page', String(nextPage))
    setParams(next)
  }

  function submit(event: FormEvent) { event.preventDefault(); update(search.trim(), category) }
  const pages = result ? Math.ceil(result.count / result.page_size) : 1

  return <main className="container page">
    <div className="page-heading"><h1>Explore courses</h1><p>Find a video, discover a subject, and learn at your own pace.</p></div>
    <form className="search-bar" onSubmit={submit}>
      <i className="bi bi-search" aria-hidden="true" /><input aria-label="Search videos" placeholder="Search for Python, React, Django..." value={search} onChange={event => setSearch(event.target.value)} maxLength={100} />
      <button className="btn btn-primary" type="submit">Search</button>
    </form>
    <div className="filter-list" aria-label="Filter by subject">
      <button className={'filter-pill' + (!category ? ' active' : '')} type="button" onClick={() => update(query, '')}>All subjects</button>
      {categories.map(cat => <button type="button" key={cat.id} className={'filter-pill' + (category === cat.id ? ' active' : '')} onClick={() => update(query, cat.id)}>{cat.name}</button>)}
    </div>
    {loading ? <Loading /> : error ? <ErrorNotice message={error} onRetry={() => setRetry(value => value + 1)} /> : result && <>
      <div className="results-line"><strong>{result.count} {result.count === 1 ? 'lesson' : 'lessons'}</strong>{query && <span> matching “{query}”</span>}</div>
      {result.results.length ? <div className="video-grid">{result.results.map(video => <VideoCard key={video.id} video={video} />)}</div> : <EmptyState icon="search" title="No videos found" text="Try a different search term or subject." action={<button className="btn btn-outline-primary" type="button" onClick={() => { setSearch(''); update('', '') }}>Clear filters</button>} />}
      {pages > 1 && <div className="pagination-line"><button className="btn btn-outline-primary" type="button" disabled={page <= 1} onClick={() => update(query, category, page - 1)}>Previous</button><span>Page {page} of {pages}</span><button className="btn btn-outline-primary" type="button" disabled={page >= pages} onClick={() => update(query, category, page + 1)}>Next</button></div>}
    </>}
  </main>
}
