import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../services/auth-context'
import { errorMessage } from '../services/api'
import { ErrorNotice } from '../components/States'

function AuthVisual() {
  return <aside className="auth-visual"><div className="auth-visual-inner"><img src="/favicon.svg" width="48" height="48" alt="" /><h2>Small steps.<br />Real progress.</h2><p>Build the skills you care about with a library made for curious learners.</p><div className="auth-benefit"><i className="bi bi-check2-circle" /> Curated programming lessons</div><div className="auth-benefit"><i className="bi bi-check2-circle" /> A personal video library</div><div className="auth-benefit"><i className="bi bi-check2-circle" /> Learn anytime, at your own pace</div></div></aside>
}

export function Login() {
  const { login } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      const user = await login(username, password)
      const next = params.get('next') || ''
      const valid = next.startsWith('/') && !next.startsWith('//') && !next.includes('\\') && !next.startsWith('/login') && !next.startsWith('/register')
      navigate(user.role === 'admin' ? (valid && next.startsWith('/admin') ? next : '/admin') : (valid ? next : '/explore'), { replace: true })
    } catch (err) { setError(errorMessage(err, 'Could not sign in.')) }
    finally { setBusy(false) }
  }

  return <main className="container auth-page"><div className="auth-shell"><AuthVisual /><section className="auth-form-wrap">
    <div className="auth-heading"><h1>Welcome back</h1><p>Sign in to continue learning.</p></div>
    {params.get('registered') === '1' && <div className="alert alert-success">Account created. Sign in to get started.</div>}
    {error && <ErrorNotice message={error} />}
    <form className="form-stack" onSubmit={submit}>
      <label className="form-label">Username or email<input className="form-control" value={username} onChange={event => setUsername(event.target.value)} autoComplete="username" required placeholder="Enter username or email" maxLength={254} /></label>
      <label className="form-label">Password<input className="form-control" type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" required placeholder="Enter password" maxLength={128} /></label>
      <button className="btn btn-primary btn-lg w-100" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
    <p className="auth-switch">New to VideoNest? <Link to="/register">Create an account</Link></p>
  </section></div></main>
}

export function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault(); setError('')
    if (password !== confirm) { setError('Passwords do not match.'); return }
    setBusy(true)
    try { await register({ name: name.trim(), username: username.trim(), email: email.trim(), password }); navigate('/login?registered=1') }
    catch (err) { setError(errorMessage(err, 'Could not create account.')) }
    finally { setBusy(false) }
  }

  return <main className="container auth-page"><div className="auth-shell"><AuthVisual /><section className="auth-form-wrap">
    <div className="auth-heading"><h1>Create your account</h1><p>Start building your personal course library.</p></div>
    {error && <ErrorNotice message={error} />}
    <form className="form-stack" onSubmit={submit}>
      <label className="form-label">Full name<input className="form-control" value={name} onChange={e => setName(e.target.value)} required maxLength={80} autoComplete="name" placeholder="Your name" /></label>
      <label className="form-label">Username<input className="form-control" value={username} onChange={e => setUsername(e.target.value)} required minLength={3} maxLength={30} pattern="[A-Za-z0-9_]+" autoComplete="username" placeholder="e.g. learner2026" /><small className="text-secondary">Letters, numbers and underscores only.</small></label>
      <label className="form-label">Email<input className="form-control" type="email" value={email} onChange={e => setEmail(e.target.value)} required maxLength={254} autoComplete="email" placeholder="you@example.com" /></label>
      <label className="form-label">Password<input className="form-control" type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={10} maxLength={128} autoComplete="new-password" placeholder="At least 10 characters" /></label>
      <label className="form-label">Confirm password<input className="form-control" type="password" value={confirm} onChange={e => setConfirm(e.target.value)} required minLength={10} maxLength={128} autoComplete="new-password" placeholder="Repeat password" /></label>
      <button className="btn btn-primary btn-lg w-100" type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
    </form>
    <p className="auth-switch">Already registered? <Link to="/login">Sign in</Link></p>
  </section></div></main>
}
