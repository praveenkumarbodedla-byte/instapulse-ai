import { useState } from 'react'
import { BarChart3, Sparkles, RefreshCw, LogOut, TrendingUp } from 'lucide-react'
import InstaPulseLogo from './InstaPulseLogo'

export default function TopKpiBar({
  profile,
  activeView,
  onChangeView,
  isRefreshing = false,
  onManualRefresh,
  onDisconnect,
}) {
  const [imgFailed, setImgFailed] = useState(false)
  const avatarInitials = String(profile.username || 'IG')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 2)
    .toUpperCase()

  return (
    <header className="sticky top-0 z-30 bg-[#050605]/85 backdrop-blur-xl border-b border-white/[0.08]">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Left: Brand Logo */}
        <div className="flex items-center gap-3 shrink-0">
          <InstaPulseLogo size="sm" />
          <span className="hidden lg:inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#C9FF1E] border-l border-white/10 pl-3">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C9FF1E]" />
            Live Studio
          </span>
        </div>

        {/* Center: Unified Acid-Lime Segmented Pill Switcher */}
        <nav className="hidden md:flex items-center gap-1 p-1 rounded-full bg-[#111211] border border-white/[0.1]">
          <button
            onClick={() => onChangeView('analytics')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeView === 'analytics'
                ? 'bg-[#C9FF1E] text-[#050605]'
                : 'text-[#9CA3AF] hover:text-[#F5F5F5]'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Growth Insights
          </button>
          <button
            onClick={() => onChangeView('copilot')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeView === 'copilot'
                ? 'bg-[#C9FF1E] text-[#050605]'
                : 'text-[#9CA3AF] hover:text-[#F5F5F5]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Caption Studio
          </button>
        </nav>

        {/* Right: Avatar Chip + Multiplier + Refresh + Sign Out */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 pr-3 pl-1 py-1 rounded-full bg-[#111211] border border-white/[0.1]">
            <div className="ip-lime-ring shrink-0">
              <div className="w-7 h-7 rounded-full bg-[#050605] p-[1.5px] flex items-center justify-center">
                {profile.profile_picture_url && !imgFailed ? (
                  <img
                    src={profile.profile_picture_url}
                    alt={`@${profile.username}`}
                    onError={() => setImgFailed(true)}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-[#1A1C1A] flex items-center justify-center text-[10px] font-bold text-[#F5F5F5]">
                    {avatarInitials}
                  </div>
                )}
              </div>
            </div>
            <span className="hidden sm:inline font-tabular text-xs font-semibold text-[#F5F5F5]">
              @{profile.username}
            </span>
          </div>

          <div className="ip-lime-badge px-3 py-1.5 flex items-center gap-1 text-xs font-bold font-tabular">
            <TrendingUp className="w-3.5 h-3.5" />
            {Number(profile.account_multiplier).toFixed(2)}×
            <span className="hidden lg:inline font-sans font-semibold ml-0.5">Impact</span>
          </div>

          {onManualRefresh && (
            <button
              onClick={onManualRefresh}
              disabled={isRefreshing}
              title="Sync latest posts"
              className="ip-pill-btn w-9 h-9 flex items-center justify-center cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#C9FF1E]' : ''}`}
              />
            </button>
          )}

          <button
            onClick={onDisconnect}
            title="Sign out"
            className="ip-pill-btn w-9 h-9 flex items-center justify-center text-[#9CA3AF] hover:text-[#F5F5F5] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Mobile Tab Switcher */}
      <div className="md:hidden px-4 pb-3">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#111211] border border-white/[0.1]">
          <button
            onClick={() => onChangeView('analytics')}
            className={`py-2 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
              activeView === 'analytics' ? 'bg-[#C9FF1E] text-[#050605]' : 'text-[#9CA3AF]'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Insights
          </button>
          <button
            onClick={() => onChangeView('copilot')}
            className={`py-2 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
              activeView === 'copilot' ? 'bg-[#C9FF1E] text-[#050605]' : 'text-[#9CA3AF]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Studio
          </button>
        </div>
      </div>
    </header>
  )
}
