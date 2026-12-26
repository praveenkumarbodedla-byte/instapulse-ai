import { useCallback } from 'react'

/**
 * Layer 1 — Liquid Glass / Refractive UI container.
 * Updates CSS custom properties (--mouse-x, --mouse-y) for a subtle cursor-tracking specular sheen.
 */
export default function LiquidGlassCard({ children, className = '', as: Tag = 'div', ...props }) {
  const handleMouseMove = useCallback((e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`)
    e.currentTarget.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`)
    e.currentTarget.style.setProperty('--sheen-opacity', '1')
  }, [])

  const handleMouseLeave = useCallback((e) => {
    e.currentTarget.style.setProperty('--sheen-opacity', '0')
  }, [])

  return (
    <Tag
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`liquid-glass ${className}`}
      {...props}
    >
      {children}
    </Tag>
  )
}
