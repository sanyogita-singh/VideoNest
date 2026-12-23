import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import api, { errorMessage } from '../services/api'
import type { AdminStats, Category, Video, VideoInput, VideoPage } from '../types'
import { EmptyState, ErrorNotice, Loading } from '../components/States'

export function AdminDashboard() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'categories' ? 'categories' : 'videos'
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [videos, setVideos] = useState<Video[]>([])
  const [count, setCount] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [a, c, v] = await Promise.all([api.get<AdminStats>('admin/stats/'), api.get<Category[]>('categories/'), api.get<VideoPage>('videos/', { params: { page, page_size: 10 } })])
      setStats(a.data); setCategories(c.data); setVideos(v.data.results); setCount(v.data.count); setError('')
    } catch (err) { setError(errorMessage(err)) }
    finally { setLoading(false) }
  }, [page])

  useEffect(() => { void load() }, [load])

  function resetCategory() { setEditing(null); setName(''); setDescription('') }

  async function saveCategory(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      if (editing) await api.put('categories/' + editing + '/', { name, description })
      else await api.post('categories/', { name, description })
      setMessage(editing ? 'Subject updated.' : 'Subject created.'); resetCategory(); await load()
    } catch (err) { setError(errorMessage(err)) }
    finally { setBusy(false) }
  }

  async function deleteItem(type: 'videos' | 'categories', id: string, label: string) {
    if (!window.confirm('Delete "' + label + '"? This cannot be undone.')) return
    setBusy(true); setMessage(''); setError('')
    try {
      await api.delete(type + '/' + id + '/')
      setMessage(type === 'videos' ? 'Video deleted.' : 'Subject deleted.')
      if (type === 'videos' && videos.length === 1 && page > 1) setPage(p => p - 1)
      else await load()
    } catch (err) { setError(errorMessage(err)) }
    finally { setBusy(false) }
  }

  return <main className="container page">
    <div className="page-heading admin-heading"><div><h1>Admin dashboard</h1><p>Manage the educational video library.</p></div><Link to="/admin/videos/new" className="btn btn-primary"><i className="bi bi-plus-lg me-2" />Add video</Link></div>
    {stats && <div className="stats-grid">{[{ label: 'Videos', value: stats.videos, icon: 'collection-play' }, { label: 'Subjects', value: stats.categories, icon: 'grid' }, { label: 'Students', value: stats.students, icon: 'people' }].map(item => <div className="stat-card" key={item.label}><span className="stat-icon"><i className={'bi bi-' + item.icon} /></span><div><span>{item.label}</span><strong>{item.value}</strong></div></div>)}</div>}
    <div className="admin-tabs"><button type="button" className={tab === 'videos' ? 'active' : ''} onClick={() => setParams({})}>Videos</button><button type="button" className={tab === 'categories' ? 'active' : ''} onClick={() => setParams({ tab: 'categories' })}>Subjects</button></div>
    {message && <div className="alert alert-success" role="status">{message}</div>}
    {error && <ErrorNotice message={error} onRetry={() => void load()} />}
    {loading ? <Loading /> : tab === 'videos' ? <div className="panel admin-panel">
      <div className="admin-section-header"><h2>Video library</h2><span className="text-secondary">{count} videos</span></div>
      {videos.length ? <div className="table-responsive"><table className="table align-middle admin-table mb-0">
        <thead><tr><th scope="col">Video</th><th scope="col">Subject</th><th scope="col">Level</th><th scope="col" className="text-end">Actions</th></tr></thead>
        <tbody>{videos.map(video => <tr key={video.id}><td><Link className="table-title" to={'/videos/' + video.id}>{video.title}</Link><small className="d-block text-secondary">{video.creator || 'YouTube'}</small></td><td>{video.category_name}</td><td>{video.level}</td><td><div className="table-actions"><Link className="btn btn-sm btn-outline-primary" to={'/admin/videos/' + video.id + '/edit'}>Edit</Link><button type="button" className="btn btn-sm btn-outline-danger" disabled={busy} onClick={() => void deleteItem('videos', video.id, video.title)}>Delete</button></div></td></tr>)}</tbody>
      </table></div> : <EmptyState icon="camera-video" title="No videos yet" text="Add the first educational video." action={<Link to="/admin/videos/new" className="btn btn-primary">Add video</Link>} />}
      {count > 10 && <div className="pagination-line"><button className="btn btn-outline-primary" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</button><span>Page {page} of {Math.ceil(count / 10)}</span><button className="btn btn-outline-primary" disabled={page >= Math.ceil(count / 10)} onClick={() => setPage(p => p + 1)}>Next</button></div>}
    </div> : <div className="admin-categories-grid">
      <div className="panel"><h2 className="h5 mb-3">{editing ? 'Edit subject' : 'Add subject'}</h2><form className="form-stack" onSubmit={saveCategory}>
        <label className="form-label">Subject name<input className="form-control" value={name} onChange={e => setName(e.target.value)} required maxLength={60} /></label>
        <label className="form-label">Description<textarea className="form-control" rows={3} value={description} onChange={e => setDescription(e.target.value)} maxLength={220} /></label>
        <div className="d-flex gap-2"><button type="submit" className="btn btn-primary" disabled={busy}>{editing ? 'Save changes' : 'Add subject'}</button>{editing && <button type="button" className="btn btn-outline-secondary" onClick={resetCategory}>Cancel</button>}</div>
      </form></div>
      <div className="panel"><h2 className="h5 mb-3">Subjects</h2>{categories.length ? <div className="category-admin-list">{categories.map(category => <div className="category-admin-row" key={category.id}><div><strong>{category.name}</strong><small className="d-block text-secondary">{category.video_count} lessons</small></div><div className="table-actions"><button type="button" className="btn btn-sm btn-outline-primary" onClick={() => { setEditing(category.id); setName(category.name); setDescription(category.description) }}>Edit</button><button type="button" disabled={busy} className="btn btn-sm btn-outline-danger" onClick={() => void deleteItem('categories', category.id, category.name)}>Delete</button></div></div>)}</div> : <p className="text-secondary">No subjects yet. Add one to organize lessons.</p>}</div>
    </div>}
  </main>
}

const initialVideo: VideoInput = { title: '', description: '', category_id: '', youtube_url: '', level: 'Beginner', creator: '' }

export function VideoForm() {
  const { id } = useParams()
  const [categories, setCategories] = useState<Category[]>([])
  const [form, setForm] = useState<VideoInput>(initialVideo)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    Promise.all([api.get<Category[]>('categories/'), id ? api.get<Video>('videos/' + id + '/') : Promise.resolve(null)])
      .then(([cats, existing]) => { if (active) {
        setCategories(cats.data); setError('')
        if (existing) { const v = existing.data; setForm({ title: v.title, description: v.description, category_id: v.category_id, youtube_url: v.youtube_url, level: v.level, creator: v.creator }) }
        else setForm({ ...initialVideo, category_id: cats.data[0]?.id || '' })
      } }).catch(err => { if (active) setError(errorMessage(err)) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id, retry])

  function change<K extends keyof VideoInput>(key: K, value: VideoInput[K]) { setForm(previous => ({ ...previous, [key]: value })) }
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('')
    try { if (id) await api.put('videos/' + id + '/', form); else await api.post('videos/', form); navigate('/admin') }
    catch (err) { setError(errorMessage(err)) }
    finally { setBusy(false) }
  }

  return <main className="container page narrow-page"><Link className="back-link" to="/admin"><i className="bi bi-arrow-left" /> Back to dashboard</Link>
    <div className="page-heading"><h1>{id ? 'Edit video' : 'Add video'}</h1><p>Add educational content using a public YouTube video link.</p></div>
    {error && <ErrorNotice message={error} onRetry={loading ? undefined : () => setRetry(i => i + 1)} />}
    {loading ? <Loading /> : <div className="panel"><form className="form-stack" onSubmit={submit}>
      <label className="form-label">Title<input className="form-control" value={form.title} required maxLength={140} onChange={e => change('title', e.target.value)} /></label>
      <label className="form-label">Description<textarea className="form-control" rows={4} value={form.description} required maxLength={2000} onChange={e => change('description', e.target.value)} /></label>
      <div className="row g-3"><label className="form-label col-sm-7">Subject<select className="form-select" value={form.category_id} required onChange={e => change('category_id', e.target.value)}><option value="">Choose a subject</option>{categories.map(cat => <option key={cat.id} value={cat.id}>{cat.name}</option>)}</select></label><label className="form-label col-sm-5">Level<select className="form-select" value={form.level} onChange={e => change('level', e.target.value as VideoInput['level'])}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label></div>
      {!categories.length && <p className="text-danger small">Create a subject first in the <Link to="/admin?tab=categories">admin dashboard</Link>.</p>}
      <label className="form-label">YouTube URL<input className="form-control" type="url" placeholder="https://www.youtube.com/watch?v=..." value={form.youtube_url} required maxLength={500} onChange={e => change('youtube_url', e.target.value)} /><small className="text-secondary">Standard watch, share, Shorts and embed links are accepted.</small></label>
      <label className="form-label">Creator (optional)<input className="form-control" value={form.creator} maxLength={100} onChange={e => change('creator', e.target.value)} placeholder="Channel or instructor name" /></label>
      <div className="d-flex gap-2"><button className="btn btn-primary" type="submit" disabled={busy || !categories.length}>{busy ? 'Saving…' : id ? 'Save changes' : 'Add video'}</button><Link to="/admin" className="btn btn-outline-secondary">Cancel</Link></div>
    </form></div>}
  </main>
}
