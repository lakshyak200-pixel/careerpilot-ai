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

  // All hooks must remain above the authenticated public-route redirect.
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
          : 'mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8'
      }
    >
      <SectionHeader
        badge="Backend Role Catalog"
        title="Explore Target Career Roles"
        subtitle="Inspect structured role definitions, required vs. preferred skills, and scoring weights loaded directly from GET /api/job-roles."
        icon={Compass}
        action={
          <button
            type="button"
            onClick={fetchRoles}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-border-strong bg-surface hover:bg-surface-elevated px-3.5 py-2 text-xs font-semibold text-ink-primary disabled:opacity-60 transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Catalog</span>
          </button>
        }
      />

      {/* Search & Controls Panel */}
      <div className="saas-card p-4 sm:p-5 space-y-4">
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
            <Filter className="h-4 w-4 text-ink-muted shrink-0" />
            <select
              value={selectedDifficulty}
              onChange={(e) => setSelectedDifficulty(e.target.value)}
              aria-label="Filter by experience level"
              className="w-full rounded-xl border border-border bg-surface-inset px-3 py-2.5 text-sm text-ink-primary focus:outline-none focus:ring-2 focus:ring-brand-500/40"
            >
              {difficulties.map((level) => (
                <option key={level} value={level}>
                  {level === 'All' ? 'All Experience Levels' : level}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3 flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-ink-muted shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort roles"
              className="w-full rounded-xl border border-border bg-surface-inset px-3 py-2.5 text-sm text-ink-primary focus:outline-none focus:ring-2 focus:ring-brand-500/40"
            >
              <option value="title">Sort: Title (A–Z)</option>
              <option value="skills-desc">Sort: Most Skills First</option>
              <option value="category">Sort: Category</option>
            </select>
          </div>
        </div>

        {/* Dynamic Category Chips */}
        {categories.length > 1 && (
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-border/70">
            {categories.map((category) => {
              const isSelected = selectedCategory === category
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    isSelected
                      ? 'bg-brand-500 text-white shadow-sm'
                      : 'border border-border bg-surface-elevated/60 text-ink-secondary hover:text-ink-primary hover:border-border-strong'
                  }`}
                >
                  {category}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* States: Loading / Error / Empty / Grid */}
      {loading ? (
        <LoadingSkeleton count={6} className="h-48" />
      ) : error ? (
        <div className="saas-card border-rose-500/30 bg-rose-500/5 p-8 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
            <AlertCircle className="h-6 w-6" />
          </div>
          <div className="max-w-lg mx-auto space-y-1.5">
            <h3 className="text-base font-semibold text-ink-primary">
              Could not load job roles catalog
            </h3>
            <p className="text-sm text-ink-secondary">{error}</p>
          </div>
          <button
            type="button"
            onClick={fetchRoles}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-500 hover:bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Retry Request</span>
          </button>
        </div>
      ) : filteredRoles.length === 0 ? (
        <EmptyState
          icon={Compass}
          title={
            roles.length === 0
              ? 'No career roles available'
              : 'No roles match your current filters'
          }
          description={
            roles.length === 0
              ? 'The backend returned an empty role catalog.'
              : 'Try clearing your search term or switching category and experience filters.'
          }
          action={
            roles.length > 0 ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-500 hover:bg-brand-600 px-4 py-2 text-xs font-semibold text-white transition-colors"
              >
                Reset Filters
              </button>
            ) : null
          }
        />
      ) : (
        <>
          <div className="flex items-center justify-between text-xs text-ink-muted px-1">
            <span>
              Showing <strong className="text-ink-primary">{filteredRoles.length}</strong> of{' '}
              <strong className="text-ink-primary">{roles.length}</strong> backend role definitions
            </span>
            {(searchQuery || selectedCategory !== 'All Roles' || selectedDifficulty !== 'All') && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="font-semibold text-brand-400 hover:text-brand-300 transition-colors"
              >
                Clear filters
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="role-modal-title"
          onClick={() => setActiveRole(null)}
        >
          <div
            className="saas-card w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-surface border border-border-strong shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-border bg-surface/95 backdrop-blur px-6 py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="saas-badge-brand">{activeRole.category || 'Role'}</span>
                  <span className="rounded-md border border-border bg-surface-elevated px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                    {formatExperienceLevel(activeRole.experience_level)}
                  </span>
                </div>
                <h2 id="role-modal-title" className="text-xl font-bold text-ink-primary">
                  {activeRole.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setActiveRole(null)}
                aria-label="Close role details"
                className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-elevated hover:text-ink-primary transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {activeRole.description && (
                <p className="text-sm text-ink-secondary leading-relaxed">
                  {activeRole.description}
                </p>
              )}

              {/* Scoring Weights */}
              {activeRole.scoring_weights && (
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-surface-inset p-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      Required Skills Weight
                    </p>
                    <p className="mt-1 text-lg font-bold text-brand-400">
                      {Math.round((activeRole.scoring_weights.required_percentage || 0) * 100)}%
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      Preferred Skills Weight
                    </p>
                    <p className="mt-1 text-lg font-bold text-ink-primary">
                      {Math.round((activeRole.scoring_weights.preferred_percentage || 0) * 100)}%
                    </p>
                  </div>
                </div>
              )}

              {/* Required Skills */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  <CheckCircle2 className="h-4 w-4 text-brand-400" />
                  <span>
                    Required Skills ({normalizeSkillNames(activeRole.required_skills).length})
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {normalizeSkillNames(activeRole.required_skills).map((skill) => (
                    <span
                      key={skill}
                      className="rounded-lg border border-brand-500/30 bg-brand-500/10 px-2.5 py-1 text-xs font-medium text-brand-300"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              {/* Preferred Skills */}
              {normalizeSkillNames(activeRole.preferred_skills).length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    <Sparkles className="h-4 w-4 text-emerald-400" />
                    <span>
                      Preferred Skills ({normalizeSkillNames(activeRole.preferred_skills).length})
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {normalizeSkillNames(activeRole.preferred_skills).map((skill) => (
                      <span
                        key={skill}
                        className="rounded-lg border border-border bg-surface-elevated px-2.5 py-1 text-xs font-medium text-ink-secondary"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-4 border-t border-border">
                <Link
                  to={user ? '/dashboard/skill-gap' : '/login'}
                  onClick={() => setActiveRole(null)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface-elevated hover:bg-surface px-4 py-2.5 text-xs font-semibold text-ink-primary transition-colors"
                >
                  <Target className="h-4 w-4 text-brand-400" />
                  <span>Check Skill Gap</span>
                </Link>
                <Link
                  to={
                    user
                      ? `/dashboard/resume-analysis?role=${encodeURIComponent(activeRole.slug)}`
                      : '/login'
                  }
                  onClick={() => setActiveRole(null)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-500 hover:bg-brand-600 px-5 py-2.5 text-xs font-semibold text-white transition-colors"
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
    <div className="min-h-screen flex flex-col bg-canvas text-ink-primary">
      <Navbar />
      <main className="flex-1">{pageBody}</main>
      <Footer />
    </div>
  )
}
