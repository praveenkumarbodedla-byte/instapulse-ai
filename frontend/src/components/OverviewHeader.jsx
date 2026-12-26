import { useEffect, useRef, useState } from 'react'
import { ChevronDown, RefreshCw, LogOut } from 'lucide-react'

const RANGE_OPTIONS = [
  { id: '30d', label: 'Last 30 days' },
  { id: '90d', label: 'Last 90 days' },
  { id: 'all', label: 'All time' },
]

export default function OverviewHeader({
  profile,
  viewLabel = 'Overview',
  showDateFilter = false,
  dateRange = '30d',
  onChangeDateRange,
  isRefreshing = false,
  onManualRefresh,
  onDisconnect,
  overlay = true,
}) {
  const [imgFailed, setImgFailed] = useState(false)
  const [rangeOpen, setRangeOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const rangeRef = useRef(null)
  const accountRef = useRef(null)

  useEffect(() => {
    setImgFailed(false)
  }, [profile?.ig_user_id, profile?.profile_picture_url])

  useEffect(() => {
    const onOutside = (e) => {
      if (rangeRef.current && !rangeRef.current.contains(e.target)) setRangeOpen(false)
      if (accountRef.current && !accountRef.current.contains(e.target)) setAccountOpen(false)
    }
    const onEsc = (e) => {
      if (e.key === 'Escape') {
        setRangeOpen(false)
        setAccountOpen(false)
      }
    }
    document.addEventListener('mousedown', onOutside)
    window.addEventListener('keydown', onEsc)
    return () => {
      document.removeEventListener('mousedown', onOutside)
      window.removeEventListener('keydown', onEsc)
    }
  }, [])

  const initials = String(profile?.username || 'IG')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 2)
    .toUpperCase() || 'IG'

  const activeRangeLabel = RANGE_OPTIONS.find((o) => o.id === dateRange)?.label || 'Last 30 days'

  return (
    <header
      className={
        overlay
          ? 'relative z-30 w-full flex items-center justify-between gap-2.5 sm:gap-3 px-4 sm:px-8 lg:px-12 pt-5 pb-3'
          : 'sticky top-0 z-30 w-full flex items-center justify-between gap-3 px-4 sm:px-8 lg:px-10 h-16 bg-[#060708]/90 backdrop-blur-xl border-b border-white/[0.08]'
      }
    >
      {/* Left: InstaPulse | View Label */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <span className="text-[17px] sm:text-[18px] font-bold tracking-[-0.02em] text-[#FAFBF6] whitespace-nowrap">
          InstaPulse
        </span>
        <span
          className={`h-4 w-px bg-white/25 shrink-0 ${showDateFilter ? 'hidden sm:block' : ''}`}
          aria-hidden="true"
        />
        <span
          className={`text-sm sm:text-[15px] font-normal text-[#CDCDCF] truncate ${
            showDateFilter ? 'hidden sm:inline' : ''
          }`}
        >
          {viewLabel}
        </span>
      </div>

      {/* Right: Optional Date Range Filter + Connected Avatar & Handle */}
      <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
        {showDateFilter && (
          <div className="relative" ref={rangeRef}>
            <button
              type="button"
              onClick={() => setRangeOpen((v) => !v)}
              aria-haspopup="listbox"
              aria-expanded={rangeOpen}
              className="ov-focus min-h-[38px] sm:min-h-[40px] px-3 sm:px-4 rounded-xl bg-[#0D0F12]/80 backdrop-blur-md border border-white/[0.16] hover:border-white/[0.3] text-xs sm:text-[13px] font-medium text-[#FAFBF6] inline-flex items-center gap-1.5 sm:gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{activeRangeLabel}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#CDCDCF] transition-transform ${
                  rangeOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {rangeOpen && (
              <div
                role="listbox"
                aria-label="Date range"
                className="absolute right-0 mt-2 w-44 rounded-xl bg-[#101214] border border-white/[0.14] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.85)] z-50"
              >
                {RANGE_OPTIONS.map((opt) => {
                  const selected = opt.id === dateRange
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        onChangeDateRange?.(opt.id)
                        setRangeOpen(false)
                      }}
                      className={`ov-focus w-full min-h-[40px] px-3 rounded-lg text-left text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#D4FF39]/15 text-[#D4FF39]'
                          : 'text-[#CDCDCF] hover:bg-white/[0.07] hover:text-[#FAFBF6]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selected && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#D4FF39]" aria-hidden="true" />
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )}

        <div className="relative" ref={accountRef}>
          <button
            type="button"
            onClick={() => setAccountOpen((v) => !v)}
            aria-label={`Account menu for @${profile?.username || 'instagram'}`}
            aria-expanded={accountOpen}
            className="ov-focus min-h-[44px] flex items-center gap-2.5 rounded-full pr-1 sm:pr-2 pl-1 hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <div className="w-9 h-9 rounded-full p-[2px] bg-[#D4FF39] shrink-0">
              <div className="w-full h-full rounded-full bg-[#060708] p-[1.5px] overflow-hidden">
                {profile?.profile_picture_url && !imgFailed ? (
                  <img
                    src={profile.profile_picture_url}
                    alt={`@${profile.username}`}
                    onError={() => setImgFailed(true)}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-[#191B1F] flex items-center justify-center text-[11px] font-bold text-[#FAFBF6]">
                    {initials}
                  </div>
                )}
              </div>
            </div>
            <span className="hidden sm:inline text-sm font-medium text-[#FAFBF6] tracking-[-0.01em] max-w-[160px] truncate">
              @{profile?.username || 'account'}
            </span>
          </button>

          {accountOpen && (
            <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-[#101214] border border-white/[0.14] p-3 shadow-[0_20px_50px_rgba(0,0,0,0.85)] z-50">
              <div className="px-2.5 py-2 border-b border-white/[0.08] mb-2">
                <div className="text-sm font-semibold text-[#FAFBF6] truncate">
                  @{profile?.username || 'account'}
                </div>
                <div className="text-xs text-[#CDCDCF] mt-0.5 tabular-nums">
                  {Number(profile?.follower_count || 0).toLocaleString()} followers ·{' '}
                  {Number(profile?.account_multiplier || 1).toFixed(2)}× impact
                </div>
              </div>

              {onManualRefresh && (
                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false)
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
                  setAccountOpen(false)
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
      </div>
    </header>
  )
}
