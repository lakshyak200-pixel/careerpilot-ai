import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Compass,
  FileSearch,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  MessageSquare,
  Rocket,
  Search,
  Sparkles,
  X,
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
    { name: 'Overview', path: '/', icon: Sparkles },
    {
      name: 'Careers',
      path: user ? '/dashboard/explore-careers' : '/explore-careers',
      icon: Compass,
    },
    { name: 'Resume Audit', path: '/dashboard/resume-analysis', icon: FileSearch },
    { name: 'Mock Interview', path: '/dashboard/mock-interview', icon: MessageSquare },
    { name: 'Roadmap', path: '/dashboard/roadmap', icon: Map },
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
      navigate(`${destination}?search=${encodeURIComponent(searchQuery.trim())}`)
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
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 border-b ${
        scrolled
          ? 'bg-[rgba(16,19,24,0.92)] backdrop-blur-xl border-[var(--border-strong)] shadow-[0_8px_28px_rgba(0,0,0,0.45)]'
          : 'bg-[rgba(16,19,24,0.72)] backdrop-blur-md border-[var(--border-subtle)]'
      }`}
    >
      <nav aria-label="Primary Navigation" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-[72px]">
          {/* Brand */}
          <Link to="/" className="flex items-center gap-3 group shrink-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--ui-surface-raised)] border border-[var(--border-strong)] flex items-center justify-center group-hover:border-[var(--accent-primary)] transition-colors">
              <Rocket className="w-4 h-4 text-[var(--accent-primary)]" />
            </div>
            <div className="flex flex-col">
              <span className="font-heading text-base sm:text-lg font-bold text-[var(--text-primary)] tracking-tight leading-none">
                CareerPilot{' '}
                <span className="bg-gradient-to-r from-[#65c9e8] to-[#a78bfa] bg-clip-text text-transparent">
                  AI
                </span>
              </span>
              <span className="text-xs text-[var(--text-muted)] mt-0.5 hidden sm:block font-normal">
                Earth Horizon Career Studio
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <div className="hidden lg:flex items-center gap-1">
            {navLinks.map((link) => {
              const active = isActiveLink(link.path)
              return (
                <Link
                  key={link.name}
                  to={link.path}
                  className={`relative px-3.5 py-2.5 rounded-lg text-[15px] font-medium transition-colors ${
                    active
                      ? 'text-[var(--text-primary)] bg-[var(--ui-surface-raised)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[rgba(255,255,255,0.04)]'
                  }`}
                >
                  <span>{link.name}</span>
                  {active && (
                    <span className="absolute bottom-1.5 left-3.5 right-3.5 h-[2px] rounded-full bg-gradient-to-r from-[#65c9e8] to-[#a78bfa]" />
                  )}
                </Link>
              )
            })}
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            {showSearch ? (
              <form onSubmit={handleSearchSubmit} className="flex items-center gap-1.5">
                <div className="relative">
                  <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search roles or skills..."
                    autoFocus
                    className="earth-input w-44 sm:w-60 rounded-lg pl-9 pr-3 py-2 !text-sm !min-h-[40px]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowSearch(false)}
                  aria-label="Close search"
                  className="p-2.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--ui-surface-raised)] transition-colors cursor-pointer"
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
                className="p-2.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--ui-surface-raised)] rounded-lg border border-transparent hover:border-[var(--border-subtle)] transition-all cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>
            )}

            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  to="/dashboard"
                  className="flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 min-h-[40px] bg-[var(--ui-surface)] hover:bg-[var(--ui-surface-raised)] border border-[var(--border-strong)] rounded-lg transition-all"
                >
                  <div className="w-7 h-7 rounded-md bg-gradient-to-br from-[#3ba8cc] to-[#8b74e8] text-[#f8f7f4] text-xs font-bold flex items-center justify-center">
                    {initials}
                  </div>
                  <span className="text-sm font-medium text-[var(--text-primary)] hidden md:inline max-w-[110px] truncate">
                    {userDisplayName.split(' ')[0]}
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={handleSignOut}
                  aria-label="Sign out"
                  title="Sign Out"
                  className="hidden sm:flex p-2.5 text-[var(--text-secondary)] hover:text-[var(--danger)] hover:bg-[var(--ui-surface-raised)] rounded-lg transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2.5">
                <Link
                  to="/login"
                  className="px-3.5 py-2 text-[15px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                >
                  Sign In
                </Link>
                <Link to="/register" className="cosmic-btn-primary px-5 py-2 text-[15px]">
                  Get Started
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setIsOpen((prev) => !prev)}
              aria-label={isOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={isOpen}
              className="lg:hidden p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--ui-surface-raised)] rounded-lg border border-[var(--border-subtle)] transition-colors cursor-pointer"
            >
              {isOpen ? <X className="w-5 h-5 text-[var(--accent-primary)]" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {isOpen && (
          <div className="lg:hidden border-t border-[var(--border-subtle)] py-4 space-y-1.5 animate-fade-in">
            {navLinks.map((link) => {
              const Icon = link.icon
              const active = isActiveLink(link.path)
              return (
                <Link
                  key={link.name}
                  to={link.path}
                  onClick={() => setIsOpen(false)}
                  className={`flex items-center gap-3 px-3.5 py-3 min-h-[44px] rounded-lg text-[15px] font-medium transition-colors ${
                    active
                      ? 'bg-[var(--ui-surface-raised)] text-[var(--text-primary)] border border-[var(--border-strong)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--ui-surface)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-[var(--accent-primary)]' : ''}`} />
                  <span>{link.name}</span>
                </Link>
              )
            })}

            <div className="pt-3 mt-2 border-t border-[var(--border-subtle)]">
              {user ? (
                <div className="flex items-center justify-between gap-2.5">
                  <Link
                    to="/dashboard"
                    onClick={() => setIsOpen(false)}
                    className="flex-1 cosmic-btn-primary py-2.5 px-3.5 text-[15px]"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>Open Dashboard</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="py-2.5 px-3.5 min-h-[44px] rounded-lg bg-[var(--ui-surface)] border border-[var(--border-strong)] text-sm font-medium text-[var(--danger)] cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="flex gap-2.5">
                  <Link
                    to="/login"
                    onClick={() => setIsOpen(false)}
                    className="flex-1 cosmic-btn-secondary py-2.5 text-[15px]"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setIsOpen(false)}
                    className="flex-1 cosmic-btn-primary py-2.5 text-[15px]"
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
