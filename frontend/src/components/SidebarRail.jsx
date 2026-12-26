import { useEffect, useRef, useState } from 'react'
import {
  LayoutGrid,
  TrendingUp,
  Wand2,
  Settings,
  RefreshCw,
  LogOut,
} from 'lucide-react'

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', shortLabel: 'Overview', icon: LayoutGrid },
  { id: 'analytics', label: 'Growth Insights', shortLabel: 'Insights', icon: TrendingUp },
  { id: 'copilot', label: 'Caption Studio', shortLabel: 'Studio', icon: Wand2 },
]

export default function SidebarRail({
  activeView,
  onChangeView,
  profile,
  isRefreshing = false,
  onManualRefresh,
  onDisconnect,
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    if (!menuOpen) return
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false)
      }
    }
    const handleEsc = (e) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    window.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('keydown', handleEsc)
    }
  }, [menuOpen])

  const handleOpenSettings = () => setMenuOpen((v) => !v)

  return (
    <>
      {/* Desktop Slim Black Rail (76px) */}
      <aside
        className="hidden md:flex fixed inset-y-0 left-0 z-40 w-[76px] flex-col items-center justify-between py-5 bg-[#060708] border-r border-white/[0.08]"
        aria-label="Primary navigation"
      >
        <div className="flex flex-col items-center gap-6">
          {/* Brand mark only */}
          <button
            type="button"
            onClick={() => onChangeView('overview')}
            title="InstaPulse Overview"
            aria-label="InstaPulse Overview"
            className="ov-focus w-11 h-11 rounded-xl flex items-center justify-center hover:bg-white/[0.05] transition-colors cursor-pointer"
          >
            <svg
              viewBox="0 0 36 22"
              className="w-7 h-5"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <polyline
                points="2,16 10,6 14,17 22,4 26,15 34,6"
                stroke="#D4FF39"
                strokeWidth="3.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          {/* Subtle divider */}
          <div className="w-7 h-px bg-white/[0.08]" aria-hidden="true" />

          {/* Real destinations only (no Calendar) */}
          <nav className="flex flex-col items-center gap-3">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const isActive = activeView === id
              return (
                <div key={id} className="relative group">
                  <button
                    type="button"
                    onClick={() => onChangeView(id)}
                    aria-label={label}
                    aria-current={isActive ? 'page' : undefined}
                    className={`ov-focus w-11 h-11 rounded-[14px] flex items-center justify-center transition-all duration-200 cursor-pointer ${
                      isActive
                        ? 'bg-[#D4FF39] text-[#060708] shadow-[0_8px_24px_-8px_rgba(212,255,57,0.45)]'
                        : 'text-[#CDCDCF] hover:text-[#FAFBF6] hover:bg-white/[0.08]'
                    }`}
                  >
                    <Icon className="w-[21px] h-[21px]" strokeWidth={isActive ? 2.2 : 1.8} />
                  </button>
                  <span
                    role="tooltip"
                    className="ov-glass-panel pointer-events-none absolute left-14 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#FAFBF6] whitespace-nowrap opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 group-focus-within:opacity-100 group-focus-within:translate-x-0 transition-all duration-150 z-50"
                  >
                    {label}
                  </span>
                </div>
              )
            })}
          </nav>
        </div>

        {/* Bottom Settings / Account Popover */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={handleOpenSettings}
            title="Account & Settings"
            aria-label="Account & Settings"
            aria-expanded={menuOpen}
            className={`ov-focus w-11 h-11 rounded-[14px] flex items-center justify-center transition-colors cursor-pointer ${
              menuOpen
                ? 'bg-white/[0.12] text-[#FAFBF6]'
                : 'text-[#CDCDCF] hover:text-[#FAFBF6] hover:bg-white/[0.07]'
            }`}
          >
            <Settings className="w-[21px] h-[21px]" strokeWidth={1.8} />
          </button>

          {menuOpen && (
            <div className="ov-glass-panel absolute left-14 bottom-0 w-64 rounded-2xl p-3 shadow-[0_20px_50px_rgba(0,0,0,0.85)] z-50">
              <div className="px-2.5 py-2 border-b border-white/[0.08] mb-2">
                <div className="text-sm font-semibold text-[#FAFBF6] truncate">
                  @{profile?.username || 'instagram'}
                </div>
                <div className="text-xs text-[#CDCDCF] mt-0.5 tabular-nums">
                  {profile?.media_count !== null && profile?.media_count !== undefined
                    ? `${Number(profile.media_count).toLocaleString()} posts · `
                    : ''}
                  {Number(profile?.follower_count || 0).toLocaleString()} followers
                </div>
              </div>

              {onManualRefresh && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    onManualRefresh()
                  }}
                  disabled={isRefreshing}
                  className="ov-focus w-full min-h-[44px] px-3 rounded-xl flex items-center gap-2.5 text-sm text-[#FAFBF6] hover:bg-white/[0.07] transition-colors cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-4 h-4 text-[#D4FF39] ${isRefreshing ? 'animate-spin' : ''}`}
                  />
                  {isRefreshing ? 'Syncing…' : 'Sync latest posts'}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  onDisconnect?.()
                }}
                className="ov-focus w-full min-h-[44px] px-3 rounded-xl flex items-center gap-2.5 text-sm text-[#CDCDCF] hover:text-[#FAFBF6] hover:bg-white/[0.07] transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className="md:hidden fixed inset-x-0 bottom-0 z-40 h-16 bg-[#060708]/95 backdrop-blur-xl border-t border-white/[0.1] px-2 flex items-center justify-around"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.map(({ id, label, shortLabel, icon: Icon }) => {
          const isActive = activeView === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeView(id)}
              aria-label={label}
              aria-current={isActive ? 'page' : undefined}
              className={`ov-focus min-w-[64px] min-h-[44px] px-3 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                isActive ? 'text-[#D4FF39]' : 'text-[#CDCDCF]'
              }`}
            >
              <span
                className={`w-8 h-7 rounded-lg flex items-center justify-center transition-colors ${
                  isActive ? 'bg-[#D4FF39] text-[#060708]' : ''
                }`}
              >
                <Icon className="w-[18px] h-[18px]" strokeWidth={isActive ? 2.2 : 1.8} />
              </span>
              <span className="text-[10px] font-medium leading-none">{shortLabel}</span>
            </button>
          )
        })}

        {onManualRefresh && (
          <button
            type="button"
            onClick={onManualRefresh}
            disabled={isRefreshing}
            aria-label="Sync latest posts"
            className="ov-focus min-w-[64px] min-h-[44px] px-3 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[#CDCDCF] cursor-pointer disabled:opacity-50"
          >
            <span className="w-8 h-7 rounded-lg flex items-center justify-center">
              <RefreshCw
                className={`w-[18px] h-[18px] ${isRefreshing ? 'animate-spin text-[#D4FF39]' : ''}`}
              />
            </span>
            <span className="text-[10px] font-medium leading-none">Sync</span>
          </button>
        )}
      </nav>
    </>
  )
}
