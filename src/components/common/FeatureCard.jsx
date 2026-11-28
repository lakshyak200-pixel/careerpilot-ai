import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'

export default function FeatureCard({
  icon: Icon,
  title,
  description,
  category = 'Module',
  link = '/dashboard',
  buttonText = 'Open Workspace',
}) {
  return (
    <div className="group cosmic-surface cosmic-surface-interactive p-6 flex flex-col justify-between">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="w-11 h-11 rounded-xl bg-[var(--ui-bg)] border border-[var(--border-strong)] flex items-center justify-center text-[var(--accent-primary)] group-hover:border-[var(--accent-secondary)] group-hover:text-[var(--accent-secondary)] transition-colors">
            <Icon className="w-5 h-5" />
          </div>
          <span className="text-xs font-medium text-[var(--text-muted)]">{category}</span>
        </div>

        <div>
          <h3 className="type-card-title text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors">
            {title}
          </h3>
          <p className="type-supporting text-[var(--text-secondary)] mt-2 leading-relaxed">{description}</p>
        </div>
      </div>

      <div className="pt-4 mt-5 border-t border-[var(--border-subtle)]">
        <Link
          to={link}
          className="text-[15px] font-medium text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] flex items-center justify-between transition-colors"
        >
          <span>{buttonText}</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>
    </div>
  )
}
