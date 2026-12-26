import { useId } from 'react'

/**
 * Layer 5 — Skeuomorphic Camera-Aperture & Virality Dial
 * Brushed dark-titanium bezel, 36 precision tick marks, subtle aperture blades,
 * and glowing Amber -> Coral -> Electric Cyan LED ring.
 */
export default function ViralityDial({
  score = 94,
  size = 148,
  label = 'VIRALITY',
  variant = 'solar',
}) {
  const uid = useId().replace(/:/g, '')
  const clamped = Math.max(0, Math.min(100, Math.round(Number(score) || 0)))
  const radius = 38.5
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - clamped / 100)
  const isInstagram = variant === 'instagram'

  const ticks = Array.from({ length: 36 }, (_, i) => {
    const angle = (i * 10 - 90) * (Math.PI / 180)
    const major = i % 9 === 0
    const mid = i % 3 === 0
    const r1 = major ? 44 : mid ? 45.2 : 46.2
    const r2 = major ? 49 : 48.2
    return {
      x1: 50 + Math.cos(angle) * r1,
      y1: 50 + Math.sin(angle) * r1,
      x2: 50 + Math.cos(angle) * r2,
      y2: 50 + Math.sin(angle) * r2,
      major,
      mid,
    }
  })

  // Subtle camera-aperture blade lines around center lens
  const blades = Array.from({ length: 6 }, (_, i) => {
    const a1 = (i * 60) * (Math.PI / 180)
    const a2 = (i * 60 + 75) * (Math.PI / 180)
    return {
      x1: 50 + Math.cos(a1) * 26,
      y1: 50 + Math.sin(a1) * 26,
      x2: 50 + Math.cos(a2) * 32,
      y2: 50 + Math.sin(a2) * 32,
    }
  })

  return (
    <div
      style={{ width: size, height: size }}
      className="titanium-bezel rounded-full p-2.5 relative flex items-center justify-center shrink-0"
    >
      <div className="w-full h-full rounded-full bg-[#06070D] shadow-[inset_0_5px_14px_rgba(0,0,0,0.95)] relative flex items-center justify-center overflow-hidden">
        <svg viewBox="0 0 100 100" className="w-full h-full">
          <defs>
            <linearGradient id={`vd-grad-${uid}`} x1="0%" y1="100%" x2="100%" y2="0%">
              {isInstagram ? (
                <>
                  <stop offset="0%" stopColor="#F58529" />
                  <stop offset="35%" stopColor="#DD2A7B" />
                  <stop offset="72%" stopColor="#8134AF" />
                  <stop offset="100%" stopColor="#515BD4" />
                </>
              ) : (
                <>
                  <stop offset="0%" stopColor="#FF5E3A" />
                  <stop offset="48%" stopColor="#FFD166" />
                  <stop offset="100%" stopColor="#00F5D4" />
                </>
              )}
            </linearGradient>
            <filter id={`vd-glow-${uid}`} x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="2.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* 36 Precision Bezel Ticks */}
          {ticks.map((t, i) => (
            <line
              key={i}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke={
                t.major
                  ? isInstagram
                    ? 'rgba(245,133,41,0.85)'
                    : 'rgba(0,245,212,0.85)'
                  : t.mid
                  ? 'rgba(248,250,252,0.45)'
                  : 'rgba(248,250,252,0.2)'
              }
              strokeWidth={t.major ? 1.35 : 0.75}
              strokeLinecap="round"
            />
          ))}

          {/* Camera Aperture Blades */}
          {blades.map((b, i) => (
            <line
              key={i}
              x1={b.x1}
              y1={b.y1}
              x2={b.x2}
              y2={b.y2}
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="0.9"
            />
          ))}

          {/* Recessed LED Track */}
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.07)"
            strokeWidth="5.5"
          />

          {/* Glowing Solar-Coral -> Gold -> Bioluminescent Cyan Ring */}
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke={`url(#vd-grad-${uid})`}
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            transform="rotate(-90 50 50)"
            filter={`url(#vd-glow-${uid})`}
            style={{ transition: 'stroke-dashoffset 0.9s cubic-bezier(0.16, 1, 0.3, 1)' }}
          />
        </svg>

        {/* Convex Lens Reflection */}
        <div
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{
            background:
              'linear-gradient(155deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.02) 38%, transparent 56%)',
          }}
        />

        {/* Digital Telemetry Readout */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-tabular text-2xl sm:text-3xl font-bold text-[#F8FAFC] leading-none">
            {clamped}
          </span>
          <span
            className={`font-tabular text-[8px] font-bold tracking-[0.18em] mt-1 ${
              isInstagram ? 'text-[#F58529]' : 'text-[#00F5D4]'
            }`}
          >
            {label}
          </span>
        </div>
      </div>
    </div>
  )
}
