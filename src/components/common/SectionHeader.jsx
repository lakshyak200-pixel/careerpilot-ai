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
      <div className="max-w-2xl">
        {badge && (
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B47808] bg-[#FFF9E8] border border-[#F3E2AE] px-2.5 py-1 rounded-full mb-2.5">
            <Icon className="w-3.5 h-3.5" />
            <span>{badge}</span>
          </div>
        )}
        <h2 className="type-section-title text-[#172033] flex items-center gap-2.5">
          {!isCenter && (
            <span className="w-1 h-6 bg-[#F5C542] rounded-full inline-block shrink-0" />
          )}
          <span>{title}</span>
        </h2>
        {subtitle && (
          <p className="type-supporting mt-1.5">{subtitle}</p>
        )}
      </div>

      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}
