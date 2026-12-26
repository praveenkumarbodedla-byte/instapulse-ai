import { useId } from 'react'

/**
 * Reusable InstaPulse Studio brand mark harmonized with the Prism palette.
 */
export default function InstaPulseLogo({ size = 'md', stacked = false, className = '' }) {
  const uid = useId().replace(/:/g, '')
  const gradId = `ig-logo-grad-${uid}`
  const glowId = `ig-pulse-glow-${uid}`

  const iconSize = size === 'lg' ? 48 : size === 'sm' ? 30 : 36
  const wordmarkClass =
    size === 'lg'
      ? 'font-display text-2xl sm:text-3xl font-extrabold text-[#F8FAFC]'
      : size === 'sm'
      ? 'font-display text-sm font-bold text-[#F8FAFC]'
      : 'font-display text-base font-bold text-[#F8FAFC]'

  return (
    <div
      className={`inline-flex ${
        stacked ? 'flex-col items-center gap-2.5' : 'items-center gap-2.5'
      } select-none ${className}`}
    >
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 drop-shadow-[0_4px_14px_rgba(236,72,153,0.35)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="48%" stopColor="#EC4899" />
            <stop offset="100%" stopColor="#7C3AED" />
          </linearGradient>
          <filter id={glowId} x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="1.15" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <rect x="0" y="0" width="40" height="40" rx="10" fill={`url(#${gradId})`} />
        <rect
          x="6.25"
          y="6.25"
          width="27.5"
          height="27.5"
          rx="7.5"
          stroke="#FFFFFF"
          strokeWidth="2.35"
        />
        <circle cx="28.1" cy="11.9" r="1.75" fill="#FFFFFF" />
        <circle
          cx="20"
          cy="20"
          r="6.2"
          stroke="#FFFFFF"
          strokeWidth="1.65"
          strokeOpacity="0.48"
        />
        <polyline
          points="10.2,20 14.8,20 17.3,13.8 20.9,26.2 23.6,17.2 25.4,20 29.8,20"
          stroke="#FFFFFF"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter={`url(#${glowId})`}
        />
      </svg>

      <div className="flex items-center gap-2">
        <span className={wordmarkClass}>InstaPulse</span>
        <span className="text-[9px] font-bold tracking-[0.1em] uppercase px-2 py-0.5 rounded-full bg-white/15 border border-white/20 text-[#F8FAFC]">
          Studio
        </span>
      </div>
    </div>
  )
}
