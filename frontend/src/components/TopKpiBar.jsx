import { useState } from 'react'
import {
  Users,
  TrendingUp,
  KeyRound,
  LogOut,
  BarChart3,
  Wand2,
  X,
  CheckCircle2,
  Hash,
  RefreshCw,
} from 'lucide-react'
import InstaPulseLogo from './InstaPulseLogo'

export default function TopKpiBar({
  profile,
  keywords,
  envGeminiConfigured = false,
  activeView,
  onChangeView,
  geminiApiKey,
  onChangeGeminiKey,
  isRefreshing = false,
  onManualRefresh,
  onDisconnect,
}) {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [imgFailed, setImgFailed] = useState(false)
  const avatarInitials = String(profile.username || 'IG')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 2)
    .toUpperCase()
  const geminiReady = Boolean(geminiApiKey.trim()) || envGeminiConfigured

  return (
    <header className="sticky top-0 z-30 bg-[#000000] border-b border-[#262626]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Left: Custom Brand Logo + Instagram Insights-style Tab Indicators */}
        <div className="flex items-center gap-7 h-full">
          <InstaPulseLogo size="sm" />

          <nav className="hidden md:flex items-center gap-6 h-full">
            <button
              onClick={() => onChangeView('analytics')}
              className={`relative h-full flex items-center gap-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeView === 'analytics'
                  ? 'text-[#0095F6]'
                  : 'text-[#A8A8A8] hover:text-[#F5F5F5]'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              Analytics
              {activeView === 'analytics' && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#0095F6]" />
              )}
            </button>
            <button
              onClick={() => onChangeView('copilot')}
              className={`relative h-full flex items-center gap-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeView === 'copilot'
                  ? 'text-[#0095F6]'
                  : 'text-[#A8A8A8] hover:text-[#F5F5F5]'
              }`}
            >
              <Wand2 className="w-4 h-4" />
              Closed-Loop Co-Pilot
              {activeView === 'copilot' && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#0095F6]" />
              )}
            </button>
          </nav>
        </div>

        {/* Right: Story-Ring Avatar + Follower KPI + Multiplier + Gemini Key + Disconnect */}
        <div className="flex items-center gap-2.5">
          {/* Connected @username with Instagram Story-style 5-stop gradient ring */}
          <div className="flex items-center gap-2.5 pr-3 pl-1 py-1 rounded-full bg-[#121212] border border-[#262626]">
            <div className="ig-story-ring">
              <div className="w-7 h-7 rounded-full bg-[#000000] p-[2px] flex items-center justify-center">
                {profile.profile_picture_url && !imgFailed ? (
                  <img
                    src={profile.profile_picture_url}
                    alt={`@${profile.username}`}
                    onError={() => setImgFailed(true)}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-[#1C1C1E] flex items-center justify-center text-[10px] font-bold text-[#F5F5F5]">
                    {avatarInitials}
                  </div>
                )}
              </div>
            </div>
            <div className="leading-tight hidden sm:block">
              <div className="text-xs font-semibold text-[#F5F5F5]">@{profile.username}</div>
              <div className="text-[10px] text-[#737373]">Live Insights</div>
            </div>
          </div>

          {/* Follower Count */}
          <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#121212] border border-[#262626] text-xs">
            <Users className="w-3.5 h-3.5 text-[#0095F6]" />
            <span className="font-semibold text-[#F5F5F5]">
              {Number(profile.follower_count).toLocaleString()}
            </span>
            <span className="text-[#737373]">followers</span>
          </div>

          {/* Personal Account Multiplier Badge */}
          <div
            title="Compares your historical engagement rate against the 4.30% global baseline (clipped 0.4×–3.0×)"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full ig-gradient-bg text-xs font-bold text-white shadow-sm shadow-[#dc2743]/25"
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>{Number(profile.account_multiplier).toFixed(2)}×</span>
            <span className="hidden sm:inline font-semibold text-white/90 text-[11px]">
              multiplier
            </span>
          </div>

          {/* Gemini API Key Drawer Toggle */}
          <button
            onClick={() => setDrawerOpen((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
              geminiReady
                ? 'bg-[#00BA7C]/12 border-[#00BA7C]/35 text-[#00BA7C] hover:bg-[#00BA7C]/20'
                : 'bg-[#1C1C1E] border-[#363636] text-[#F5F5F5] hover:border-[#0095F6] hover:text-[#0095F6]'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {geminiReady ? 'Gemini Active' : 'Gemini Key'}
            </span>
          </button>

          {/* Sync Now Button (60-day Token Refresh) */}
          {onManualRefresh && (
            <button
              onClick={onManualRefresh}
              disabled={isRefreshing}
              title="Refresh latest posts & insights from Instagram Graph API"
              className="p-2 rounded-full bg-[#1C1C1E] border border-[#363636] text-[#A8A8A8] hover:text-[#0095F6] hover:border-[#0095F6] transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#0095F6]' : ''}`} />
            </button>
          )}

          {/* Disconnect */}
          <button
            onClick={onDisconnect}
            title="Disconnect account"
            className="p-2 rounded-full bg-[#1C1C1E] border border-[#363636] text-[#A8A8A8] hover:text-[#F5F5F5] hover:border-[#ED4956]/60 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Mobile Tab Row */}
      <div className="md:hidden grid grid-cols-2 border-t border-[#262626] bg-[#000000]">
        <button
          onClick={() => onChangeView('analytics')}
          className={`relative py-2.5 flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer ${
            activeView === 'analytics' ? 'text-[#0095F6]' : 'text-[#A8A8A8]'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5" />
          Analytics
          {activeView === 'analytics' && (
            <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#0095F6]" />
          )}
        </button>
        <button
          onClick={() => onChangeView('copilot')}
          className={`relative py-2.5 flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer ${
            activeView === 'copilot' ? 'text-[#0095F6]' : 'text-[#A8A8A8]'
          }`}
        >
          <Wand2 className="w-3.5 h-3.5" />
          Co-Pilot
          {activeView === 'copilot' && (
            <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#0095F6]" />
          )}
        </button>
      </div>

      {/* Slide-Down Gemini API Key Drawer */}
      {drawerOpen && (
        <div className="border-t border-[#262626] bg-[#121212]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex-1 max-w-xl">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[#F5F5F5] flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-[#0095F6]" />
                  Google Gemini API Key
                  <span className="text-[11px] font-normal text-[#737373]">
                    (gemini-2.5-flash)
                  </span>
                </label>
                {geminiApiKey.trim() ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#00BA7C]">
                    <CheckCircle2 className="w-3 h-3" /> Override active
                  </span>
                ) : envGeminiConfigured ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#00BA7C]">
                    <CheckCircle2 className="w-3 h-3" /> Loaded from backend/.env
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="password"
                  value={geminiApiKey}
                  onChange={(e) => onChangeGeminiKey(e.target.value)}
                  placeholder="Paste your AIza... key (leave empty for built-in TF-IDF optimizer)"
                  className="flex-1 ig-input rounded-xl px-3.5 py-2 text-xs font-mono"
                />
                {geminiApiKey && (
                  <button
                    onClick={() => onChangeGeminiKey('')}
                    className="px-3 py-2 rounded-xl bg-[#1C1C1E] border border-[#363636] hover:border-[#737373] text-xs font-medium text-[#F5F5F5] cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {/* Active TF-IDF Niche Keywords */}
            <div className="flex-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#737373] mb-2 flex items-center gap-1.5">
                <Hash className="w-3 h-3 text-[#E1306C]" />
                Top TF-IDF Niche Keywords
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(keywords || []).map((kw) => (
                  <span
                    key={kw}
                    className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#1C1C1E] text-[#F5F5F5] border border-[#363636]"
                  >
                    #{kw}
                  </span>
                ))}
              </div>
            </div>

            <button
              onClick={() => setDrawerOpen(false)}
              className="self-start lg:self-center p-2 rounded-lg text-[#A8A8A8] hover:text-[#F5F5F5] hover:bg-[#1C1C1E] cursor-pointer"
              aria-label="Close Gemini drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </header>
  )
}
