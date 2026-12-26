import { useEffect, useRef, useState } from 'react'
import {
  Instagram,
  ArrowRight,
  Zap,
  Target,
  Sparkles,
  Loader2,
  TrendingUp,
  Clock,
  Wand2,
} from 'lucide-react'
import { fetchOAuthUrl } from '../api'
import InstaPulseLogo from './InstaPulseLogo'

const MICRO_BADGES = [
  { icon: Zap, label: 'Instant Sync', color: 'text-[#F58529]' },
  { icon: Target, label: 'Reach Predictor', color: 'text-[#DD2A7B]' },
  { icon: Sparkles, label: 'AI Caption Studio', color: 'text-[#A855F7]' },
]

// Mini glowing heatmap intensity matrix for the 3D preview showcase
const PREVIEW_HEAT = [
  [0.18, 0.32, 0.45, 0.25, 0.52, 0.38, 0.2],
  [0.3, 0.55, 0.78, 0.64, 0.88, 0.72, 0.4],
  [0.24, 0.62, 0.96, 0.82, 0.92, 0.68, 0.34],
  [0.15, 0.4, 0.58, 0.48, 0.65, 0.42, 0.22],
]

function miniCellColor(v) {
  if (v > 0.82) return 'linear-gradient(135deg, #F58529, #DD2A7B)'
  if (v > 0.62) return 'rgba(221, 42, 123, 0.78)'
  if (v > 0.42) return 'rgba(129, 52, 175, 0.62)'
  if (v > 0.26) return 'rgba(81, 91, 212, 0.42)'
  return 'rgba(255, 255, 255, 0.07)'
}

export default function OnboardingModal({
  isWaitingForOAuth,
  onStartOAuthWait,
  onCancelOAuthWait,
  isLoading,
  error,
}) {
  const [oauthLoading, setOauthLoading] = useState(false)
  const [oauthError, setOauthError] = useState('')
  const popupRef = useRef(null)
  const pollRef = useRef(null)

  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current)
    }
  }, [])

  useEffect(() => {
    if (!isWaitingForOAuth && pollRef.current) {
      clearInterval(pollRef.current)
      pollRef.current = null
    }
  }, [isWaitingForOAuth])

  const handleConnect = async () => {
    setOauthError('')
    setOauthLoading(true)
    try {
      const data = await fetchOAuthUrl()
      const targetUrl = data.url || data.oauth_url
      if (!targetUrl) {
        setOauthError('Sign-in is temporarily unavailable.')
        return
      }

      const width = 520
      const height = 680
      const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2))
      const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2))
      const popup = window.open(
        targetUrl,
        'InstagramAuth',
        `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
      )

      if (!popup || popup.closed || typeof popup.closed === 'undefined') {
        setOauthError('Please allow popups to connect your Instagram.')
        return
      }

      popupRef.current = popup
      onStartOAuthWait()

      if (pollRef.current) clearInterval(pollRef.current)
      pollRef.current = setInterval(() => {
        if (!popupRef.current || popupRef.current.closed) {
          clearInterval(pollRef.current)
          pollRef.current = null
          onCancelOAuthWait()
        }
      }, 500)
    } catch {
      setOauthError('Unable to reach sign-in service.')
    } finally {
      setOauthLoading(false)
    }
  }

  const handleCancelWaiting = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current)
      pollRef.current = null
    }
    if (popupRef.current && !popupRef.current.closed) {
      try {
        popupRef.current.close()
      } catch {
        // Ignore cross-origin close restrictions
      }
    }
    onCancelOAuthWait()
  }

  const displayError = oauthError || error

  return (
    <div className="aurora-canvas flex items-center justify-center px-6 py-8 lg:py-0 lg:h-screen">
      {/* Drifting Instagram Aurora Orbs */}
      <div className="aurora-orb aurora-orb-orange" />
      <div className="aurora-orb aurora-orb-pink" />
      <div className="aurora-orb aurora-orb-purple" />
      <div className="aurora-orb aurora-orb-indigo" />

      <div className="relative z-10 w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left Column — Action & Punchy Hook */}
        <div className="lg:col-span-6 flex flex-col items-start text-left animate-rise">
          {/* Tactile Claymorphic App Badge */}
          <div className="clay-pill rounded-full px-3.5 py-2 mb-7 inline-flex items-center">
            <InstaPulseLogo size="sm" />
          </div>

          {/* 2-Line Display Headline */}
          <h1 className="font-display text-5xl sm:text-6xl xl:text-[64px] font-extrabold leading-[1.03] text-white mb-5">
            Predict. Rewrite.
            <br />
            <span className="ig-gradient-text">Go Viral.</span>
          </h1>

          {/* One 8-word Sub-line */}
          <p className="text-base sm:text-lg text-zinc-300/80 font-medium mb-8">
            AI reach intelligence trained on your real Instagram.
          </p>

          {/* Waiting Status Pill */}
          {isWaitingForOAuth && (
            <div className="mb-4 glass-card !rounded-2xl px-4 py-3 flex items-center gap-3 w-full max-w-sm">
              <Loader2 className="w-4 h-4 text-[#F58529] animate-spin shrink-0" />
              <span className="text-xs font-medium text-white flex-1">
                Waiting for Instagram...
              </span>
              <button
                type="button"
                onClick={handleCancelWaiting}
                className="text-xs font-semibold text-zinc-400 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          {displayError && (
            <div className="mb-4 rounded-2xl border border-rose-500/40 bg-rose-500/15 backdrop-blur-xl px-4 py-2.5 text-xs text-rose-100 max-w-sm">
              {displayError}
            </div>
          )}

          {/* Large Tactile 3D Claymorphic-Glass CTA */}
          <button
            onClick={handleConnect}
            disabled={oauthLoading || isLoading || isWaitingForOAuth}
            className="clay-btn rounded-2xl px-8 py-4 text-white font-display font-bold text-base sm:text-lg inline-flex items-center gap-3 cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed"
          >
            <span className="w-8 h-8 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center shadow-inner">
              {oauthLoading || isWaitingForOAuth ? (
                <Loader2 className="w-4.5 h-4.5 animate-spin" />
              ) : (
                <Instagram className="w-5 h-5" />
              )}
            </span>
            <span>
              {oauthLoading
                ? 'Opening...'
                : isWaitingForOAuth
                ? 'Authorizing...'
                : 'Connect with Instagram'}
            </span>
            {!oauthLoading && !isWaitingForOAuth && <ArrowRight className="w-5 h-5" />}
          </button>

          {/* 3 Minimal Icon Micro-Badges */}
          <div className="mt-9 flex flex-wrap items-center gap-3">
            {MICRO_BADGES.map(({ icon: Icon, label, color }) => (
              <div
                key={label}
                className="clay-pill rounded-full px-3.5 py-2 inline-flex items-center gap-2 text-xs font-semibold text-zinc-100"
              >
                <Icon className={`w-3.5 h-3.5 ${color}`} />
                {label}
              </div>
            ))}
          </div>
        </div>

        {/* Right Column — 3D Floating Glass Bento Preview Showcase */}
        <div className="lg:col-span-6 perspective-stage animate-rise-delay">
          <div className="showcase-stack relative grid grid-cols-12 gap-4 max-w-xl mx-auto">
            {/* Floating Glass Card 1 — Radial Virality Score Gauge */}
            <div className="col-span-7 glass-card p-5 float-a flex flex-col justify-between">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Virality Score
                </span>
                <span className="clay-pill-green rounded-full px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1">
                  <TrendingUp className="w-3 h-3" />
                  +142% Reach Lift
                </span>
              </div>

              <div className="flex items-center gap-5">
                <div className="relative w-24 h-24 shrink-0">
                  <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                    <defs>
                      <linearGradient id="virality-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#F58529" />
                        <stop offset="50%" stopColor="#DD2A7B" />
                        <stop offset="100%" stopColor="#8134AF" />
                      </linearGradient>
                    </defs>
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      fill="none"
                      stroke="rgba(255,255,255,0.08)"
                      strokeWidth="9"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      fill="none"
                      stroke="url(#virality-grad)"
                      strokeWidth="9"
                      strokeLinecap="round"
                      className="gauge-arc"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-tabular text-2xl font-bold text-white leading-none">
                      94
                    </span>
                    <span className="text-[10px] text-zinc-400 mt-0.5">/ 100</span>
                  </div>
                </div>

                <div className="space-y-2.5 flex-1">
                  <div>
                    <div className="text-[10px] text-zinc-500">Predicted Reach</div>
                    <div className="font-tabular text-lg font-bold text-white">48,920</div>
                  </div>
                  <div className="h-2 rounded-full bg-white/[0.08] overflow-hidden">
                    <div className="h-full w-[94%] rounded-full ig-gradient-bg" />
                  </div>
                </div>
              </div>
            </div>

            {/* Mini Stat Pod */}
            <div className="col-span-5 glass-card p-5 float-c flex flex-col justify-between">
              <div className="w-11 h-11 clay-orb ig-gradient-bg flex items-center justify-center mb-3">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="text-[11px] text-zinc-400 mb-0.5">Impact Multiplier</div>
                <div className="font-tabular text-3xl font-bold text-white">2.4×</div>
              </div>
            </div>

            {/* Floating Glass Card 2 — Mini Peak Engagement Heatmap */}
            <div className="col-span-12 glass-card p-5 float-b">
              <div className="flex items-center justify-between mb-3.5">
                <span className="text-xs font-semibold text-white">Peak Engagement</span>
                <span className="clay-pill rounded-full px-3 py-1 text-[11px] font-bold text-amber-300 inline-flex items-center gap-1.5">
                  <Clock className="w-3 h-3" />
                  Best Time: Tue 8 PM
                </span>
              </div>

              <div className="space-y-1.5">
                {PREVIEW_HEAT.map((row, rIdx) => (
                  <div key={rIdx} className="grid grid-cols-7 gap-1.5">
                    {row.map((val, cIdx) => (
                      <div
                        key={cIdx}
                        style={{ background: miniCellColor(val) }}
                        className="h-5 rounded-md border border-white/[0.06] shadow-inner"
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>

            {/* Floating Glass Card 3 — Before -> After Caption Snippet */}
            <div className="col-span-12 glass-card p-4 float-a">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 clay-orb bg-gradient-to-br from-[#8134AF] to-[#515BD4] flex items-center justify-center shrink-0">
                  <Wand2 className="w-4 h-4 text-white" />
                </div>
                <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] px-3 py-2">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                      Before
                    </div>
                    <div className="text-xs text-zinc-400 truncate">&ldquo;New post up&rdquo;</div>
                  </div>
                  <div className="rounded-xl bg-gradient-to-r from-[#DD2A7B]/20 to-[#8134AF]/20 border border-[#DD2A7B]/40 px-3 py-2">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-pink-300">
                      After
                    </div>
                    <div className="text-xs font-medium text-white truncate">
                      &ldquo;3 hidden AI tricks nobody told you...&rdquo;
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
