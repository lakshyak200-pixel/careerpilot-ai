import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Compass,
  FileSearch,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  MessageSquare,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import BrandLogo from '../common/BrandLogo'

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false)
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
    <header className="sticky top-0 z-50 bg-white border-b border-[#E8E8E3]">
      <nav aria-label="Primary Navigation" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand Logo */}
          <Link to="/" className="shrink-0 flex items-center">
            <BrandLogo />
          </Link>

          {/* Desktop Navigation Links */}
          <div className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => {
              const active = isActiveLink(link.path)
              return (
                <Link
                  key={link.name}
                  to={link.path}
                  className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#FFF9E8] text-[#172033] font-semibold border border-[#F3E2AE]'
                      : 'text-[#687386] hover:text-[#172033] hover:bg-[#FAFAF7]'
                  }`}
                >
                  {link.name}
                </Link>
              )
            })}
          </div>

          {/* Right Actions */}
          <div className="hidden md:flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowSearch((prev) => !prev)}
              aria-label="Search careers"
              className="p-2 rounded-lg text-[#687386] hover:text-[#172033] hover:bg-[#FAFAF7] border border-transparent hover:border-[#E8E8E3] transition-colors"
            >
              <Search className="w-4 h-4" />
            </button>

            {user ? (
              <div className="flex items-center gap-2.5">
                <Link
                  to="/dashboard"
                  className="cp-btn-primary !py-2 !px-3.5 text-sm"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span>Dashboard</span>
                </Link>
                <Link
                  to="/dashboard/profile"
                  title={userDisplayName}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFF9E8] border border-[#F5C542] text-xs font-bold text-[#172033] hover:bg-[#FFF0B8] transition-colors"
                >
                  {initials}
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  aria-label="Sign out"
                  title="Sign out"
                  className="p-2 rounded-lg text-[#687386] hover:text-[#C83A3A] hover:bg-[#FCECEC] transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded-lg text-sm font-medium text-[#172033] hover:bg-[#FAFAF7] transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="cp-btn-primary !py-2 !px-4 text-sm"
                >
                  Get Started
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <div className="flex md:hidden items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSearch((prev) => !prev)}
              aria-label="Search careers"
              className="p-2 rounded-lg text-[#687386] hover:text-[#172033] hover:bg-[#FAFAF7]"
            >
              <Search className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setIsOpen((prev) => !prev)}
              aria-label={isOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={isOpen}
              className="p-2 rounded-lg text-[#172033] hover:bg-[#FAFAF7] border border-[#E8E8E3]"
            >
              {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Inline Search Bar */}
        {showSearch && (
          <div className="py-3 border-t border-[#E8E8E3]">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#687386] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search target roles, skills, or career tracks..."
                  className="cp-input !pl-9 !py-2 text-sm"
                  autoFocus
                />
              </div>
              <button type="submit" className="cp-btn-primary !py-2 !px-4 text-sm">
                Search
              </button>
            </form>
          </div>
        )}

        {/* Mobile Drawer */}
        {isOpen && (
          <div className="md:hidden py-4 border-t border-[#E8E8E3] space-y-2">
            {navLinks.map((link) => {
              const Icon = link.icon
              const active = isActiveLink(link.path)
              return (
                <Link
                  key={link.name}
                  to={link.path}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                    active
                      ? 'bg-[#FFF9E8] text-[#172033] font-semibold border border-[#F3E2AE]'
                      : 'text-[#687386] hover:bg-[#FAFAF7] hover:text-[#172033]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{link.name}</span>
                </Link>
              )
            })}

            <div className="pt-3 border-t border-[#E8E8E3] flex flex-col gap-2">
              {user ? (
                <>
                  <Link
                    to="/dashboard"
                    className="cp-btn-primary w-full justify-center text-sm"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>Open Dashboard</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="cp-btn-secondary w-full justify-center text-sm text-[#C83A3A]"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="cp-btn-secondary w-full justify-center text-sm"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    className="cp-btn-primary w-full justify-center text-sm"
                  >
                    Create Free Account
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </nav>
    </header>
  )
}
