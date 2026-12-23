import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../services/auth-context'
import { errorMessage } from '../services/api'
import { ErrorNotice } from './States'

export default function Layout() {
  const { user, loading, logout, error } = useAuth()
  const [open, setOpen] = useState(false)
  const [signoutError, setSignoutError] = useState('')
  const location = useLocation()
  const closeMenu = () => setOpen(false)

  async function signOut() {
    setSignoutError('')
    try { await logout(); closeMenu() }
    catch (err) { setSignoutError(errorMessage(err, 'Could not sign out.')) }
  }

  return <>
    <header className="site-header">
      <nav className="container nav-shell" aria-label="Main navigation">
        <Link to="/" className="brand" onClick={closeMenu}><img src="/favicon.svg" alt="" width="36" height="36" /><span>Video<span className="brand-accent">Nest</span></span></Link>
        <button className="menu-toggle btn btn-outline-secondary d-lg-none" type="button" aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen(!open)}><i className={'bi bi-' + (open ? 'x-lg' : 'list')} /></button>
        <div className={'nav-content' + (open ? ' nav-open' : '')}>
          <div className="primary-nav">
            <NavLink to="/" end onClick={closeMenu}>Home</NavLink>
            <NavLink to="/explore" onClick={closeMenu}>Explore</NavLink>
            <NavLink to="/my-library" onClick={closeMenu}>My Library</NavLink>
            {user?.role === 'admin' && <NavLink to="/admin" onClick={closeMenu}>Admin</NavLink>}
          </div>
          <div className="nav-actions">
            {loading ? <span className="small text-secondary">Loading…</span> : user ? <>
              <span className="user-chip"><span className="avatar">{user.name.charAt(0).toUpperCase()}</span><span>{user.name.split(' ')[0]}</span></span>
              <button className="btn btn-outline-primary btn-sm" type="button" onClick={signOut}>Sign out</button>
            </> : <><Link to="/login" className="nav-login" onClick={closeMenu}>Sign in</Link><Link to="/register" className="btn btn-primary" onClick={closeMenu}>Get started</Link></>}
          </div>
        </div>
      </nav>
    </header>
    {(error || signoutError) && <div className="container mt-3"><ErrorNotice message={signoutError || error} /></div>}
    <div className="app-content" key={location.pathname}><Outlet /></div>
    <footer className="site-footer">
      <div className="container d-flex flex-wrap align-items-center justify-content-between gap-3">
        <Link to="/" className="brand footer-brand"><img src="/favicon.svg" alt="" width="28" height="28" />Video<span className="brand-accent">Nest</span></Link>
        <span>Curated lessons. Learn at your own pace.</span>
        <div className="footer-links"><Link to="/explore">Explore</Link><Link to="/my-library">My Library</Link></div>
      </div>
    </footer>
  </>
}
