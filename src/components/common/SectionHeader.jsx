import { Sparkles } from 'lucide-react'

export default function SectionHeader({
  badge,
  title,
  subtitle,
  action,
  icon: Icon = Sparkles,
  align = 'left',
}) {
  const isCenter = align === 'center'

  return (
    <div
      className={`flex flex-col ${
        isCenter ? 'items-center text-center' : 'sm:flex-row sm:items-end justify-between'
      } gap-4 mb-6`}
    >
      <div className={isCenter ? 'max-w-2xl' : 'max-w-2xl'}>
        {badge && (
          <div className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--accent-warm)] mb-2">
            <Icon className="w-3.5 h-3.5" />
            <span>{badge}</span>
          </div>
        )}
        <h2 className="type-section-title text-[var(--text-primary)] flex items-center gap-3">
          {!isCenter && (
            <span className="w-1 h-6 bg-gradient-to-b from-[#65c9e8] to-[#a78bfa] rounded-full inline-block shrink-0" />
          )}
          <span>{title}</span>
        </h2>
        {subtitle && (
          <p className="type-supporting text-[var(--text-secondary)] mt-2 leading-relaxed">{subtitle}</p>
        )}
      </div>

      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}
