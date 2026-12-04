import { Link } from 'react-router-dom'
import { ArrowUpRight, ShieldCheck } from 'lucide-react'
import { API_BASE_URL } from '../../utils/apiClient'
import BrandLogo from '../common/BrandLogo'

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
    ],
    Pipeline: [
      { name: 'Resume Upload', href: '/dashboard/upload-resume' },
      { name: 'Skill Extraction', href: '/dashboard/resume-analysis' },
      { name: 'Interview Practice', href: '/dashboard/mock-interview' },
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
    <footer className="bg-white border-t border-[#E8E8E3] text-[#687386]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          {/* Brand Column */}
          <div className="md:col-span-5 space-y-4">
            <Link to="/" className="inline-flex items-center">
              <BrandLogo />
            </Link>

            <p className="text-sm text-[#687386] leading-relaxed max-w-md">
              A student-friendly career preparation workspace connecting resume analysis,
              skill gap diagnostics, structured learning roadmaps, and mock interview practice.
            </p>

            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#172033] bg-[#FAFAF7] px-3 py-2 rounded-lg border border-[#E8E8E3]">
              <ShieldCheck className="w-4 h-4 text-[#16794C] shrink-0" />
              <span>Supabase Auth &bull; User-Scoped Storage &bull; FastAPI</span>
            </div>
          </div>

          {/* Navigation Columns */}
          <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
            {Object.entries(footerLinks).map(([category, items]) => (
              <div key={category}>
                <h3 className="text-sm font-semibold text-[#172033] mb-3.5">
                  {category}
                </h3>
                <ul className="space-y-2.5 text-sm">
                  {items.map((item) => (
                    <li key={item.name}>
                      {item.external ? (
                        <a
                          href={item.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#687386] hover:text-[#172033] transition-colors inline-flex items-center gap-1"
                        >
                          <span>{item.name}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <Link
                          to={item.href}
                          className="text-[#687386] hover:text-[#172033] transition-colors"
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

        <div className="mt-10 pt-6 border-t border-[#E8E8E3] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#687386]">
          <p>&copy; {CURRENT_YEAR} CareerPilot AI. Built for student career readiness.</p>
          <p>Clean Minimal Workspace</p>
        </div>
      </div>
    </footer>
  )
}
