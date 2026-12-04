export function LoadingSkeleton({ count = 4, className = 'h-40' }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className={`${className} bg-white border border-[#E8E8E3] rounded-2xl animate-pulse p-5 space-y-3`}
        >
          <div className="h-4 bg-[#FAFAF7] rounded w-3/4" />
          <div className="h-3 bg-[#FAFAF7] rounded w-1/2" />
          <div className="h-16 bg-[#FAFAF7] rounded w-full" />
        </div>
      ))}
    </div>
  )
}

export function EmptyState({
  icon: Icon,
  title = 'No records found',
  description = 'Try adjusting your search filters or start a new activity.',
  action = null,
}) {
  return (
    <div className="cp-card w-full p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
      <div className="flex items-start gap-4 min-w-0">
        {Icon && (
          <div className="w-12 h-12 rounded-2xl bg-[#FFF9E8] border border-[#F3E2AE] flex items-center justify-center text-[#C98A09] shrink-0">
            <Icon className="w-6 h-6" />
          </div>
        )}
        <div className="space-y-1 min-w-0">
          <h3 className="text-base font-semibold text-[#172033]">{title}</h3>
          <p className="text-sm text-[#687386] leading-relaxed">{description}</p>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}
