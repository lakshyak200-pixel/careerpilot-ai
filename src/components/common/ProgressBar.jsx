export default function ProgressBar({
  value = 0,
  max = 100,
  label = null,
  showPercentage = true,
  height = 'h-2.5',
  color = 'bg-gradient-to-r from-[#4bb5d6] via-[#5c6be0] to-[#a78bfa]',
}) {
  const percentage = Math.min(100, Math.max(0, Math.round((value / max) * 100)))

  return (
    <div className="w-full space-y-2">
      {(label || showPercentage) && (
        <div className="flex justify-between items-center text-sm">
          {label && <span className="font-medium text-[var(--text-secondary)]">{label}</span>}
          {showPercentage && (
            <span className="font-semibold text-[var(--text-primary)] font-mono tabular-nums">
              {percentage}%
            </span>
          )}
        </div>
      )}
      <div
        className={`w-full ${height} bg-[var(--ui-bg)] border border-[var(--border-subtle)] rounded-full overflow-hidden`}
      >
        <div
          className={`h-full ${color} rounded-full transition-all duration-700 ease-out`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  )
}
