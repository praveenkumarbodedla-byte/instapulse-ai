import { useId } from 'react'

/**
 * Solar-Prism brand mark: InstaPulse // Studio
 */
export default function InstaPulseLogo({ size = 'md', stacked = false, slash = false, className = '' }) {
  const uid = useId().replace(/:/g, '')
  const gradId = `sp-logo-grad-${uid}`

  const iconSize = size === 'lg' ? 42 : size === 'sm' ? 28 : 34

  return (
    <div
      className={`inline-flex ${
        stacked ? 'flex-col items-center gap-2' : 'items-center gap-2.5'
      } select-none ${className}`}
    >
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 drop-shadow-[0_4px_14px_rgba(0,245,212,0.32)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FF5E3A" />
            <stop offset="48%" stopColor="#FFD166" />
            <stop offset="100%" stopColor="#00F5D4" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="40" height="40" rx="10" fill={`url(#${gradId})`} />
        <rect
          x="6.25"
          y="6.25"
          width="27.5"
          height="27.5"
          rx="7.5"
          stroke="#05050A"
          strokeWidth="2.4"
        />
        <circle cx="28.1" cy="11.9" r="1.8" fill="#05050A" />
        <polyline
          points="10.2,20 14.8,20 17.3,13.8 20.9,26.2 23.6,17.2 25.4,20 29.8,20"
          stroke="#05050A"
          strokeWidth="2.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {slash ? (
        <span className="font-tabular text-xs font-bold tracking-[0.22em] text-[#F8FAFC]">
          INSTAPULSE <span className="text-[#00F5D4]">//</span> STUDIO
        </span>
      ) : (
        <span className="font-display text-sm sm:text-base font-extrabold text-[#F8FAFC]">
          InstaPulse
        </span>
      )}
    </div>
  )
}
