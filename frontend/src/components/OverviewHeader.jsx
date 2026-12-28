import { useEffect, useRef, useState } from 'react'
import { ChevronDown, RefreshCw, LogOut } from 'lucide-react'

export default function OverviewHeader({
  profile,
  viewLabel = 'Overview',
  isRefreshing = false,
  onManualRefresh,
  onDisconnect,
  overlay = true,
}) {
  const [imgFailed, setImgFailed] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const accountRef = useRef(null)

  useEffect(() => {
    setImgFailed(false)
  }, [profile?.ig_user_id, profile?.profile_picture_url])

  useEffect(() => {
    const onOutside = (e) => {
      if (accountRef.current && !accountRef.current.contains(e.target)) setAccountOpen(false)
    }
    const onEsc = (e) => {
      if (e.key === 'Escape') setAccountOpen(false)
    }
    document.addEventListener('mousedown', onOutside)
    window.addEventListener('keydown', onEsc)
    return () => {
      document.removeEventListener('mousedown', onOutside)
      window.removeEventListener('keydown', onEsc)
    }
  }, [])

  const initials =
    String(profile?.username || 'IG')
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 2)
      .toUpperCase() || 'IG'

  return (
    <header
      className={
        overlay
          ? 'relative z-30 w-full flex items-center justify-between gap-3 px-5 sm:px-8 lg:px-12 pt-5 pb-3'
          : 'sticky top-0 z-30 w-full flex items-center justify-between gap-3 px-5 sm:px-8 lg:px-10 h-16 bg-[#060708]/90 backdrop-blur-xl border-b border-white/[0.08]'
      }
    >
      {/* Left: InstaPulse | View Label */}
      <div className="flex items-center gap-3 min-w-0">
        <span className="text-[17px] sm:text-[18px] font-bold tracking-[-0.02em] text-[#FAFBF6] whitespace-nowrap">
          InstaPulse
        </span>
        <span className="h-4 w-px bg-white/25 shrink-0" aria-hidden="true" />
        <span className="text-sm sm:text-[15px] font-normal text-[#CDCDCF] truncate">
          {viewLabel}
        </span>
      </div>

      {/* Right: Connected Instagram Avatar & Handle with Thin Neon-Lime Border */}
      <div className="relative shrink-0" ref={accountRef}>
        <button
          type="button"
          onClick={() => setAccountOpen((v) => !v)}
          aria-label={`Account menu for @${profile?.username || 'instagram'}`}
          aria-expanded={accountOpen}
          className="ov-focus min-h-[44px] flex items-center gap-2.5 rounded-full pr-1.5 sm:pr-2 pl-1 hover:bg-white/[0.06] transition-colors cursor-pointer"
        >
          <div className="w-9 h-9 rounded-full p-[1.5px] bg-[#D4FF39] shrink-0">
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
          <ChevronDown
            className={`hidden sm:block w-3.5 h-3.5 text-[#CDCDCF]/80 transition-transform duration-180 ${
              accountOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {accountOpen && (
          <div className="ov-glass-panel absolute right-0 mt-2 w-60 rounded-2xl p-3 shadow-[0_20px_50px_rgba(0,0,0,0.85)] z-50">
            <div className="px-2.5 py-2 border-b border-white/[0.08] mb-2">
              <div className="text-sm font-semibold text-[#FAFBF6] truncate">
                @{profile?.username || 'account'}
              </div>
              <div className="text-xs text-[#CDCDCF] mt-0.5 tabular-nums">
                {profile?.media_count !== null && profile?.media_count !== undefined
                  ? `${Number(profile.media_count).toLocaleString()} posts · `
                  : ''}
                {Number(profile?.follower_count || 0).toLocaleString()} followers
              </div>
              {profile?.last_synced && (
                <div className="text-[10px] text-[#9CA3AF] mt-1 tabular-nums">
                  Updated{' '}
                  {new Date(profile.last_synced).toLocaleTimeString('en-IN', {
                    hour: 'numeric',
                    minute: '2-digit',
                    timeZone: 'Asia/Kolkata',
                  })}{' '}
                  IST
                </div>
              )}
            </div>

            {onManualRefresh && (
              <button
                type="button"
                onClick={() => {
                  setAccountOpen(false)
                  onManualRefresh()
                }}
                disabled={isRefreshing}
                className="ov-focus w-full min-h-[44px] px-3 rounded-xl flex items-center gap-2.5 text-sm text-[#FAFBF6] hover:bg-white/[0.08] transition-colors cursor-pointer disabled:opacity-60"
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
              className="ov-focus w-full min-h-[44px] px-3 rounded-xl flex items-center gap-2.5 text-sm text-[#CDCDCF] hover:text-[#FAFBF6] hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </button>
          </div>
        )}
      </div>
    </header>
  )
}
