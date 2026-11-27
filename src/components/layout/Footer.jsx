import { Link } from 'react-router-dom'
import { Rocket, ArrowUpRight, ShieldCheck } from 'lucide-react'
import { API_BASE_URL } from '../../utils/apiClient'

const CURRENT_YEAR = new Date().getFullYear()

export default function Footer() {
  const apiDocsUrl = `${API_BASE_URL.replace(/\/api$/, '')}/docs`

  const footerLinks = {
    Platform: [
      { name: 'Explore Careers', href: '/explore-careers' },
      { name: 'AI Resume Analysis', href: '/dashboard/resume-analysis' },
      { name: 'Skill Gap Analysis', href: '/dashboard/skill-gap' },
      { name: 'AI Mock Interviews', href: '/dashboard/mock-interview' },
      { name: 'Learning Roadmap', href: '/dashboard/roadmap' },
    ],
    Resources: [
      { name: 'Upload & Parse CV', href: '/dashboard/upload-resume' },
      { name: 'Student Dashboard', href: '/dashboard' },
      { name: 'Profile & Target Tracks', href: '/dashboard/profile' },
      { name: 'FastAPI Swagger Docs', href: apiDocsUrl, external: true },
    ],
    Architecture: [
      { name: 'Create Student Account', href: '/register' },
      { name: 'Sign In', href: '/login' },
      { name: 'Reset Password', href: '/forgot-password' },
    ],
  }

  return (
    <footer className="bg-surface-inset border-t border-white/10 text-ink-primary">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
          {/* Brand Summary */}
          <div className="lg:col-span-2 space-y-4">
            <Link to="/" className="inline-flex items-center gap-2.5 group">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 text-slate-950 flex items-center justify-center shadow-lg shadow-brand-500/20">
                <Rocket className="w-4 h-4 stroke-[2.5]" />
              </div>
              <span className="text-lg font-bold text-ink-primary tracking-tight">
                CareerPilot<span className="text-brand-400">.ai</span>
              </span>
            </Link>

            <p className="text-sm text-ink-secondary max-w-sm leading-relaxed">
              Explainable AI career readiness platform for university students and graduates. Audit
              resumes with NLP, uncover verified skill gaps, and build targeted roadmaps.
            </p>

            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface border border-white/10 text-xs text-ink-secondary">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>FastAPI • PyMuPDF • spaCy V2 • Qwen2.5 LoRA • Supabase</span>
            </div>
          </div>

          {/* Link Columns */}
          {Object.entries(footerLinks).map(([title, links]) => (
            <div key={title} className="space-y-3.5">
              <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-ink-primary flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-400 inline-block" />
                <span>{title}</span>
              </h3>
              <ul className="space-y-2.5">
                {links.map((link) => (
                  <li key={link.name}>
                    {link.external ? (
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-ink-secondary hover:text-brand-400 transition-colors inline-flex items-center gap-1"
                      >
                        <span>{link.name}</span>
                        <ArrowUpRight className="w-3 h-3 text-ink-muted" />
                      </a>
                    ) : (
                      <Link
                        to={link.href}
                        className="text-xs text-ink-secondary hover:text-brand-400 transition-colors"
                      >
                        {link.name}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-ink-muted">
          <p>© {CURRENT_YEAR} CareerPilot AI. Built for academic career readiness.</p>
          <p className="text-[11px] text-ink-secondary text-center sm:text-right">
            Skill match scores measure documented alignment and do not guarantee hiring eligibility.
          </p>
        </div>
      </div>
    </footer>
  )
}
