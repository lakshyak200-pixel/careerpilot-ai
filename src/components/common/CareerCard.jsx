import { Link } from 'react-router-dom'
import { ArrowRight, Layers, Sparkles } from 'lucide-react'

const ROLE_THUMBNAILS = {
  'data-scientist':
    'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=600&q=80',
  'machine-learning-engineer':
    'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80',
  'full-stack-developer':
    'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=600&q=80',
  'software-developer':
    'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=600&q=80',
  'software-engineer':
    'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=600&q=80',
  'data-analyst':
    'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=600&q=80',
  'java-developer':
    'https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&w=600&q=80',
  'python-developer':
    'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=600&q=80',
  'cloud-engineer':
    'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=600&q=80',
  'frontend-developer':
    'https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?auto=format&fit=crop&w=600&q=80',
  'backend-developer':
    'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&w=600&q=80',
}

const DEFAULT_THUMBNAIL =
  'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=600&q=80'

export default function CareerCard({
  slug = 'full-stack-developer',
  title = 'Full Stack Developer',
  category = 'Engineering',
  skillsCount = 8,
  difficulty = 'Entry Level',
  matchScore = null,
  onSelect = null,
}) {
  const thumbnail = ROLE_THUMBNAILS[slug] || DEFAULT_THUMBNAIL

  const cardContent = (
    <div className="group bg-white border border-[#E8E8E3] hover:border-[#D6D6CE] hover:shadow-md rounded-2xl overflow-hidden flex flex-col h-full transition-all duration-150">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#FAFAF7] border-b border-[#E8E8E3]">
        <img
          src={thumbnail}
          alt={title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#172033]/50 via-transparent to-transparent" />

        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
          <span className="px-2.5 py-1 rounded-lg bg-white/95 text-xs font-medium text-[#172033] border border-[#E8E8E3]">
            {difficulty}
          </span>
          {matchScore !== null ? (
            <span className="px-2.5 py-1 rounded-lg bg-[#F5C542] text-[#172033] text-xs font-semibold flex items-center gap-1 border border-[#E7B732]">
              <Sparkles className="w-3 h-3" /> {matchScore}%
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-lg bg-[#FFF9E8] text-xs font-medium text-[#172033] border border-[#F3E2AE]">
              {category}
            </span>
          )}
        </div>

        <div className="absolute bottom-2.5 left-3 text-xs font-medium text-[#172033] flex items-center gap-1.5 bg-white/95 px-2.5 py-1 rounded-lg border border-[#E8E8E3]">
          <Layers className="w-3.5 h-3.5 text-[#C98A09]" />
          <span>{skillsCount} Skills</span>
        </div>
      </div>

      <div className="p-5 flex flex-col justify-between flex-1 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-[#172033] group-hover:text-[#C98A09] transition-colors line-clamp-1">
            {title}
          </h3>
          <p className="text-sm text-[#687386] mt-1 line-clamp-1">{category}</p>
        </div>

        <div className="pt-3 border-t border-[#E8E8E3] flex items-center justify-between">
          <span className="text-sm font-medium text-[#172033] group-hover:text-[#C98A09] flex items-center gap-1.5 transition-colors">
            Inspect role details
            <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </span>
        </div>
      </div>
    </div>
  )

  if (onSelect) {
    return (
      <button
        type="button"
        onClick={() => onSelect(slug)}
        className="text-left w-full h-full"
      >
        {cardContent}
      </button>
    )
  }

  return (
    <Link to={`/dashboard/explore-careers?role=${slug}`} className="block w-full h-full">
      {cardContent}
    </Link>
  )
}
