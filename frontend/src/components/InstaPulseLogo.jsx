import { useId } from 'react'

/**
 * Reusable InstaPulse AI brand mark:
 * Authentic 5-stop Instagram gradient camera squircle with a crisp inner border,
 * top-right flash dot, subtle lens halo, and glowing pulse/heartbeat waveform.
 */
export default function InstaPulseLogo({ size = 'md', stacked = false, className = '' }) {
  const uid = useId().replace(/:/g, '')
  const gradId = `ig-logo-grad-${uid}`
  const glowId = `ig-pulse-glow-${uid}`

  const iconSize = size === 'lg' ? 56 : size === 'sm' ? 32 : 38
  const wordmarkClass =
    size === 'lg'
      ? 'text-3xl sm:text-4xl font-extrabold tracking-tight text-[#F5F5F5]'
      : size === 'sm'
      ? 'text-sm font-bold tracking-tight text-[#F5F5F5]'
      : 'text-base font-bold tracking-tight text-[#F5F5F5]'

  const badgeClass =
    size === 'lg'
      ? 'text-[10px] font-bold tracking-[0.12em] uppercase px-2.5 py-1 rounded-full ig-gradient-bg text-white shadow-md shadow-[#dc2743]/25'
      : 'text-[9px] font-bold tracking-[0.09em] uppercase px-1.5 py-0.5 rounded-full ig-gradient-bg text-white leading-none'

  return (
    <div
      className={`inline-flex ${
        stacked ? 'flex-col items-center gap-3' : 'items-center gap-2.5'
      } select-none ${className}`}
    >
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 drop-shadow-[0_4px_14px_rgba(220,39,67,0.32)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#f09433" />
            <stop offset="25%" stopColor="#e6683c" />
            <stop offset="50%" stopColor="#dc2743" />
            <stop offset="75%" stopColor="#cc2366" />
            <stop offset="100%" stopColor="#bc1888" />
          </linearGradient>
          <filter id={glowId} x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="1.15" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Rounded-square Instagram camera squircle */}
        <rect x="0" y="0" width="40" height="40" rx="10" fill={`url(#${gradId})`} />

        {/* Crisp white inner rounded camera border */}
        <rect
          x="6.25"
          y="6.25"
          width="27.5"
          height="27.5"
          rx="7.5"
          stroke="#FFFFFF"
          strokeWidth="2.35"
        />

        {/* Signature top-right flash dot */}
        <circle cx="28.1" cy="11.9" r="1.75" fill="#FFFFFF" />

        {/* Subtle center lens ring */}
        <circle
          cx="20"
          cy="20"
          r="6.2"
          stroke="#FFFFFF"
          strokeWidth="1.65"
          strokeOpacity="0.48"
        />

        {/* Glowing pulse / heartbeat analytics waveform cutting cleanly through the lens */}
        <polyline
          points="10.2,20 14.8,20 17.3,13.8 20.9,26.2 23.6,17.2 25.4,20 29.8,20"
          stroke="#FFFFFF"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter={`url(#${glowId})`}
        />
      </svg>

      <div className={`flex items-center ${stacked ? 'gap-2.5' : 'gap-2'}`}>
        <span className={wordmarkClass}>InstaPulse</span>
        <span className={badgeClass}>AI Studio</span>
      </div>
    </div>
  )
}
