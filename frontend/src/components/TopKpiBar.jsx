import { useState } from 'react'
import {
  Users,
  TrendingUp,
  LogOut,
  BarChart3,
  Sparkles,
  RefreshCw,
} from 'lucide-react'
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
    <header className="sticky top-0 z-30 bg-[#09090B]/75 backdrop-blur-xl border-b border-white/[0.08]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Left: Brand Logo + Creator-Friendly Tabs */}
        <div className="flex items-center gap-7 h-full">
          <InstaPulseLogo size="sm" />

          <nav className="hidden md:flex items-center gap-6 h-full">
            <button
              onClick={() => onChangeView('analytics')}
              className={`relative h-full flex items-center gap-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeView === 'analytics'
                  ? 'text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <BarChart3 className={`w-4 h-4 ${activeView === 'analytics' ? 'text-pink-400' : ''}`} />
              Growth Insights
              {activeView === 'analytics' && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full ig-gradient-bg" />
              )}
            </button>
            <button
              onClick={() => onChangeView('copilot')}
              className={`relative h-full flex items-center gap-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeView === 'copilot'
                  ? 'text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Sparkles className={`w-4 h-4 ${activeView === 'copilot' ? 'text-pink-400' : ''}`} />
              Caption Studio
              {activeView === 'copilot' && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full ig-gradient-bg" />
              )}
            </button>
          </nav>
        </div>

        {/* Right: Story-Ring Avatar + Followers + Impact Multiplier + AI Studio Ready */}
        <div className="flex items-center gap-2.5">
          {/* Creator Avatar with Instagram Story-style Ring */}
          <div className="flex items-center gap-2.5 pr-3 pl-1 py-1 rounded-full bg-white/[0.04] border border-white/[0.08]">
            <div className="ig-story-ring">
              <div className="w-7 h-7 rounded-full bg-[#09090B] p-[2px] flex items-center justify-center">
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
            <div className="leading-tight hidden sm:block">
              <div className="text-xs font-semibold text-white">@{profile.username}</div>
              <div className="text-[10px] text-zinc-400">Connected</div>
            </div>
          </div>

          {/* Followers */}
          <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-xs">
            <Users className="w-3.5 h-3.5 text-sky-400" />
            <span className="font-semibold text-white">
              {Number(profile.follower_count).toLocaleString()}
            </span>
            <span className="text-zinc-500">followers</span>
          </div>

          {/* Engagement Multiplier */}
          <div
            title="Shows how your audience engagement compares to the average creator"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full ig-gradient-bg text-xs font-bold text-white shadow-md shadow-pink-600/20"
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>{Number(profile.account_multiplier).toFixed(2)}×</span>
            <span className="hidden sm:inline font-medium text-white/90 text-[11px]">
              impact
            </span>
          </div>

          {/* Clean AI Studio Ready Badge */}
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-xs font-medium text-emerald-300">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            AI Studio Ready
          </div>

          {/* Refresh */}
          {onManualRefresh && (
            <button
              onClick={onManualRefresh}
              disabled={isRefreshing}
              title="Sync latest posts"
              className="p-2 rounded-full bg-white/[0.04] border border-white/[0.08] text-zinc-400 hover:text-white hover:bg-white/[0.09] transition-all cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-pink-400' : ''}`} />
            </button>
          )}

          {/* Sign Out */}
          <button
            onClick={onDisconnect}
            title="Sign out"
            className="p-2 rounded-full bg-white/[0.04] border border-white/[0.08] text-zinc-400 hover:text-rose-300 hover:border-rose-500/30 transition-all cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Mobile Tab Switcher */}
      <div className="md:hidden grid grid-cols-2 border-t border-white/[0.08]">
        <button
          onClick={() => onChangeView('analytics')}
          className={`relative py-2.5 flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer ${
            activeView === 'analytics' ? 'text-white' : 'text-zinc-400'
          }`}
        >
          <BarChart3 className={`w-3.5 h-3.5 ${activeView === 'analytics' ? 'text-pink-400' : ''}`} />
          Growth Insights
          {activeView === 'analytics' && (
            <span className="absolute inset-x-0 bottom-0 h-[2px] ig-gradient-bg" />
          )}
        </button>
        <button
          onClick={() => onChangeView('copilot')}
          className={`relative py-2.5 flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer ${
            activeView === 'copilot' ? 'text-white' : 'text-zinc-400'
          }`}
        >
          <Sparkles className={`w-3.5 h-3.5 ${activeView === 'copilot' ? 'text-pink-400' : ''}`} />
          Caption Studio
          {activeView === 'copilot' && (
            <span className="absolute inset-x-0 bottom-0 h-[2px] ig-gradient-bg" />
          )}
        </button>
      </div>
    </header>
  )
}
