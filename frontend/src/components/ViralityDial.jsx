import { useId } from 'react'

/**
 * Calibrated Virality Dial supporting unified acid-lime studio mode.
 */
export default function ViralityDial({ score = 94, size = 140, label = 'SCORE' }) {
  const uid = useId().replace(/:/g, '')
  const clamped = Math.max(0, Math.min(100, Math.round(Number(score) || 0)))
  const radius = 38.5
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - clamped / 100)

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

  return (
    <div
      style={{ width: size, height: size }}
      className="rounded-full bg-[#151715] border border-white/15 p-2 shadow-[inset_0_1px_1px_rgba(255,255,255,0.16),0_14px_30px_rgba(0,0,0,0.85)] relative flex items-center justify-center shrink-0"
    >
      <div className="w-full h-full rounded-full bg-[#070807] shadow-[inset_0_4px_12px_rgba(0,0,0,0.95)] relative flex items-center justify-center overflow-hidden">
        <svg viewBox="0 0 100 100" className="w-full h-full">
          <defs>
            <filter id={`lime-glow-${uid}`} x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="1.8" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {ticks.map((t, i) => (
            <line
              key={i}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke={
                t.major
                  ? '#C9FF1E'
                  : t.mid
                  ? 'rgba(245,245,245,0.38)'
                  : 'rgba(245,245,245,0.16)'
              }
              strokeWidth={t.major ? 1.4 : 0.75}
              strokeLinecap="round"
            />
          ))}

          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="5.5"
          />

          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="#C9FF1E"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            transform="rotate(-90 50 50)"
            filter={`url(#lime-glow-${uid})`}
            style={{ transition: 'stroke-dashoffset 0.85s cubic-bezier(0.16, 1, 0.3, 1)' }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-tabular text-2xl sm:text-3xl font-bold text-[#F5F5F5] leading-none">
            {clamped}
          </span>
          <span className="font-tabular text-[8px] font-bold tracking-[0.18em] text-[#C9FF1E] mt-1">
            {label}
          </span>
        </div>
      </div>
    </div>
  )
}
