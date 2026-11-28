import { TrendingUp } from 'lucide-react'

const ACCENT_MAP = {
  cyan: {
    card: 'border-[rgba(92,212,245,0.22)] bg-[linear-gradient(165deg,rgba(20,35,52,0.92)_0%,rgba(19,25,36,0.94)_100%)]',
    icon: 'bg-[rgba(92,212,245,0.14)] border-[rgba(92,212,245,0.32)] text-[#5cd4f5]',
    pill: 'bg-[rgba(92,212,245,0.12)] border-[rgba(92,212,245,0.28)] text-[#7ee0fa]',
  },
  emerald: {
    card: 'border-[rgba(74,222,154,0.22)] bg-[linear-gradient(165deg,rgba(19,36,34,0.92)_0%,rgba(19,25,36,0.94)_100%)]',
    icon: 'bg-[rgba(74,222,154,0.14)] border-[rgba(74,222,154,0.32)] text-[#4ade9a]',
    pill: 'bg-[rgba(74,222,154,0.12)] border-[rgba(74,222,154,0.28)] text-[#4ade9a]',
  },
  violet: {
    card: 'border-[rgba(167,139,250,0.22)] bg-[linear-gradient(165deg,rgba(28,27,50,0.92)_0%,rgba(19,25,36,0.94)_100%)]',
    icon: 'bg-[rgba(167,139,250,0.14)] border-[rgba(167,139,250,0.32)] text-[#a78bfa]',
    pill: 'bg-[rgba(167,139,250,0.12)] border-[rgba(167,139,250,0.28)] text-[#c4b5fd]',
  },
  amber: {
    card: 'border-[rgba(240,190,110,0.24)] bg-[linear-gradient(165deg,rgba(36,30,22,0.92)_0%,rgba(19,25,36,0.94)_100%)]',
    icon: 'bg-[rgba(240,190,110,0.14)] border-[rgba(240,190,110,0.32)] text-[#f0be6e]',
    pill: 'bg-[rgba(240,190,110,0.12)] border-[rgba(240,190,110,0.28)] text-[#f0be6e]',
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
  const theme = ACCENT_MAP[accent] || ACCENT_MAP.cyan

  return (
    <div
      className={`rounded-2xl border p-5 backdrop-blur-md shadow-[0_12px_32px_rgba(0,0,0,0.28)] transition-all duration-200 ${
        theme.card
      } ${highlight ? 'ring-1 ring-[rgba(92,212,245,0.25)]' : 'hover:border-[rgba(226,232,240,0.28)]'}`}
    >
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div
          className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${theme.icon}`}
        >
          <Icon className="w-5 h-5" />
        </div>
        {trend && (
          <span
            className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 text-[13px] font-medium border px-2.5 py-0.5 rounded-full ${theme.pill}`}
          >
            <TrendingUp className="w-3.5 h-3.5 shrink-0" /> {trend}
          </span>
        )}
      </div>

      <div className="mt-3.5">
        <span className="type-metric text-[var(--text-primary)] block">{value}</span>
        <h4 className="text-base font-semibold text-[var(--text-primary)] mt-1.5">{title}</h4>
        {subtext && (
          <p className="text-[15px] text-[var(--text-secondary)] mt-1 line-clamp-1">{subtext}</p>
        )}
      </div>
    </div>
  )
}
