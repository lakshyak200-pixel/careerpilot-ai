import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Filter,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Target,
  X,
} from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import CosmicBackground from '../components/cosmic/CosmicBackground'
import SearchBar from '../components/common/SearchBar'
import CareerCard from '../components/common/CareerCard'
import SectionHeader from '../components/common/SectionHeader'
import { EmptyState, LoadingSkeleton } from '../components/common/LoadingSkeleton'
import { useAuth } from '../context/AuthContext'
import { apiClient } from '../utils/apiClient'

function formatExperienceLevel(level) {
  if (!level) return 'All Levels'
  return level
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function normalizeSkillNames(skills) {
  if (!Array.isArray(skills)) return []
  return skills
    .map((item) => (typeof item === 'string' ? item : item?.name || item?.canonical || ''))
    .filter(Boolean)
}

export default function ExploreCareersPage() {
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user } = useAuth()

  const isInsideDashboard = location.pathname.startsWith('/dashboard')

  // All hooks must remain above the authenticated redirect.
  const [roles, setRoles] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All Roles')
  const [selectedDifficulty, setSelectedDifficulty] = useState('All')
  const [sortBy, setSortBy] = useState('title')
  const [activeRole, setActiveRole] = useState(null)

  const searchQuery = searchParams.get('q') || ''

  const fetchRoles = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await apiClient.get('/job-roles')
      if (!Array.isArray(data)) {
        throw new Error('Unexpected response format from /api/job-roles.')
      }
      setRoles(data)
    } catch (err) {
      setRoles([])
      setError(
        err?.message ||
          'Unable to load target job roles from the backend API. Ensure the FastAPI server is running.'
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let ignore = false

    async function loadInitialRoles() {
      try {
        const data = await apiClient.get('/job-roles')
        if (!Array.isArray(data)) {
          throw new Error('Unexpected response format from /api/job-roles.')
        }
        if (!ignore) {
          setRoles(data)
          setError('')
        }
      } catch (err) {
        if (!ignore) {
          setRoles([])
          setError(
            err?.message ||
              'Unable to load target job roles from the backend API. Ensure the FastAPI server is running.'
          )
        }
      } finally {
        if (!ignore) {
          setLoading(false)
        }
      }
    }

    loadInitialRoles()
    return () => {
      ignore = true
    }
  }, [])

  useEffect(() => {
    if (!activeRole) return undefined
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setActiveRole(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activeRole])

  const categories = useMemo(() => {
    const unique = Array.from(new Set(roles.map((role) => role.category).filter(Boolean)))
    return ['All Roles', ...unique]
  }, [roles])

  const difficulties = useMemo(() => {
    const unique = Array.from(
      new Set(roles.map((role) => formatExperienceLevel(role.experience_level)).filter(Boolean))
    )
    return ['All', ...unique]
  }, [roles])

  const filteredRoles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()

    const list = roles.filter((role) => {
      const roleLevel = formatExperienceLevel(role.experience_level)
      const matchesCategory =
        selectedCategory === 'All Roles' || role.category === selectedCategory
      const matchesDifficulty =
        selectedDifficulty === 'All' || roleLevel === selectedDifficulty

      if (!q) return matchesCategory && matchesDifficulty

      const allSkills = [
        ...normalizeSkillNames(role.required_skills),
        ...normalizeSkillNames(role.preferred_skills),
      ]
      const matchesQuery =
        role.title?.toLowerCase().includes(q) ||
        role.category?.toLowerCase().includes(q) ||
        role.description?.toLowerCase().includes(q) ||
        allSkills.some((skill) => skill.toLowerCase().includes(q))

      return matchesCategory && matchesDifficulty && matchesQuery
    })

    return [...list].sort((a, b) => {
      if (sortBy === 'skills-desc') {
        const countA = (a.required_skills?.length || 0) + (a.preferred_skills?.length || 0)
        const countB = (b.required_skills?.length || 0) + (b.preferred_skills?.length || 0)
        return countB - countA
      }
      if (sortBy === 'category') {
        return (a.category || '').localeCompare(b.category || '')
      }
      return (a.title || '').localeCompare(b.title || '')
    })
  }, [roles, searchQuery, selectedCategory, selectedDifficulty, sortBy])

  if (user && !isInsideDashboard) {
    return <Navigate to={`/dashboard/explore-careers${location.search}`} replace />
  }

  const handleSearchChange = (value) => {
    if (value.trim()) {
      setSearchParams({ q: value })
    } else {
      setSearchParams({})
    }
  }

  const handleResetFilters = () => {
    setSelectedCategory('All Roles')
    setSelectedDifficulty('All')
    setSortBy('title')
    setSearchParams({})
  }

  const pageBody = (
    <div
      className={
        isInsideDashboard
          ? 'space-y-6'
          : 'mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-28 pb-16 space-y-8'
      }
    >
      <SectionHeader
        badge="Backend Role Catalog"
        title="Explore Target Career Roles"
        subtitle="Browse curated role benchmarks, required and preferred skills, and scoring weights fetched from GET /api/job-roles."
        icon={Compass}
        action={
          <button
            type="button"
            onClick={fetchRoles}
            disabled={loading}
            className="cosmic-btn-secondary px-4 py-2 text-sm disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        }
      />

      {/* Filter Bar */}
      <div className="cosmic-surface p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-center">
          <div className="lg:col-span-6">
            <SearchBar
              value={searchQuery}
              onChange={handleSearchChange}
              onClear={() => handleSearchChange('')}
              placeholder="Search role title, category, or skill (e.g. FastAPI, React, SQL)..."
            />
          </div>

          <div className="lg:col-span-3 flex items-center gap-2">
            <Filter className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
            <select
              value={selectedDifficulty}
              onChange={(e) => setSelectedDifficulty(e.target.value)}
              aria-label="Filter by experience level"
              className="earth-input text-[15px]"
            >
              {difficulties.map((level) => (
                <option key={level} value={level}>
                  {level === 'All' ? 'All Experience Levels' : level}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3 flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort roles"
              className="earth-input text-[15px]"
            >
              <option value="title">Sort: Title (A–Z)</option>
              <option value="skills-desc">Sort: Most Skills First</option>
              <option value="category">Sort: Category</option>
            </select>
          </div>
        </div>

        {categories.length > 1 && (
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--border-subtle)]">
            {categories.map((category) => {
              const isSelected = selectedCategory === category
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`rounded-lg px-3.5 py-2 min-h-[38px] text-sm font-medium transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--ui-surface-raised)] text-[var(--accent-primary)] border border-[var(--border-strong)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--ui-surface-raised)] border border-transparent'
                  }`}
                >
                  {category}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {loading ? (
        <LoadingSkeleton count={6} className="h-52" />
      ) : error ? (
        <div className="cosmic-surface border-[#F5C6C6] bg-rose-500/8 p-8 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FCECEC] text-[#C83A3A]">
            <AlertCircle className="h-6 w-6" />
          </div>
          <div className="max-w-lg mx-auto space-y-1.5">
            <h3 className="type-card-title text-ink-primary">Could not load job roles catalog</h3>
            <p className="type-supporting text-[var(--cp-text-secondary)]">{error}</p>
          </div>
          <button
            type="button"
            onClick={fetchRoles}
            className="cosmic-btn-primary px-5 py-2.5 text-sm cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Retry Request</span>
          </button>
        </div>
      ) : filteredRoles.length === 0 ? (
        <EmptyState
          icon={Compass}
          title={
            roles.length === 0 ? 'No career roles available' : 'No roles match your filters'
          }
          description={
            roles.length === 0
              ? 'The backend returned an empty role catalog.'
              : 'Clear your search query or change the selected category or experience filters.'
          }
          action={
            roles.length > 0 ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="cosmic-btn-primary px-5 py-2.5 text-sm cursor-pointer"
              >
                Reset Filters
              </button>
            ) : null
          }
        />
      ) : (
        <>
          <div className="flex items-center justify-between text-sm text-ink-muted px-1">
            <span>
              Showing <strong className="text-ink-primary">{filteredRoles.length}</strong> of{' '}
              <strong className="text-ink-primary">{roles.length}</strong> roles
            </span>
            {(searchQuery || selectedCategory !== 'All Roles' || selectedDifficulty !== 'All') && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="font-medium text-[#C98A09] hover:text-[#172033] hover:underline cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredRoles.map((role) => (
              <CareerCard
                key={role.slug}
                slug={role.slug}
                title={role.title}
                category={role.category}
                skillsCount={
                  (role.required_skills?.length || 0) + (role.preferred_skills?.length || 0)
                }
                difficulty={formatExperienceLevel(role.experience_level)}
                onSelect={() => setActiveRole(role)}
              />
            ))}
          </div>
        </>
      )}

      {/* Role Detail Modal */}
      {activeRole && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#172033]/35 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="role-modal-title"
          onClick={() => setActiveRole(null)}
        >
          <div
            className="bg-white border border-[#E8E8E3] rounded-2xl shadow-xl w-full max-w-2xl max-h-[88vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--ui-surface)]/95 backdrop-blur px-6 py-5">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="cosmic-badge-cyan">{activeRole.category || 'Role'}</span>
                  <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--ui-bg)] px-2.5 py-0.5 text-xs text-ink-secondary">
                    {formatExperienceLevel(activeRole.experience_level)}
                  </span>
                </div>
                <h2 id="role-modal-title" className="font-heading text-xl sm:text-2xl font-semibold text-[var(--cp-text-primary)]">
                  {activeRole.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setActiveRole(null)}
                aria-label="Close role details"
                className="rounded-lg p-1.5 text-ink-muted hover:bg-[var(--ui-surface-raised)] hover:text-ink-primary transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {activeRole.description && (
                <p className="type-supporting text-[var(--cp-text-secondary)] leading-relaxed">
                  {activeRole.description}
                </p>
              )}

              {activeRole.scoring_weights && (
                <div className="grid grid-cols-2 gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--ui-bg)]/90 p-4">
                  <div>
                    <p className="text-[15px] font-medium text-ink-muted">Required Skills Weight</p>
                    <p className="mt-1 text-xl font-bold text-[var(--accent-primary)]">
                      {Math.round((activeRole.scoring_weights.required_percentage || 0) * 100)}%
                    </p>
                  </div>
                  <div>
                    <p className="text-[15px] font-medium text-ink-muted">Preferred Skills Weight</p>
                    <p className="mt-1 text-xl font-bold text-[#8174FF]">
                      {Math.round((activeRole.scoring_weights.preferred_percentage || 0) * 100)}%
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-medium text-ink-primary">
                  <CheckCircle2 className="h-4 w-4 text-[var(--accent-primary)]" />
                  <span>
                    Required Skills ({normalizeSkillNames(activeRole.required_skills).length})
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {normalizeSkillNames(activeRole.required_skills).map((skill) => (
                    <span
                      key={skill}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[rgba(101,201,232,0.12)] px-3 py-1 text-sm text-[var(--text-primary)]"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              {normalizeSkillNames(activeRole.preferred_skills).length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-sm font-medium text-ink-primary">
                    <Sparkles className="h-4 w-4 text-[#8174FF]" />
                    <span>
                      Preferred Skills ({normalizeSkillNames(activeRole.preferred_skills).length})
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {normalizeSkillNames(activeRole.preferred_skills).map((skill) => (
                      <span
                        key={skill}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--ui-bg)] px-3 py-1 text-sm text-ink-secondary"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-4 border-t border-[var(--border-subtle)]">
                <Link
                  to={user ? '/dashboard/skill-gap' : '/login'}
                  onClick={() => setActiveRole(null)}
                  className="cosmic-btn-secondary px-4 py-2.5 text-sm"
                >
                  <Target className="h-4 w-4 text-[var(--accent-primary)]" />
                  <span>Check Skill Gap</span>
                </Link>
                <Link
                  to={
                    user
                      ? `/dashboard/resume-analysis?role=${encodeURIComponent(activeRole.slug)}`
                      : '/login'
                  }
                  onClick={() => setActiveRole(null)}
                  className="cosmic-btn-primary px-5 py-2.5 text-sm"
                >
                  <span>Analyze Resume for This Role</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )

  if (isInsideDashboard) {
    return pageBody
  }

  return (
    <div className="relative min-h-screen flex flex-col bg-canvas text-ink-primary">
      <CosmicBackground variant="workspace" />
      <Navbar />
      <main className="relative z-10 flex-1">{pageBody}</main>
      <Footer />
    </div>
  )
}
