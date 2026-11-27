import { useState, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Rocket,
  Compass,
  FileSearch,
  MessageSquare,
  Map,
  Search,
  Menu,
  X,
  LayoutDashboard,
  LogOut,
  Sparkles,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const location = useLocation()
  const navigate = useNavigate()
  const { user, profile, signOut } = useAuth()

  const routeKey = `${location.pathname}${location.search}`
  const [prevRouteKey, setPrevRouteKey] = useState(routeKey)

  if (routeKey !== prevRouteKey) {
    setPrevRouteKey(routeKey)
    if (isOpen) setIsOpen(false)
    if (showSearch) setShowSearch(false)
  }

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 12)
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const navLinks = [
    { name: 'Home', path: '/', icon: Sparkles },
    {
      name: 'Explore Careers',
      path: user ? '/dashboard/explore-careers' : '/explore-careers',
      icon: Compass,
    },
    { name: 'Resume Analyzer', path: '/dashboard/resume-analysis', icon: FileSearch },
    { name: 'Mock Interviews', path: '/dashboard/mock-interview', icon: MessageSquare },
    { name: 'Learning Roadmap', path: '/dashboard/roadmap', icon: Map },
  ]

  const userDisplayName = profile?.full_name || user?.user_metadata?.full_name || 'Student'
  const initials =
    userDisplayName
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'ST'

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      const destination = user ? '/dashboard/explore-careers' : '/explore-careers'
      navigate(`${destination}?q=${encodeURIComponent(searchQuery.trim())}`)
      setShowSearch(false)
    }
  }

  const handleSignOut = async () => {
    await signOut()
    navigate('/login')
  }

  const isActiveLink = (path) => {
    if (path === '/') return location.pathname === '/'
    if (path.includes('explore-careers')) {
      return location.pathname.includes('explore-careers')
    }
    return location.pathname.startsWith(path)
  }

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-200 border-b ${
        scrolled
          ? 'bg-canvas/90 backdrop-blur-xl border-white/10 shadow-xl shadow-black/30'
          : 'bg-canvas/75 backdrop-blur-md border-white/5'
      }`}
    >
      <nav aria-label="Primary Navigation" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand */}
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center shadow-lg shadow-brand-500/20 group-hover:scale-105 transition-transform">
              <Rocket className="w-4 h-4 text-slate-950 stroke-[2.5]" />
            </div>
            <div className="flex flex-col">
              <span className="text-base font-bold text-ink-primary tracking-tight leading-none">
                CareerPilot<span className="text-brand-400">.ai</span>
              </span>
              <span className="text-[10px] font-mono uppercase tracking-widest text-ink-muted mt-0.5 hidden sm:block">
                Career Intelligence
              </span>
            </div>
          </Link>

          {/* Desktop Links */}
          <div className="hidden lg:flex items-center gap-1 rounded-xl bg-surface/80 border border-white/10 p-1">
            {navLinks.map((link) => {
              const Icon = link.icon
              const active = isActiveLink(link.path)
              return (
                <Link
                  key={link.name}
                  to={link.path}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                    active
                      ? 'bg-brand-500 text-slate-950 shadow-sm shadow-brand-500/30'
                      : 'text-ink-secondary hover:text-ink-primary hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{link.name}</span>
                </Link>
              )
            })}
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {showSearch ? (
              <form onSubmit={handleSearchSubmit} className="flex items-center gap-1">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search roles or skills..."
                    autoFocus
                    className="w-44 sm:w-60 bg-surface-elevated border border-brand-500/60 text-xs text-ink-primary placeholder-ink-muted rounded-xl pl-8 pr-3 py-2 outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowSearch(false)}
                  aria-label="Close search"
                  className="p-2 text-ink-secondary hover:text-ink-primary rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setShowSearch(true)}
                aria-label="Search careers and skills"
                title="Search careers & skills"
                className="p-2 text-ink-secondary hover:text-ink-primary hover:bg-white/5 rounded-xl border border-transparent hover:border-white/10 transition-all cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>
            )}

            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  to="/dashboard"
                  className="flex items-center gap-2 pl-1.5 pr-3 py-1.5 bg-surface-elevated hover:bg-surface-muted border border-white/10 hover:border-brand-500/40 rounded-xl transition-all"
                >
                  <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-brand-400 to-brand-600 text-slate-950 text-[11px] font-bold flex items-center justify-center">
                    {initials}
                  </div>
                  <span className="text-xs font-semibold text-ink-primary hidden md:inline max-w-[110px] truncate">
                    {userDisplayName.split(' ')[0]}
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={handleSignOut}
                  aria-label="Sign out"
                  title="Sign Out"
                  className="hidden sm:flex p-2 text-ink-secondary hover:text-rose-400 hover:bg-white/5 rounded-xl border border-transparent hover:border-white/10 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-3.5 py-2 text-xs font-semibold text-ink-secondary hover:text-ink-primary hover:bg-white/5 rounded-xl transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 text-xs font-bold text-slate-950 bg-brand-500 hover:bg-brand-400 rounded-xl transition-all shadow-lg shadow-brand-500/20"
                >
                  Get Started
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setIsOpen((prev) => !prev)}
              aria-label={isOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={isOpen}
              className="lg:hidden p-2 text-ink-secondary hover:text-ink-primary hover:bg-white/5 rounded-xl border border-white/10 transition-colors cursor-pointer"
            >
              {isOpen ? <X className="w-5 h-5 text-brand-400" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {isOpen && (
          <div className="lg:hidden border-t border-white/10 py-4 space-y-2 animate-fade-in">
            {navLinks.map((link) => {
              const Icon = link.icon
              const active = isActiveLink(link.path)
              return (
                <Link
                  key={link.name}
                  to={link.path}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-brand-500 text-slate-950 font-bold'
                      : 'text-ink-secondary hover:bg-white/5 hover:text-ink-primary'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{link.name}</span>
                </Link>
              )
            })}

            <div className="pt-3 border-t border-white/10">
              {user ? (
                <div className="flex items-center justify-between gap-2">
                  <Link
                    to="/dashboard"
                    className="flex-1 py-2.5 px-3.5 rounded-xl bg-brand-500 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>Open Dashboard</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="py-2.5 px-3.5 rounded-xl bg-surface-elevated border border-white/10 text-xs font-semibold text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Link
                    to="/login"
                    className="flex-1 py-2.5 text-center text-xs font-semibold bg-surface-elevated border border-white/10 text-ink-primary rounded-xl"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    className="flex-1 py-2.5 text-center text-xs font-bold bg-brand-500 text-slate-950 rounded-xl"
                  >
                    Get Started
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </nav>
    </header>
  )
}
