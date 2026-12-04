import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  FileSearch,
  Layers,
  Map,
  MessageSquare,
  ShieldCheck,
  Target,
  Upload,
} from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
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
      'Upload a PDF or DOCX resume to extract technical skills, education, and project experience using PyMuPDF, python-docx, and spaCy NER V2.',
    endpoint: 'POST /api/resumes/analyze',
    highlights: [
      'Configurable weights between required and preferred skills',
      'Direct custom Job Description comparison alongside curated role catalogs',
      'Inspectable evidence quotes linking matches directly to resume lines',
    ],
    ctaLabel: 'Analyze a Resume',
    ctaTo: '/dashboard/resume-analysis',
    metrics: [
      { label: 'Parsers', value: 'PyMuPDF & python-docx' },
      { label: 'NER Engine', value: 'spaCy Custom V2' },
      { label: 'Storage Policy', value: 'User-Scoped RLS' },
    ],
  },
  {
    id: 'skill-gap',
    num: '02',
    title: 'Skill Gap Diagnostics',
    subtitle: 'Separate core blockers from nice-to-have skills',
    description:
      'Compare your parsed profile against backend role catalogs and Sentence Transformer similarity embeddings so you know which missing skills matter first.',
    endpoint: 'GET /api/job-roles',
    highlights: [
      'Clear visual split between matched skills and missing skills',
      'Required vs. preferred distribution chart built with Recharts',
      'Actionable learning priorities derived from detected gaps',
    ],
    ctaLabel: 'Inspect Skill Gaps',
    ctaTo: '/dashboard/skill-gap',
    metrics: [
      { label: 'Required Tier', value: 'Core blockers flagged first' },
      { label: 'Preferred Tier', value: 'Differentiators weighted separately' },
      { label: 'Semantic Match', value: 'Sentence Transformers' },
    ],
  },
  {
    id: 'roadmap',
    num: '03',
    title: 'Learning Roadmap',
    subtitle: 'Phased weekly milestones tied to each career goal',
    description:
      'Organize missing skills into a 4-, 8-, or 12-week execution timeline with documentation links, practice exercises, and progress tracking per target profile.',
    endpoint: 'POST /api/roadmaps/generate',
    highlights: [
      'Track multiple career goals cleanly via Target Role Profiles',
      'Interactive status updates across Upcoming, In Progress, and Completed',
      'Re-score updated resumes against your roadmap to measure progress',
    ],
    ctaLabel: 'Open Roadmap',
    ctaTo: '/dashboard/roadmap',
    metrics: [
      { label: 'Horizons', value: '4 / 8 / 12-week plans' },
      { label: 'Goal Isolation', value: 'Scoped per target profile' },
      { label: 'Sync State', value: 'Synced with Dashboard' },
    ],
  },
  {
    id: 'interview',
    num: '04',
    title: 'Mock Interview Studio',
    subtitle: 'Role-tailored technical and behavioral evaluation',
    description:
      'Practice structured answers in writing or via browser voice capture while Qwen2.5-1.5B LoRA V4.1 evaluates technical depth and clarity.',
    endpoint: 'POST /api/interviews/start',
    highlights: [
      'Question-by-question rubric scores for technical depth & clarity',
      'Optional voice input and read-aloud question prompts in the browser',
      'Persistent session history and exportable JSON audit reports',
    ],
    ctaLabel: 'Launch Interview Studio',
    ctaTo: '/dashboard/mock-interview',
    metrics: [
      { label: 'Interview Model', value: 'Qwen2.5-1.5B LoRA V4.1' },
      { label: 'Voice Controls', value: 'Web Speech STT / TTS' },
      { label: 'History', value: 'Saved sessions & reports' },
    ],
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
    detail: 'Adjust required vs. preferred skill weights openly and inspect matching evidence.',
    to: '/dashboard/skill-gap',
  },
  {
    icon: Layers,
    title: 'Multi-Goal Career Profiles',
    detail: 'Maintain separate roadmaps and target benchmarks across multiple engineering tracks.',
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
    <div className="min-h-screen flex flex-col bg-[#FAFAF7] text-[#172033]">
      <Navbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="bg-white border-b border-[#E8E8E3]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-7 space-y-6">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#FFF9E8] border border-[#F3E2AE] text-xs font-semibold text-[#B47808]">
                  <Compass className="w-3.5 h-3.5" />
                  <span>Student Career Readiness Platform</span>
                </div>

                <h1 className="type-hero">
                  Plan your career path with clarity, not guesswork.
                </h1>

                <p className="text-base sm:text-lg text-[#687386] leading-relaxed max-w-2xl">
                  CareerPilot brings resume analysis, skill gap diagnostics, weekly learning roadmaps,
                  and mock interview practice together in one clean student workspace.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    to={user ? '/dashboard' : '/register'}
                    className="cp-btn-primary"
                  >
                    <span>{user ? 'Open Dashboard' : 'Get Started Free'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    to={user ? '/dashboard/explore-careers' : '/explore-careers'}
                    className="cp-btn-secondary"
                  >
                    <Compass className="w-4 h-4 text-[#C98A09]" />
                    <span>Explore Career Roles</span>
                  </Link>
                </div>

                <div className="flex flex-wrap items-center gap-5 pt-2 text-xs font-medium text-[#687386]">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#16794C]" />
                    PDF &amp; DOCX Resume Parsing
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#16794C]" />
                    Explainable Skill Gap Matrix
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
                    Supabase &amp; FastAPI Integrated
                  </span>
                </div>
              </div>

              {/* Dribbble-Inspired Bento Workspace Preview */}
              <div className="lg:col-span-5">
                <div className="bg-white border border-[#E8E8E3] rounded-2xl overflow-hidden shadow-sm">
                  {/* Dark Navy Frame Top Bar */}
                  <div className="bg-[#172033] px-5 py-3.5 flex items-center justify-between text-white">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#F5C542]" />
                      <span className="text-xs font-semibold tracking-wide">
                        CareerPilot Workspace
                      </span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F5C542] text-[#172033] text-[11px] font-bold">
                      4-Step Flow
                    </span>
                  </div>

                  <div className="p-5 space-y-4 bg-[#FAFAF7]">
                    {/* Warm Cream Header Card */}
                    <div className="bg-[#FFF9E8] border border-[#F3E2AE] rounded-xl p-4 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-[#687386]">Student Career Path</p>
                        <h2 className="text-base font-bold text-[#172033] mt-0.5">
                          How CareerPilot Works
                        </h2>
                      </div>
                      <div className="w-12 h-12 rounded-full bg-white border-2 border-[#F5C542] flex items-center justify-center text-xs font-bold text-[#172033] shrink-0">
                        4 Steps
                      </div>
                    </div>

                    {/* 2x2 Pastel Bento Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        {
                          step: '1',
                          title: 'Upload Resume',
                          desc: 'Extract skills & projects cleanly.',
                          bg: 'bg-[#EAF2FF] border-[#D6E4FF]',
                          icon: Upload,
                        },
                        {
                          step: '2',
                          title: 'Skill Gap Matrix',
                          desc: 'Matched vs. missing role skills.',
                          bg: 'bg-[#F3EEFF] border-[#E2D6FF]',
                          icon: Target,
                        },
                        {
                          step: '3',
                          title: 'Weekly Roadmap',
                          desc: 'Track milestones week by week.',
                          bg: 'bg-[#E8F5EC] border-[#CBEAD5]',
                          icon: Map,
                        },
                        {
                          step: '4',
                          title: 'Mock Interviews',
                          desc: 'Practice & review rubric scores.',
                          bg: 'bg-[#FFF9E8] border-[#F3E2AE]',
                          icon: MessageSquare,
                        },
                      ].map((item) => {
                        const Icon = item.icon
                        return (
                          <div
                            key={item.step}
                            className={`p-3.5 rounded-xl border ${item.bg} space-y-2`}
                          >
                            <div className="flex items-center justify-between">
                              <div className="w-8 h-8 rounded-lg bg-white border border-[#E8E8E3] flex items-center justify-center">
                                <Icon className="w-4 h-4 text-[#172033]" />
                              </div>
                              <span className="text-xs font-bold text-[#687386]">
                                0{item.step}
                              </span>
                            </div>
                            <div>
                              <h3 className="text-sm font-semibold text-[#172033]">
                                {item.title}
                              </h3>
                              <p className="text-xs text-[#687386] mt-0.5">{item.desc}</p>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Pipeline Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 space-y-8">
          <div className="max-w-2xl">
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-[#B47808] bg-[#FFF9E8] border border-[#F3E2AE] px-2.5 py-1 rounded-full mb-3">
              Core Modules
            </span>
            <h2 className="type-page-title">Everything connected in one workflow</h2>
            <p className="type-supporting mt-2">
              Select a stage below to inspect how each module works and what backend pipeline powers it.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Stage Selector List */}
            <div className="lg:col-span-5 space-y-2.5">
              {PIPELINE_STAGES.map((stage, idx) => {
                const active = idx === selectedStageIdx
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => setSelectedStageIdx(idx)}
                    className={`w-full text-left p-4 rounded-xl border transition-colors ${
                      active
                        ? 'bg-[#FFF9E8] border-[#F5C542]'
                        : 'bg-white border-[#E8E8E3] hover:bg-[#FAFAF7]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#B47808]">{stage.num}</span>
                      <span className="text-xs font-mono text-[#687386]">{stage.endpoint}</span>
                    </div>
                    <h3 className="text-base font-semibold text-[#172033] mt-1">
                      {stage.title}
                    </h3>
                    <p className="text-xs text-[#687386] mt-0.5">{stage.subtitle}</p>
                  </button>
                )
              })}
            </div>

            {/* Stage Detail Card */}
            <div className="lg:col-span-7 bg-white border border-[#E8E8E3] rounded-2xl p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E8E3] pb-4">
                <div>
                  <span className="text-xs font-semibold text-[#B47808]">
                    STAGE {previewStage.num}
                  </span>
                  <h3 className="text-xl font-bold text-[#172033] mt-0.5">
                    {previewStage.title}
                  </h3>
                </div>
                <Link to={previewStage.ctaTo} className="cp-btn-primary !py-2 !px-4 text-sm">
                  <span>{previewStage.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              <p className="text-sm text-[#687386] leading-relaxed">
                {previewStage.description}
              </p>

              <ul className="space-y-2.5">
                {previewStage.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-[#172033]">
                    <CheckCircle2 className="w-4 h-4 text-[#16794C] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                {previewStage.metrics.map((metric) => (
                  <div
                    key={metric.label}
                    className="p-3.5 rounded-xl bg-[#FAFAF7] border border-[#E8E8E3]"
                  >
                    <p className="text-xs text-[#687386]">{metric.label}</p>
                    <p className="text-sm font-semibold text-[#172033] mt-1">{metric.value}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Featured Career Roles */}
        <section className="bg-white border-y border-[#E8E8E3]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="type-page-title">Explore Target Career Roles</h2>
                <p className="type-supporting mt-1.5">
                  Browse structured role benchmarks loaded from the FastAPI job role catalog.
                </p>
              </div>
              <Link
                to={user ? '/dashboard/explore-careers' : '/explore-careers'}
                className="cp-btn-secondary !py-2 !px-4 text-sm self-start sm:self-auto"
              >
                <span>View All Roles</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {rolesLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-64 rounded-2xl bg-[#FAFAF7] border border-[#E8E8E3] animate-pulse"
                  />
                ))}
              </div>
            ) : featuredRoles.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {featuredRoles.map((role) => (
                  <CareerCard
                    key={role.slug}
                    slug={role.slug}
                    title={role.title}
                    category={role.category || 'Engineering'}
                    skillsCount={
                      (role.required_skills?.length || 0) + (role.preferred_skills?.length || 0)
                    }
                    difficulty={formatDifficulty(role.experience_level)}
                  />
                ))}
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-[#FAFAF7] border border-[#E8E8E3] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold text-[#172033]">
                    Backend role catalog is currently offline
                  </h3>
                  <p className="text-sm text-[#687386] mt-1">
                    Start the FastAPI backend server to load live job roles, or open the Explore Careers page.
                  </p>
                </div>
                <Link
                  to={user ? '/dashboard/explore-careers' : '/explore-careers'}
                  className="cp-btn-primary !py-2 !px-4 text-sm shrink-0"
                >
                  Open Explore Careers
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* Platform Index */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {PLATFORM_INDEX.map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.title}
                  to={item.to}
                  className="bg-white border border-[#E8E8E3] hover:border-[#F5C542] rounded-2xl p-5 space-y-3 transition-colors"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#FFF9E8] border border-[#F3E2AE] flex items-center justify-center">
                    <Icon className="w-5 h-5 text-[#C98A09]" />
                  </div>
                  <h3 className="text-base font-semibold text-[#172033]">{item.title}</h3>
                  <p className="text-sm text-[#687386] leading-relaxed">{item.detail}</p>
                </Link>
              )
            })}
          </div>

          {/* Bottom CTA */}
          <div className="bg-[#FFF9E8] border border-[#F3E2AE] rounded-2xl p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <h2 className="text-2xl font-bold text-[#172033]">
                Ready to organize your placement preparation?
              </h2>
              <p className="text-sm text-[#687386]">
                Create an account or launch the demo workspace to inspect your resume, skill gaps, and roadmap.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link to={user ? '/dashboard' : '/login'} className="cp-btn-primary">
                <span>{user ? 'Go to Dashboard' : 'Sign In / Try Demo'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
