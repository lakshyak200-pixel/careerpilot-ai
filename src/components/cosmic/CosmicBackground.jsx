/**
 * CareerPilot AI — Exact Earth Horizon Cosmic Background
 *
 * Uses the cleaned Earth horizon starfield photograph/artwork positioned as a calm,
 * full-bleed backdrop across auth, public, and workspace routes.
 * Includes restrained star-glint accents and an optional subtle workspace dimmer.
 */

const SKY_TWINKLE_POINTS = [
  { top: '9%', left: '14%', size: 2, delay: '0s', duration: '5.2s' },
  { top: '16%', left: '72%', size: 2, delay: '1.8s', duration: '6.1s' },
  { top: '24%', left: '29%', size: 1.5, delay: '3.1s', duration: '5.6s' },
  { top: '12%', left: '88%', size: 2, delay: '2.4s', duration: '6.6s' },
  { top: '31%', left: '8%', size: 1.5, delay: '0.9s', duration: '5.8s' },
  { top: '27%', left: '84%', size: 1.5, delay: '4.0s', duration: '6.4s' },
]

export default function CosmicBackground({ variant = 'hero' }) {
  const isWorkspace = variant === 'workspace'

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden z-0 bg-[#020817] select-none"
    >
      {/* Full-bleed Earth horizon starfield artwork */}
      <img
        src="/images/careerpilot-earth-background.jpg"
        alt=""
        decoding="async"
        className={`absolute inset-0 w-full h-full object-cover object-center ${
          isWorkspace ? 'opacity-72' : 'opacity-100'
        }`}
      />

      {/* Subtle nocturnal depth & contrast veil for readable foreground glass */}
      <div
        className="absolute inset-0"
        style={{
          background: isWorkspace
            ? 'linear-gradient(180deg, rgba(2, 8, 23, 0.72) 0%, rgba(5, 11, 27, 0.58) 48%, rgba(2, 8, 23, 0.80) 100%)'
            : 'radial-gradient(ellipse 100% 90% at 50% 45%, rgba(2, 8, 23, 0.04) 35%, rgba(2, 8, 23, 0.42) 100%)',
        }}
      />

      {/* Subtle twinkling star glints in upper night sky */}
      {!isWorkspace && (
        <div className="absolute inset-0">
          {SKY_TWINKLE_POINTS.map((star, idx) => (
            <span
              key={idx}
              className="absolute rounded-full bg-[#dff4ff] animate-star-twinkle"
              style={{
                top: star.top,
                left: star.left,
                width: `${star.size}px`,
                height: `${star.size}px`,
                animationDelay: star.delay,
                animationDuration: star.duration,
                boxShadow: '0 0 8px rgba(85, 214, 255, 0.85)',
              }}
            />
          ))}
        </div>
      )}
    </div>
  )
}
