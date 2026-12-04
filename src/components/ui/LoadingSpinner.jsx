import BrandLogo from '../common/BrandLogo'

export default function LoadingSpinner({
  fullScreen = true,
  label = 'Loading workspace...',
  sublabel = 'CareerPilot AI',
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={`flex items-center justify-center bg-[#FAFAF7] text-[#172033] ${
        fullScreen ? 'min-h-screen w-full px-4' : 'min-h-[240px] w-full rounded-2xl p-8'
      }`}
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="relative flex h-16 w-16 items-center justify-center">
          <div className="absolute inset-0 rounded-full border-2 border-[#E8E8E3]" />
          <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-[#F5C542] border-r-[#172033]" />
          <BrandLogo compact />
        </div>

        <div className="space-y-1">
          <p className="text-base font-semibold text-[#172033]">{label}</p>
          {sublabel && <p className="text-xs text-[#687386]">{sublabel}</p>}
        </div>
      </div>
    </div>
  )
}
