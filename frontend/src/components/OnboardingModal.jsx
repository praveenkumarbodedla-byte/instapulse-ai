import { useEffect, useRef, useState } from 'react'
import {
  Instagram,
  ArrowRight,
  Loader2,
  TrendingUp,
  Clock,
  Wand2,
} from 'lucide-react'
import { fetchOAuthUrl } from '../api'
import InstaPulseLogo from './InstaPulseLogo'
import LiquidGlassCard from './LiquidGlassCard'
import ViralityDial from './ViralityDial'

const HEAT_MATRIX = [
  [0.16, 0.3, 0.45, 0.32, 0.58, 0.36, 0.2],
  [0.32, 0.56, 0.78, 0.64, 0.92, 0.72, 0.4],
  [0.24, 0.64, 0.98, 0.84, 0.9, 0.68, 0.34],
  [0.16, 0.4, 0.56, 0.46, 0.62, 0.42, 0.2],
]

function igHeatFill(v) {
  if (v > 0.86) return 'linear-gradient(135deg, #F58529, #DD2A7B)'
  if (v > 0.68) return 'rgba(221, 42, 123, 0.8)'
  if (v > 0.46) return 'rgba(129, 52, 175, 0.62)'
  if (v > 0.28) return 'rgba(81, 91, 212, 0.44)'
  return 'rgba(255, 255, 255, 0.06)'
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
        setOauthError('Allow popups to connect Instagram.')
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
    <div className="ig-landing-scene min-h-screen lg:h-screen flex items-center justify-center px-4 sm:px-6 py-8">
      {/* Instagram Sunset-to-Violet Aurora Mesh */}
      <div className="ig-landing-mesh" />

      {/* Giant 3D Liquid-Glass Instagram Camera Emblem Watermark */}
      <div
        className="pointer-events-none fixed inset-0 flex items-center justify-center z-0"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 240 240"
          className="w-[460px] h-[460px] sm:w-[620px] sm:h-[620px] opacity-15 blur-[1px]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="ig-watermark-grad" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#F58529" />
              <stop offset="35%" stopColor="#DD2A7B" />
              <stop offset="70%" stopColor="#8134AF" />
              <stop offset="100%" stopColor="#515BD4" />
            </linearGradient>
          </defs>
          <rect
            x="16"
            y="16"
            width="208"
            height="208"
            rx="58"
            stroke="url(#ig-watermark-grad)"
            strokeWidth="12"
            fill="rgba(255,255,255,0.02)"
          />
          <circle
            cx="120"
            cy="120"
            r="48"
            stroke="url(#ig-watermark-grad)"
            strokeWidth="12"
          />
          <circle cx="176" cy="64" r="11" fill="url(#ig-watermark-grad)" />
        </svg>
      </div>

      {/* 4 Floating 3D Claymorphic Instagram Reaction Orbs in Background Corners */}
      <div className="pointer-events-none hidden md:flex items-center gap-2 clay-reaction-orb drift-orb-a px-4 py-2 text-xs font-semibold text-[#F8FAFC] fixed top-[13%] left-[7%] z-0">
        <span>❤️</span>
        <span className="font-tabular">+2.4K</span>
        <span className="text-[#F8FAFC]/70">Likes</span>
      </div>

      <div className="pointer-events-none hidden md:flex items-center gap-2 clay-reaction-orb drift-orb-b px-4 py-2 text-xs font-semibold text-[#F8FAFC] fixed top-[16%] right-[7%] z-0">
        <span>🔖</span>
        <span className="font-tabular">890</span>
        <span className="text-[#F8FAFC]/70">Saves</span>
      </div>

      <div className="pointer-events-none hidden md:flex items-center gap-2 clay-reaction-orb drift-orb-b px-4 py-2 text-xs font-semibold text-[#F8FAFC] fixed bottom-[12%] left-[8%] z-0">
        <span>📈</span>
        <span className="font-tabular text-emerald-300">+142%</span>
        <span className="text-[#F8FAFC]/70">Reach</span>
      </div>

      <div className="pointer-events-none hidden md:flex items-center gap-2 clay-reaction-orb drift-orb-a px-4 py-2 text-xs font-semibold text-[#F8FAFC] fixed bottom-[14%] right-[8%] z-0">
        <span>🎬</span>
        <span className="text-[#FFD166]">Reel Boost</span>
      </div>

      {/* Compact Centerpiece Multi-Morphism Studio Card */}
      <div className="relative z-10 w-full max-w-4xl flex flex-col items-center text-center animate-rise">
        {/* Top: Compact Studio Pill */}
        <div className="glass-wing !rounded-full px-4 py-2 inline-flex items-center gap-2.5 mb-5">
          <InstaPulseLogo size="sm" />
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] px-2 py-0.5 rounded-full bg-white/10 text-[#F8FAFC]/85">
            Studio
          </span>
          <span className="led-live" />
        </div>

        {/* Sleek Single-Line Headline */}
        <h1 className="font-sans text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#F8FAFC] leading-tight mb-3">
          Turn Instagram Data Into{' '}
          <span className="ig-sunset-text">Viral Reach.</span>
        </h1>

        {/* Concise Sub-line */}
        <p className="text-sm md:text-base text-slate-300/80 max-w-xl mb-6">
          AI reach predictor &amp; caption studio built on your live insights.
        </p>

        {/* Status / Error Feedback */}
        {isWaitingForOAuth && (
          <div className="mb-4 inline-flex items-center gap-3 glass-wing !rounded-full px-4 py-2 text-xs">
            <Loader2 className="w-3.5 h-3.5 text-[#F58529] animate-spin" />
            <span className="text-[#F8FAFC] font-medium">Waiting for Instagram...</span>
            <button
              type="button"
              onClick={handleCancelWaiting}
              className="text-[#FFD166] font-semibold hover:underline cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}

        {displayError && (
          <div className="mb-4 max-w-md rounded-full border border-[#DD2A7B]/45 bg-[#DD2A7B]/15 backdrop-blur-xl px-4 py-2 text-xs text-[#F8FAFC]">
            {displayError}
          </div>
        )}

        {/* Center Action: Tactile 3D Claymorphic + Liquid Glass Button */}
        <button
          onClick={handleConnect}
          disabled={oauthLoading || isLoading || isWaitingForOAuth}
          className="ig-clay-cta px-7 py-3.5 font-sans font-bold text-sm sm:text-base inline-flex items-center gap-2.5 mb-7 cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed"
        >
          <span className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center shadow-inner">
            {oauthLoading || isWaitingForOAuth ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Instagram className="w-4 h-4" />
            )}
          </span>
          <span>
            {oauthLoading
              ? 'Opening...'
              : isWaitingForOAuth
              ? 'Authorizing...'
              : 'Connect with Instagram'}
          </span>
          {!oauthLoading && !isWaitingForOAuth && <ArrowRight className="w-4.5 h-4.5" />}
        </button>

        {/* Bottom Mini-Console: Compact 3-Column Glass & Neumorphic Deck */}
        <LiquidGlassCard className="w-full p-5 sm:p-6 animate-rise-delay">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center text-left">
            {/* Left: Frosted Glassmorphic Mini Activity Heatmap */}
            <div className="glass-wing p-4 space-y-2.5 h-full flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#F8FAFC]/80">
                  Activity Heatmap
                </span>
                <span className="glass-keycap !rounded-full px-2 py-0.5 text-[10px] font-semibold text-[#FFD166] inline-flex items-center gap-1 whitespace-nowrap">
                  <Clock className="w-2.5 h-2.5" />
                  Peak: Tue 8 PM
                </span>
              </div>
              <div className="space-y-1.5">
                {HEAT_MATRIX.map((row, rIdx) => (
                  <div key={rIdx} className="grid grid-cols-7 gap-1">
                    {row.map((val, cIdx) => (
                      <div
                        key={cIdx}
                        style={{ background: igHeatFill(val) }}
                        className="h-4 rounded-[5px] border border-white/[0.06]"
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>

            {/* Middle: Skeuomorphic Metallic-Bezel Virality Dial (94) */}
            <div className="flex flex-col items-center justify-center py-1">
              <ViralityDial score={94} size={132} label="VIRALITY" variant="instagram" />
            </div>

            {/* Right: Neumorphic Recessed Before/After Caption + Claymorphic Lift Badge */}
            <div className="relative pt-2.5 md:pt-0">
              <span className="clay-lift absolute -top-2.5 right-3 z-20 px-3 py-0.5 text-[10px] font-bold font-tabular inline-flex items-center gap-1">
                <TrendingUp className="w-3 h-3" />
                +142% Lift
              </span>
              <div className="neu-console p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <div className="titanium-bezel w-6 h-6 rounded-lg flex items-center justify-center">
                    <Wand2 className="w-3 h-3 text-[#DD2A7B]" />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#F8FAFC]/70">
                    Caption Studio
                  </span>
                </div>
                <div className="rounded-xl bg-black/35 border border-white/[0.05] px-3 py-1.5">
                  <div className="text-[9px] uppercase text-[#F8FAFC]/40">Before</div>
                  <div className="text-xs text-[#F8FAFC]/55 truncate">&ldquo;New post up&rdquo;</div>
                </div>
                <div className="rounded-xl bg-gradient-to-r from-[#F58529]/18 via-[#DD2A7B]/18 to-[#8134AF]/18 border border-[#DD2A7B]/40 px-3 py-1.5">
                  <div className="text-[9px] uppercase text-[#F58529]">After</div>
                  <div className="text-xs font-medium text-[#F8FAFC] truncate">
                    &ldquo;3 hidden hooks that tripled reach...&rdquo;
                  </div>
                </div>
              </div>
            </div>
          </div>
        </LiquidGlassCard>
      </div>
    </div>
  )
}
