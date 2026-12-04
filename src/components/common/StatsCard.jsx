import { TrendingUp } from 'lucide-react'

const ACCENT_MAP = {
  cyan: {
    card: 'bg-[#EAF2FF] border-[#D6E4FF]',
    icon: 'bg-white text-[#2563EB] border-[#D6E4FF]',
    pill: 'bg-white text-[#1D4ED8] border-[#D6E4FF]',
  },
  emerald: {
    card: 'bg-[#E8F5EC] border-[#CBEAD5]',
    icon: 'bg-white text-[#16794C] border-[#CBEAD5]',
    pill: 'bg-white text-[#16794C] border-[#CBEAD5]',
  },
  violet: {
    card: 'bg-[#F3EEFF] border-[#E2D6FF]',
    icon: 'bg-white text-[#5B3CC4] border-[#E2D6FF]',
    pill: 'bg-white text-[#5B3CC4] border-[#E2D6FF]',
  },
  amber: {
    card: 'bg-[#FFF9E8] border-[#F3E2AE]',
    icon: 'bg-white text-[#B47808] border-[#F3E2AE]',
    pill: 'bg-[#FFF0B8] text-[#172033] border-[#F5C542]',
  },
}

export default function StatsCard({
  icon: Icon,
  title,
  value,
  subtext,
  trend = null,
  highlight = false,
  accent = 'cyan',
}) {
  const theme = highlight ? ACCENT_MAP.amber : ACCENT_MAP[accent] || ACCENT_MAP.cyan

  return (
    <div
      className={`rounded-2xl border p-5 transition-all duration-150 hover:-translate-y-0.5 ${theme.card}`}
    >
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div
          className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${theme.icon}`}
        >
          <Icon className="w-5 h-5" />
        </div>
        {trend && (
          <span
            className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-xs font-semibold border px-2.5 py-0.5 rounded-full ${theme.pill}`}
          >
            <TrendingUp className="w-3 h-3 shrink-0" /> {trend}
          </span>
        )}
      </div>

      <div className="mt-4">
        <span className="text-2xl sm:text-[28px] font-bold text-[#172033] tracking-tight block leading-none">
          {value}
        </span>
        <h4 className="text-sm font-semibold text-[#172033] mt-2">{title}</h4>
        {subtext && (
          <p className="text-xs text-[#687386] mt-1 line-clamp-1">{subtext}</p>
        )}
      </div>
    </div>
  )
}
