export default function ProgressBar({
  value = 0,
  max = 100,
  label = null,
  showPercentage = true,
  height = 'h-2.5',
  color = 'bg-[#F5C542]',
}) {
  const percentage = Math.min(100, Math.max(0, Math.round((value / max) * 100)))

  return (
    <div className="w-full space-y-1.5">
      {(label || showPercentage) && (
        <div className="flex justify-between items-center text-sm">
          {label && <span className="font-medium text-[#687386]">{label}</span>}
          {showPercentage && (
            <span className="font-semibold text-[#172033] tabular-nums">
              {percentage}%
            </span>
          )}
        </div>
      )}
      <div
        className={`w-full ${height} bg-[#FAFAF7] border border-[#E8E8E3] rounded-full overflow-hidden`}
      >
        <div
          className={`h-full ${color} rounded-full transition-all duration-500 ease-out`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  )
}
