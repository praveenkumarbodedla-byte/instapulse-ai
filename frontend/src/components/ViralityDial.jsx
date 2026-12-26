import { useId } from 'react'

/**
 * Layer 5 — Skeuomorphic Camera-Lens / VU-Meter Virality Dial
 * Features a brushed-metal bezel, precision tick marks, inner glass dome gloss,
 * and an illuminated prism arc reflecting the live 0–100 Virality / Caption Score.
 */
export default function ViralityDial({ score = 94, size = 138, label = 'VIRALITY' }) {
  const uid = useId().replace(/:/g, '')
  const clamped = Math.max(0, Math.min(100, Math.round(Number(score) || 0)))
  const radius = 40
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - clamped / 100)

  const ticks = Array.from({ length: 24 }, (_, i) => {
    const angle = (i * 15 - 90) * (Math.PI / 180)
    const major = i % 6 === 0
    const r1 = major ? 45.5 : 46.5
    const r2 = major ? 49 : 48.5
    return {
      x1: 50 + Math.cos(angle) * r1,
      y1: 50 + Math.sin(angle) * r1,
      x2: 50 + Math.cos(angle) * r2,
      y2: 50 + Math.sin(angle) * r2,
      major,
    }
  })

  return (
    <div
      style={{ width: size, height: size }}
      className="metal-bezel rounded-full p-2 relative flex items-center justify-center shrink-0"
    >
      <div className="w-full h-full rounded-full bg-[#090914] shadow-[inset_0_4px_12px_rgba(0,0,0,0.9)] relative flex items-center justify-center overflow-hidden">
        <svg viewBox="0 0 100 100" className="w-full h-full">
          <defs>
            <linearGradient id={`dial-grad-${uid}`} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#F59E0B" />
              <stop offset="48%" stopColor="#EC4899" />
              <stop offset="100%" stopColor="#7C3AED" />
            </linearGradient>
            <filter id={`dial-glow-${uid}`} x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="2.1" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Calibrated Bezel Ticks */}
          {ticks.map((t, i) => (
            <line
              key={i}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke={t.major ? 'rgba(248,250,252,0.55)' : 'rgba(148,163,184,0.28)'}
              strokeWidth={t.major ? 1.4 : 0.85}
              strokeLinecap="round"
            />
          ))}

          {/* Recessed Track */}
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="6.5"
          />

          {/* Illuminated Prism Arc */}
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke={`url(#dial-grad-${uid})`}
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            transform="rotate(-90 50 50)"
            filter={`url(#dial-glow-${uid})`}
            style={{ transition: 'stroke-dashoffset 0.9s cubic-bezier(0.16, 1, 0.3, 1)' }}
          />
        </svg>

        {/* Glass Lens Gloss */}
        <div
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{
            background:
              'linear-gradient(155deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.02) 38%, transparent 55%)',
          }}
        />

        {/* Digital Hardware Readout */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-tabular text-2xl font-bold text-[#F8FAFC] leading-none">
            {clamped}
          </span>
          <span className="text-[8px] font-bold tracking-[0.16em] text-[#94A3B8] mt-1">
            {label}
          </span>
        </div>
      </div>
    </div>
  )
}
