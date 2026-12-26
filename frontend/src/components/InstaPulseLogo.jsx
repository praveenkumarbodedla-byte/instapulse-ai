/**
 * Acid-lime pulse zigzag brand mark + crisp white InstaPulse wordmark.
 */
export default function InstaPulseLogo({ size = 'md', className = '' }) {
  const iconClass = size === 'sm' ? 'w-6 h-4' : size === 'lg' ? 'w-9 h-6' : 'w-7 h-5'
  const textClass =
    size === 'sm'
      ? 'text-base font-bold tracking-tight text-[#F5F5F5]'
      : size === 'lg'
      ? 'text-2xl font-bold tracking-tight text-[#F5F5F5]'
      : 'text-lg font-bold tracking-tight text-[#F5F5F5]'

  return (
    <div className={`inline-flex items-center gap-2 select-none ${className}`}>
      <svg
        viewBox="0 0 36 22"
        className={`${iconClass} shrink-0`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <polyline
          points="2,16 10,6 14,17 22,4 26,15 34,6"
          stroke="#C9FF1E"
          strokeWidth="3.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className={textClass}>InstaPulse</span>
    </div>
  )
}
