import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  FileSearch,
  Layers,
  Map,
  Mic,
  ShieldCheck,
  Target,
  Upload,
} from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import CosmicBackground from '../components/cosmic/CosmicBackground'
import CosmicCore from '../components/cosmic/CosmicCore'
import CareerCard from '../components/common/CareerCard'
import { useAuth } from '../context/AuthContext'
import { apiClient } from '../utils/apiClient'

const PIPELINE_STAGES = [
  {
    id: 'resume',
    num: '01',
    title: 'Resume Analysis',
    subtitle: 'Structured PDF & DOCX extraction with weighted scoring',
    description:
      'Upload a PDF or DOCX resume to extract technical skills, academic credentials, projects, and internship history using PyMuPDF, python-docx, and spaCy NER V2.',
    endpoint: 'POST /api/resumes/analyze',
    highlights: [
      'Configurable weights between required and preferred skills',
      'Direct custom Job Description comparison alongside curated role catalogs',
      'Inspectable evidence quotes linking matches directly to resume lines',
    ],
    ctaLabel: 'Analyze a Resume',
    ctaTo: '/dashboard/resume-analysis',
    visual: {
      caption: 'Extraction & Weight Engine',
      metrics: [
        { label: 'Parsers', value: 'PyMuPDF & python-docx' },
        { label: 'NER Engine', value: 'spaCy Custom V2' },
        { label: 'Storage Policy', value: 'Private User-Scoped RLS' },
      ],
    },
  },
  {
    id: 'skill-gap',
    num: '02',
    title: 'Skill Gap Diagnostics',
    subtitle: 'Separate core blockers from nice-to-have skills',
    description:
      'Compare your parsed profile against backend role catalogs and Sentence Transformer similarity embeddings so you know which missing skills matter first.',
    endpoint: 'GET /api/job-roles + Semantic Match',
    highlights: [
      'Clear visual split between verified skills, contextual signals, and gaps',
      'Required vs. preferred distribution chart built with Recharts',
      'Actionable learning priorities derived strictly from detected gaps',
    ],
    ctaLabel: 'Inspect Skill Gaps',
    ctaTo: '/dashboard/skill-gap',
    visual: {
      caption: 'Tiered Competency Breakdown',
      metrics: [
        { label: 'Required Tier', value: 'Core blockers flagged first' },
        { label: 'Preferred Tier', value: 'Differentiators weighted separately' },
        { label: 'Semantic Bridge', value: 'Sentence Transformers matching' },
      ],
    },
  },
  {
    id: 'roadmap',
    num: '03',
    title: 'Learning Roadmap',
    subtitle: 'Phased weekly milestones tied to each career goal',
    description:
      'Organize missing skills into a 4-, 8-, or 12-week execution timeline with official documentation links, practice exercises, and progress sync per target profile.',
    endpoint: 'POST /api/roadmaps/generate',
    highlights: [
      'Track multiple career goals cleanly via Target Role Profiles',
      'Interactive status updates across Upcoming, In Progress, and Completed',
      'Re-score updated resumes against your roadmap to measure progress',
    ],
    ctaLabel: 'Open Roadmap',
    ctaTo: '/dashboard/roadmap',
    visual: {
      caption: 'Milestone Cadence',
      metrics: [
        { label: 'Horizons', value: '4 / 8 / 12-week plans' },
        { label: 'Goal Isolation', value: 'Scoped per target profile' },
        { label: 'Sync State', value: 'Synced with Dashboard KPIs' },
      ],
    },
  },
  {
    id: 'interview',
    num: '04',
    title: 'Mock Interview Studio',
    subtitle: 'Role-tailored technical and behavioral evaluation',
    description:
      'Practice structured answers in writing or via Web Speech API voice capture while Qwen2.5-1.5B LoRA V4.1 evaluates technical depth and communication clarity.',
    endpoint: 'POST /api/interviews/start',
    highlights: [
      'Question-by-question rubric scores for technical depth, clarity & relevance',
      'Optional voice input and read-aloud question prompts in the browser',
      'Persistent session history and exportable JSON audit reports',
    ],
    ctaLabel: 'Launch Interview Studio',
    ctaTo: '/dashboard/mock-interview',
    visual: {
      caption: 'Rubric & Voice Controls',
      metrics: [
        { label: 'Interview Model', value: 'Qwen2.5-1.5B LoRA V4.1' },
        { label: 'Voice Controls', value: 'Web Speech STT / TTS' },
        { label: 'History', value: 'Saved sessions & full reports' },
      ],
    },
  },
]

const PLATFORM_INDEX = [
  {
    icon: Upload,
    title: 'Multi-Format Resume Vault',
    detail: 'PDF, DOCX, and TXT intake with editable parsed skills, education, and project records.',
    to: '/dashboard/upload-resume',
  },
  {
    icon: FileSearch,
    title: 'Curated & Custom JD Auditing',
    detail: 'Switch smoothly between structured backend roles and pasted recruiter job descriptions.',
    to: '/dashboard/resume-analysis',
  },
  {
    icon: Target,
    title: 'Transparent Scoring Weights',
    detail: 'Adjust required vs. preferred skill weights openly and inspect exact matching evidence.',
    to: '/dashboard/skill-gap',
  },
  {
    icon: Layers,
    title: 'Multi-Goal Career Profiles',
    detail: 'Maintain isolated roadmaps and target benchmarks across multiple engineering tracks.',
    to: '/dashboard/profile',
  },
]

function formatDifficulty(level) {
  if (!level) return 'Entry Level'
  return level
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

export default function LandingPage() {
  const { user } = useAuth()
  const [selectedStageIdx, setSelectedStageIdx] = useState(0)
  const [featuredRoles, setFeaturedRoles] = useState([])
  const [rolesLoading, setRolesLoading] = useState(true)

  const previewStage = PIPELINE_STAGES[selectedStageIdx] || PIPELINE_STAGES[0]

  useEffect(() => {
    let ignore = false

    async function loadFeaturedRoles() {
      try {
        const data = await apiClient.get('/job-roles')
        if (!ignore && Array.isArray(data)) {
          setFeaturedRoles(data.slice(0, 6))
        }
      } catch {
        if (!ignore) {
          setFeaturedRoles([])
        }
      } finally {
        if (!ignore) {
          setRolesLoading(false)
        }
      }
    }

    loadFeaturedRoles()
    return () => {
      ignore = true
    }
  }, [])

  return (
    <div className="relative min-h-screen flex flex-col bg-canvas text-ink-primary">
      <CosmicBackground variant="hero" />
      <Navbar />

      <main className="relative z-10 flex-1">
        {/* 1. HERO SECTION */}
        <section className="pt-28 pb-20 sm:pt-36 sm:pb-28 overflow-x-clip">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
              {/* Left Editorial Copy */}
              <div className="lg:col-span-7 relative space-y-7 rounded-3xl p-4 sm:p-7 sm:-m-7 bg-[radial-gradient(ellipse_95%_90%_at_38%_52%,rgba(16,19,24,0.82)_0%,rgba(16,19,24,0.52)_65%,transparent_100%)]">
                <div className="inline-flex items-center gap-2.5 text-sm font-medium text-[var(--accent-warm)]">
                  <span className="h-2 w-2 rounded-full bg-[var(--accent-warm)]" />
                  <span>CareerPilot AI — Earth Horizon Career Studio</span>
                </div>

                <h1 className="type-hero text-[var(--text-primary)] max-w-2xl drop-shadow-[0_4px_24px_rgba(0,0,0,0.65)]">
                  Chart a calm, clear path from resume to interview readiness.
                </h1>

                <p className="type-body text-[var(--text-secondary)] max-w-xl drop-shadow-[0_2px_12px_rgba(0,0,0,0.75)]">
                  Inspect how your resume aligns with target engineering roles, surface missing
                  skills with transparent scoring, organize weekly study milestones, and rehearse
                  real interviews in one cohesive space.
                </p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 pt-2">
                  <Link
                    to={user ? '/dashboard' : '/register'}
                    className="cosmic-btn-primary px-7 py-3.5 text-base"
                  >
                    <span>{user ? 'Open Workspace' : 'Get Started'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to={user ? '/dashboard/explore-careers' : '/explore-careers'}
                    className="cosmic-btn-secondary px-7 py-3.5 text-base"
                  >
                    <Compass className="h-4 w-4 text-[var(--accent-primary)]" />
                    <span>Explore Careers</span>
                  </Link>
                </div>

                <p className="text-[15.5px] font-medium text-[var(--text-muted)] pt-3">
                  Built on FastAPI &bull; PyMuPDF &bull; spaCy NER V2 &bull; Qwen2.5-1.5B LoRA
                  &bull; Supabase Auth
                </p>
              </div>

              {/* Right Cosmic Centerpiece + Interactive Preview */}
              <div className="lg:col-span-5 flex flex-col items-center">
                <div className="relative w-full max-w-lg flex flex-col items-center">
                  {/* Atmospheric Orbital Core rising behind preview */}
                  <div className="mb-[-4.5rem] sm:mb-[-5rem] z-0 opacity-95">
                    <CosmicCore size="hero" />
                  </div>

                  {/* Integrated Interactive Product Preview */}
                  <div className="relative z-10 w-full earth-glass-panel p-5 sm:p-6 space-y-5">
                    <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3.5">
                      <span className="font-heading text-sm font-semibold text-[var(--text-primary)]">
                        Workflow Preview
                      </span>
                      <span className="text-xs font-mono text-[var(--accent-warm)]">
                        Stage {previewStage.num} / 04
                      </span>
                    </div>

                    {/* Stage Switcher */}
                    <div className="grid grid-cols-4 gap-1.5 bg-[var(--ui-bg)] p-1 rounded-xl border border-[var(--border-subtle)]">
                      {PIPELINE_STAGES.map((stage, idx) => {
                        const isActive = idx === selectedStageIdx
                        return (
                          <button
                            key={stage.id}
                            type="button"
                            onClick={() => setSelectedStageIdx(idx)}
                            className={`py-2 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-[var(--ui-surface-raised)] text-[var(--text-primary)] border border-[var(--border-strong)]'
                                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {stage.num}
                          </button>
                        )
                      })}
                    </div>

                    <div key={previewStage.id} className="space-y-4 animate-fade-in">
                      <div>
                        <h2 className="type-card-title text-[var(--text-primary)]">{previewStage.title}</h2>
                        <p className="text-[15px] text-[var(--text-secondary)] mt-1">
                          {previewStage.subtitle}
                        </p>
                      </div>

                      <div className="rounded-xl bg-[var(--ui-bg)] border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
                        {previewStage.visual.metrics.map((row) => (
                          <div
                            key={row.label}
                            className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13px]"
                          >
                            <span className="text-[var(--text-muted)]">{row.label}</span>
                            <span className="text-[var(--text-primary)] font-medium text-right">
                              {row.value}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <code className="text-xs text-[var(--accent-secondary)] font-mono">
                          {previewStage.endpoint}
                        </code>
                        <Link
                          to={user ? previewStage.ctaTo : '/login'}
                          className="text-sm font-medium text-[var(--accent-primary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 transition-colors"
                        >
                          <span>{user ? 'Open' : 'Try stage'}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="cosmic-divider" />
        </div>

        {/* 2. EDITORIAL ALTERNATING WORKFLOW TIMELINE */}
        <section className="py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-16">
            <div className="max-w-2xl space-y-3">
              <p className="text-[15.5px] font-medium text-[var(--accent-warm)]">End-to-End Architecture</p>
              <h2 className="type-section-title text-[var(--text-primary)]">
                Four connected stages built around your active target goal
              </h2>
              <p className="type-body text-[var(--text-secondary)]">
                Instead of isolated tools, each step passes verified skills and gap priorities into
                the next stage of your preparation.
              </p>
            </div>

            <div className="space-y-14 sm:space-y-20">
              {PIPELINE_STAGES.map((stage, idx) => {
                const isReversed = idx % 2 === 1
                const icons = [FileSearch, Target, Map, Mic]
                const StageIcon = icons[idx] || Compass

                return (
                  <div
                    key={stage.id}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
                  >
                    <div
                      className={`lg:col-span-6 space-y-4 ${
                        isReversed ? 'lg:order-2' : 'lg:order-1'
                      }`}
                    >
                      <div className="flex items-center gap-3 text-sm font-mono text-[var(--accent-secondary)]">
                        <span>{stage.num}</span>
                        <span className="h-px w-8 bg-[var(--border-strong)]" />
                        <span className="text-[var(--text-muted)]">{stage.visual.caption}</span>
                      </div>

                      <h3 className="type-section-title text-[var(--text-primary)]">
                        {stage.title}
                      </h3>

                      <p className="type-body text-[var(--text-secondary)] leading-relaxed">
                        {stage.description}
                      </p>

                      <ul className="space-y-2.5 pt-1">
                        {stage.highlights.map((item) => (
                          <li
                            key={item}
                            className="flex items-start gap-2.5 text-[15px] text-[var(--text-secondary)]"
                          >
                            <CheckCircle2 className="h-4 w-4 text-[var(--success)] shrink-0 mt-1" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="pt-2">
                        <Link
                          to={user ? stage.ctaTo : '/register'}
                          className="inline-flex items-center gap-2 text-[15px] font-medium text-[var(--accent-primary)] hover:text-[var(--text-primary)] transition-colors"
                        >
                          <span>{user ? stage.ctaLabel : 'Create account to open'}</span>
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </div>
                    </div>

                    <div className={`lg:col-span-6 ${isReversed ? 'lg:order-1' : 'lg:order-2'}`}>
                      <div className="cosmic-surface p-6 sm:p-8 space-y-5">
                        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-xl bg-[var(--ui-bg)] border border-[var(--border-strong)] flex items-center justify-center text-[var(--accent-primary)]">
                              <StageIcon className="h-5 w-5" />
                            </div>
                            <div>
                              <p className="text-[15px] font-semibold text-[var(--text-primary)]">
                                {stage.visual.caption}
                              </p>
                              <p className="text-[15px] font-mono text-[var(--text-muted)]">{stage.endpoint}</p>
                            </div>
                          </div>
                          <span className="text-xs font-mono text-[var(--accent-warm)]">Stage {stage.num}</span>
                        </div>

                        <div className="space-y-3">
                          {stage.visual.metrics.map((m) => (
                            <div
                              key={m.label}
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 rounded-xl bg-[var(--ui-bg)] border border-[var(--border-subtle)] px-4 py-3"
                            >
                              <span className="text-sm text-[var(--text-muted)]">{m.label}</span>
                              <span className="text-sm font-medium text-[var(--text-primary)]">
                                {m.value}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="earth-divider" />
        </div>

        {/* 3. ASYMMETRIC SYSTEM INDEX (No repetitive grid of boxed cards) */}
        <section className="py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
              <div className="lg:col-span-5 space-y-4">
                <p className="text-[15.5px] font-medium text-[var(--accent-secondary)]">Workspace Integrity</p>
                <h2 className="type-section-title text-[var(--text-primary)]">
                  Grounded in real documents and transparent weights
                </h2>
                <p className="type-body text-[var(--text-secondary)]">
                  Every match percentage, skill gap row, and interview transcript reflects actual
                  user data and local ML inference—never synthetic vanity numbers.
                </p>
                <div className="pt-2 flex items-center gap-2 text-sm text-[var(--success)]">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>Supabase Row-Level Security &amp; private resume bucket isolation</span>
                </div>
              </div>

              <div className="lg:col-span-7 divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                {PLATFORM_INDEX.map((item) => {
                  const Icon = item.icon
                  return (
                    <Link
                      key={item.title}
                      to={user ? item.to : '/login'}
                      className="group flex items-start justify-between gap-4 py-5 px-3 hover:bg-[rgba(23,28,36,0.65)] transition-colors rounded-lg"
                    >
                      <div className="flex items-start gap-4">
                        <div className="mt-1 h-9 w-9 rounded-lg bg-[var(--ui-surface)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent-primary)] group-hover:text-[var(--accent-warm)] transition-colors shrink-0">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <h3 className="type-card-title text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors">
                            {item.title}
                          </h3>
                          <p className="type-supporting text-[var(--text-secondary)] mt-1">{item.detail}</p>
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] shrink-0 mt-2 transition-colors" />
                    </Link>
                  )
                })}
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="cosmic-divider" />
        </div>

        {/* 4. TARGET ROLE DIRECTORY PREVIEW */}
        <section className="py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <p className="text-[15.5px] font-medium text-[var(--accent-warm)]">Role Catalog</p>
                <h2 className="type-section-title text-[var(--text-primary)]">
                  Benchmark against live career definitions
                </h2>
                <p className="type-supporting text-[var(--text-secondary)]">
                  Loaded dynamically from the backend catalog so role requirements stay consistent
                  across analysis and roadmaps.
                </p>
              </div>
              <Link
                to={user ? '/dashboard/explore-careers' : '/explore-careers'}
                className="cosmic-btn-secondary px-5 py-2.5 text-sm shrink-0"
              >
                <span>View Full Catalog</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            {rolesLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="cosmic-surface h-52 animate-pulse bg-[#111D32]/60"
                  />
                ))}
              </div>
            ) : featuredRoles.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {featuredRoles.map((role) => (
                  <CareerCard
                    key={role.slug}
                    slug={role.slug}
                    title={role.title}
                    category={role.category}
                    skillsCount={
                      (role.required_skills?.length || 0) + (role.preferred_skills?.length || 0)
                    }
                    difficulty={formatDifficulty(role.experience_level)}
                  />
                ))}
              </div>
            ) : (
              <div className="cosmic-panel-quiet p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="space-y-1.5 max-w-xl">
                  <h3 className="type-card-title text-ink-primary">
                    Connect the FastAPI server to preview live career roles
                  </h3>
                  <p className="type-supporting text-[var(--cp-text-secondary)]">
                    Open the Explore Careers page anytime to inspect structured role requirements
                    and launch role-targeted resume analysis.
                  </p>
                </div>
                <Link
                  to={user ? '/dashboard/explore-careers' : '/explore-careers'}
                  className="cosmic-btn-primary px-6 py-3 text-sm shrink-0"
                >
                  <span>Explore Catalog</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* 5. RESTRAINED CLOSING CTA */}
        <section className="pb-24 pt-6">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center space-y-6">
            <h2 className="type-section-title text-ink-primary">
              Ready to audit your resume and step into your next interview prepared?
            </h2>
            <p className="type-body text-ink-secondary max-w-2xl mx-auto">
              Create your student account to track resume analyses, skill gaps, mock interviews, and
              spoken English progress in one workspace.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
              <Link
                to={user ? '/dashboard' : '/register'}
                className="cosmic-btn-primary px-7 py-3.5 text-base w-full sm:w-auto"
              >
                <span>{user ? 'Return to Dashboard' : 'Get Started Free'}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              {!user && (
                <Link
                  to="/login"
                  className="cosmic-btn-secondary px-7 py-3.5 text-base w-full sm:w-auto"
                >
                  Sign In / Demo Mode
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
