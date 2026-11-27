export default function CosmicCore({ size = 'hero', className = '' }) {
  const isHero = size === 'hero'

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none relative flex items-center justify-center select-none ${
        isHero ? 'h-72 w-72 sm:h-88 sm:w-88' : 'h-48 w-48'
      } ${className}`}
    >
      {/* Atmospheric Cyan-Blue Planetary Halo */}
      <div
        className="absolute inset-0 rounded-full blur-3xl opacity-85"
        style={{
          background:
            'radial-gradient(circle, rgba(57, 197, 255, 0.26) 0%, rgba(65, 105, 255, 0.16) 44%, rgba(105, 87, 232, 0.1) 68%, transparent 80%)',
        }}
      />

      {/* Outer Dashed Orbital Track */}
      <div className="absolute inset-3 rounded-full border border-dashed border-[#55D6FF]/28">
        <span
          className="absolute -top-1 left-1/2 -translate-x-1/2 h-2 w-2 rounded-full bg-[#55D6FF]"
          style={{ boxShadow: '0 0 12px rgba(85, 214, 255, 0.85)' }}
        />
      </div>

      {/* Mid Precision Orbit Track */}
      <div className="absolute inset-10 rounded-full border border-[#4BADFF]/28">
        <span
          className="absolute top-1/2 -right-1 -translate-y-1/2 h-2.5 w-2.5 rounded-full bg-[#39C5FF]"
          style={{ boxShadow: '0 0 12px rgba(57, 197, 255, 0.85)' }}
        />
        <span
          className="absolute bottom-2 left-4 h-1.5 w-1.5 rounded-full bg-[#8174FF]"
          style={{ boxShadow: '0 0 10px rgba(129, 116, 255, 0.85)' }}
        />
      </div>

      {/* Inner Horizon Shell */}
      <div className="absolute inset-16 sm:inset-20 rounded-full border border-[#55D6FF]/22 bg-[#08142A]/65 backdrop-blur-sm" />

      {/* Earth Horizon Atmospheric Sphere */}
      <div
        className={`relative rounded-full ${isHero ? 'h-24 w-24 sm:h-28 sm:w-28' : 'h-16 w-16'}`}
        style={{
          background:
            'radial-gradient(circle at 34% 28%, #BEEFFF 0%, #55D6FF 24%, #347DFF 54%, #6957E8 80%, #050B1B 100%)',
          boxShadow:
            '0 0 46px rgba(57, 197, 255, 0.42), 0 0 80px rgba(105, 87, 232, 0.22), inset 0 0 22px rgba(190, 239, 255, 0.35)',
        }}
      >
        <div
          className="absolute inset-1.5 rounded-full opacity-60"
          style={{
            background:
              'radial-gradient(circle at 28% 24%, rgba(244, 247, 255, 0.65) 0%, transparent 52%)',
          }}
        />
      </div>
    </div>
  )
}
