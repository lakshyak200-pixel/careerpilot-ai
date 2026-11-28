import { Link } from 'react-router-dom'
import { ArrowUpRight, Rocket, ShieldCheck } from 'lucide-react'
import { API_BASE_URL } from '../../utils/apiClient'

const CURRENT_YEAR = new Date().getFullYear()

export default function Footer() {
  const apiDocsUrl = `${API_BASE_URL.replace(/\/api$/, '')}/docs`

  const footerLinks = {
    Workspace: [
      { name: 'Explore Careers', href: '/explore-careers' },
      { name: 'Resume Analysis', href: '/dashboard/resume-analysis' },
      { name: 'Skill Gap Matrix', href: '/dashboard/skill-gap' },
      { name: 'Learning Roadmap', href: '/dashboard/roadmap' },
      { name: 'Mock Interviews', href: '/dashboard/mock-interview' },
      { name: 'Spoken English AI', href: '/dashboard/spoken-english' },
    ],
    Pipeline: [
      { name: 'PyMuPDF & python-docx', href: '/dashboard/upload-resume' },
      { name: 'spaCy NER V2 Extraction', href: '/dashboard/resume-analysis' },
      { name: 'Qwen2.5 LoRA V4.1 Coaching', href: '/dashboard/mock-interview' },
      { name: 'FastAPI Docs', href: apiDocsUrl, external: true },
    ],
    Account: [
      { name: 'Dashboard', href: '/dashboard' },
      { name: 'Profile & Settings', href: '/dashboard/profile' },
      { name: 'Sign In', href: '/login' },
      { name: 'Create Account', href: '/register' },
    ],
  }

  return (
    <footer className="relative overflow-hidden border-t border-[var(--border-subtle)] bg-[rgba(16,19,24,0.95)] text-[var(--text-secondary)]">
      {/* Subtle Horizon Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-48 opacity-65"
        style={{
          background:
            'radial-gradient(65% 80% at 50% 100%, rgba(101, 201, 232, 0.08) 0%, rgba(167, 139, 250, 0.05) 45%, transparent 78%)',
        }}
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-12">
          {/* Brand Column */}
          <div className="md:col-span-5 space-y-4">
            <Link to="/" className="inline-flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-xl bg-[var(--ui-surface-raised)] border border-[var(--border-strong)] flex items-center justify-center">
                <Rocket className="w-4 h-4 text-[var(--accent-primary)]" />
              </div>
              <div>
                <span className="font-heading text-lg font-bold text-[var(--text-primary)] tracking-tight">
                  CareerPilot{' '}
                  <span className="bg-gradient-to-r from-[#65c9e8] to-[#a78bfa] bg-clip-text text-transparent">
                    AI
                  </span>
                </span>
              </div>
            </Link>

            <p className="text-[15px] text-[var(--text-secondary)] leading-relaxed max-w-md">
              An AI-powered career intelligence platform connecting resume parsing, explainable skill gap
              audits, milestone roadmaps, and mock interview practice in one cohesive flow.
            </p>

            <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] bg-[var(--ui-surface)] px-3 py-2 rounded-lg border border-[var(--border-subtle)]">
              <ShieldCheck className="w-4 h-4 text-[var(--success)] shrink-0" />
              <span>Supabase Auth &bull; User-Scoped Storage &bull; FastAPI</span>
            </div>
          </div>

          {/* Navigation Columns */}
          <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
            {Object.entries(footerLinks).map(([category, items]) => (
              <div key={category}>
                <h3 className="font-heading text-sm font-semibold text-[var(--text-primary)] mb-4">
                  {category}
                </h3>
                <ul className="space-y-2.5 text-[15px]">
                  {items.map((item) => (
                    <li key={item.name}>
                      {item.external ? (
                        <a
                          href={item.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors inline-flex items-center gap-1"
                        >
                          <span>{item.name}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <Link
                          to={item.href}
                          className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                        >
                          {item.name}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px] text-[var(--text-muted)]">
          <p>© {CURRENT_YEAR} CareerPilot AI. Built for structured career readiness.</p>
          <p className="text-center sm:text-right text-[var(--text-secondary)]">
            Alignment scores measure documented CV evidence and support preparation rather than
            hiring guarantees.
          </p>
        </div>
      </div>
    </footer>
  )
}
