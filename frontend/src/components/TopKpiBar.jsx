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
    <div className="sticky top-0 z-30 pt-4 px-4 sm:px-6 pointer-events-none">
      <header className="glass-dock pointer-events-auto max-w-[1380px] mx-auto rounded-full px-3 sm:px-4 h-16 flex items-center justify-between gap-3">
        {/* Left: Logo */}
        <div className="pl-1 shrink-0">
          <InstaPulseLogo size="sm" />
        </div>

        {/* Center: Segmented Pill Tabs */}
        <nav className="hidden md:flex items-center gap-1 p-1.5 rounded-full bg-white/[0.04] border border-white/[0.08]">
          <button
            onClick={() => onChangeView('analytics')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeView === 'analytics'
                ? 'clay-pill-brand text-white'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Growth Insights
          </button>
          <button
            onClick={() => onChangeView('copilot')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeView === 'copilot'
                ? 'clay-pill-brand text-white'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Caption Studio
          </button>
        </nav>

        {/* Right: Avatar Chip + Multiplier Clay Pill + Refresh + Sign Out */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 pr-3 pl-1 py-1 rounded-full bg-white/[0.05] border border-white/[0.1]">
            <div className="ig-story-ring shrink-0">
              <div className="w-7 h-7 rounded-full bg-[#07060E] p-[2px] flex items-center justify-center">
                {profile.profile_picture_url && !imgFailed ? (
                  <img
                    src={profile.profile_picture_url}
                    alt={`@${profile.username}`}
                    onError={() => setImgFailed(true)}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-zinc-800 flex items-center justify-center text-[10px] font-bold text-white">
                    {avatarInitials}
                  </div>
                )}
              </div>
            </div>
            <span className="hidden sm:inline text-xs font-semibold text-white">
              @{profile.username}
            </span>
          </div>

          <div className="clay-pill-brand rounded-full px-3 py-1.5 flex items-center gap-1 text-xs font-bold text-white font-tabular">
            <TrendingUp className="w-3.5 h-3.5" />
            {Number(profile.account_multiplier).toFixed(2)}×
            <span className="hidden lg:inline font-sans font-semibold ml-0.5">Impact</span>
          </div>

          {onManualRefresh && (
            <button
              onClick={onManualRefresh}
              disabled={isRefreshing}
              title="Sync latest posts"
              className="clay-pill w-9 h-9 rounded-full flex items-center justify-center text-zinc-200 hover:text-white cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#F58529]' : ''}`}
              />
            </button>
          )}

          <button
            onClick={onDisconnect}
            title="Sign out"
            className="clay-pill w-9 h-9 rounded-full flex items-center justify-center text-zinc-300 hover:text-rose-300 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Mobile Floating Segmented Switcher */}
      <div className="md:hidden pointer-events-auto max-w-xs mx-auto mt-3 glass-dock rounded-full p-1 grid grid-cols-2 gap-1">
        <button
          onClick={() => onChangeView('analytics')}
          className={`py-2 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
            activeView === 'analytics' ? 'clay-pill-brand text-white' : 'text-zinc-400'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5" />
          Insights
        </button>
        <button
          onClick={() => onChangeView('copilot')}
          className={`py-2 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
            activeView === 'copilot' ? 'clay-pill-brand text-white' : 'text-zinc-400'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Studio
        </button>
      </div>
    </div>
  )
}
