import { CheckCircle2, AlertCircle, XCircle } from 'lucide-react'

export default function SkillBadge({
  name,
  status = 'matched', // 'matched' | 'missing' | 'preferred' | 'in_progress'
  matchType = null,
  onClick = null,
}) {
  const getStyle = () => {
    switch (status) {
      case 'matched':
        return 'bg-[rgba(85,198,154,0.12)] border-[rgba(85,198,154,0.32)] text-[#55c69a] hover:border-[#55c69a]'
      case 'missing':
        return 'bg-[rgba(228,126,130,0.12)] border-[rgba(228,126,130,0.32)] text-[#e47e82] hover:border-[#e47e82]'
      case 'preferred':
        return 'bg-[rgba(230,184,106,0.12)] border-[rgba(230,184,106,0.32)] text-[#e6b86a] hover:border-[#e6b86a]'
      case 'in_progress':
        return 'bg-[rgba(101,201,232,0.12)] border-[rgba(101,201,232,0.32)] text-[#65c9e8] hover:border-[#65c9e8]'
      default:
        return 'bg-[var(--ui-surface-raised)] border-[var(--border-strong)] text-[var(--text-secondary)]'
    }
  }

  const getIcon = () => {
    switch (status) {
      case 'matched':
        return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
      case 'missing':
        return <XCircle className="w-3.5 h-3.5 text-red-400" />
      default:
        return null
    }
  }

  const Tag = onClick ? 'button' : 'div'

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${getStyle()} ${
        onClick ? 'cursor-pointer' : ''
      }`}
    >
      {getIcon()}
      <span>{name}</span>
      {matchType && (
        <span className="text-[10px] opacity-70 font-mono lowercase">[{matchType}]</span>
      )}
    </Tag>
  )
}

