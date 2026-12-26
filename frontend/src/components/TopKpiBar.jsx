import { useState } from 'react'
import { BarChart3, Sparkles, RefreshCw, LogOut, TrendingUp } from 'lucide-react'
import InstaPulseLogo from './InstaPulseLogo'
import LiquidGlassCard from './LiquidGlassCard'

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
    <div className="sticky top-0 z-30 pt-4 px-4 sm:px-6">
      {/* Layer 1: Floating Liquid Glass Top Dock */}
      <LiquidGlassCard as="header" className="max-w-[1380px] mx-auto !rounded-full px-3 sm:px-4 h-16">
        <div className="h-full flex items-center justify-between gap-3">
          {/* Left: Brand + Emerald LED Live Sync */}
          <div className="flex items-center gap-3 pl-1 shrink-0">
            <InstaPulseLogo size="sm" />
            <div className="hidden lg:flex items-center gap-1.5 pl-3 border-l border-white/[0.1]">
              <span className="led-emerald" />
              <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#94A3B8]">
                Live Sync
              </span>
            </div>
          </div>

          {/* Center: Layer 4 Neumorphic Segmented Switcher */}
          <nav className="hidden md:flex items-center gap-1 p-1.5 rounded-full neu-track">
            <button
              onClick={() => onChangeView('analytics')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeView === 'analytics'
                  ? 'neu-toggle-active'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <BarChart3
                className={`w-3.5 h-3.5 ${activeView === 'analytics' ? 'text-[#EC4899]' : ''}`}
              />
              Growth Insights
            </button>
            <button
              onClick={() => onChangeView('copilot')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeView === 'copilot'
                  ? 'neu-toggle-active'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <Sparkles
                className={`w-3.5 h-3.5 ${activeView === 'copilot' ? 'text-[#F59E0B]' : ''}`}
              />
              Caption Studio
            </button>
          </nav>

          {/* Right: Avatar Chip + Clay Impact Pill + Skeuomorphic Hardware Buttons */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 pr-3 pl-1 py-1 rounded-full bg-white/[0.04] border border-white/[0.09]">
              <div className="ig-story-ring shrink-0">
                <div className="w-7 h-7 rounded-full bg-[#080811] p-[2px] flex items-center justify-center">
                  {profile.profile_picture_url && !imgFailed ? (
                    <img
                      src={profile.profile_picture_url}
                      alt={`@${profile.username}`}
                      onError={() => setImgFailed(true)}
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full rounded-full bg-[#18182C] flex items-center justify-center text-[10px] font-bold text-[#F8FAFC]">
                      {avatarInitials}
                    </div>
                  )}
                </div>
              </div>
              <span className="hidden sm:inline text-xs font-semibold text-[#F8FAFC]">
                @{profile.username}
              </span>
            </div>

            {/* Layer 3: Claymorphic Impact Pill */}
            <div className="clay-brand-pill px-3 py-1.5 flex items-center gap-1 text-xs font-bold text-[#F8FAFC] font-tabular">
              <TrendingUp className="w-3.5 h-3.5" />
              {Number(profile.account_multiplier).toFixed(2)}×
              <span className="hidden lg:inline font-sans font-semibold ml-0.5">Impact</span>
            </div>

            {/* Layer 5: Hardware Refresh Button */}
            {onManualRefresh && (
              <button
                onClick={onManualRefresh}
                disabled={isRefreshing}
                title="Sync latest posts"
                className="hardware-btn w-9 h-9 rounded-full flex items-center justify-center cursor-pointer disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#F59E0B]' : ''}`}
                />
              </button>
            )}

            <button
              onClick={onDisconnect}
              title="Sign out"
              className="hardware-btn w-9 h-9 rounded-full flex items-center justify-center text-[#94A3B8] hover:text-rose-300 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </LiquidGlassCard>

      {/* Mobile Neumorphic Switcher */}
      <div className="md:hidden max-w-xs mx-auto mt-3 neu-track rounded-full p-1 grid grid-cols-2 gap-1">
        <button
          onClick={() => onChangeView('analytics')}
          className={`py-2 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
            activeView === 'analytics' ? 'neu-toggle-active' : 'text-[#94A3B8]'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5" />
          Insights
        </button>
        <button
          onClick={() => onChangeView('copilot')}
          className={`py-2 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
            activeView === 'copilot' ? 'neu-toggle-active' : 'text-[#94A3B8]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Studio
        </button>
      </div>
    </div>
  )
}
