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
import LiquidGlassCard from './LiquidGlassCard'
import ViralityDial from './ViralityDial'

const KEYCAP_CHIPS = [
  { icon: Zap, label: 'Instant Sync', color: 'text-[#F59E0B]' },
  { icon: Target, label: 'Reach Dial', color: 'text-[#EC4899]' },
  { icon: Sparkles, label: 'Caption Studio', color: 'text-[#A78BFA]' },
]

const PREVIEW_HEAT = [
  [0.16, 0.28, 0.42, 0.25, 0.56, 0.36, 0.18],
  [0.32, 0.54, 0.78, 0.65, 0.9, 0.74, 0.4],
  [0.24, 0.62, 0.96, 0.8, 0.92, 0.7, 0.35],
  [0.15, 0.38, 0.55, 0.46, 0.62, 0.4, 0.2],
]

function cellFill(v) {
  if (v > 0.82) return 'linear-gradient(135deg, #F59E0B, #EC4899)'
  if (v > 0.62) return 'rgba(236, 72, 153, 0.82)'
  if (v > 0.42) return 'rgba(124, 58, 237, 0.66)'
  if (v > 0.26) return 'rgba(124, 58, 237, 0.34)'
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
    <div className="studio-space flex items-center justify-center px-6 py-8 lg:py-0 lg:h-screen">
      {/* Ambient prism aurora light orbs */}
      <div className="prism-orb prism-orb-violet" />
      <div className="prism-orb prism-orb-magenta" />
      <div className="prism-orb prism-orb-amber" />

      <div className="relative z-10 w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left Column — Action & Hook */}
        <div className="lg:col-span-6 flex flex-col items-start animate-rise">
          {/* Layer 3: Claymorphic App Pill */}
          <div className="clay-brand-pill px-4 py-2 mb-7 inline-flex items-center">
            <InstaPulseLogo size="sm" />
          </div>

          {/* Display Headline */}
          <h1 className="font-display text-5xl sm:text-6xl xl:text-[64px] font-extrabold leading-[1.03] text-[#F8FAFC] mb-5">
            Predict. Rewrite.
            <br />
            <span className="prism-gradient-text">Go Viral.</span>
          </h1>

          {/* One 8-word line */}
          <p className="text-base sm:text-lg text-[#94A3B8] font-medium mb-8">
            AI reach intelligence trained on your real Instagram.
          </p>

          {/* Waiting Status Pill */}
          {isWaitingForOAuth && (
            <div className="mb-4 glass-layer !rounded-2xl px-4 py-3 flex items-center gap-3 w-full max-w-sm">
              <Loader2 className="w-4 h-4 text-[#F59E0B] animate-spin shrink-0" />
              <span className="text-xs font-medium text-[#F8FAFC] flex-1">
                Waiting for Instagram...
              </span>
              <button
                type="button"
                onClick={handleCancelWaiting}
                className="text-xs font-semibold text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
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

          {/* Layer 3: Centerpiece Claymorphic + Liquid Glass CTA */}
          <button
            onClick={handleConnect}
            disabled={oauthLoading || isLoading || isWaitingForOAuth}
            className="clay-cta px-8 py-4 text-[#F8FAFC] font-display font-bold text-base sm:text-lg inline-flex items-center gap-3 cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed"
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

          {/* Layer 5: 3 Minimal Glass Keycap Chips */}
          <div className="mt-9 flex flex-wrap items-center gap-3">
            {KEYCAP_CHIPS.map(({ icon: Icon, label, color }) => (
              <div
                key={label}
                className="keycap px-3.5 py-2 inline-flex items-center gap-2 text-xs font-semibold"
              >
                <Icon className={`w-3.5 h-3.5 ${color}`} />
                {label}
              </div>
            ))}
          </div>
        </div>

        {/* Right Column — Interactive 3D Liquid Glass & Skeuomorphic Console Preview */}
        <div className="lg:col-span-6 console-stage animate-rise-delay">
          <div className="console-tilt max-w-xl mx-auto">
            <LiquidGlassCard className="p-6 space-y-5">
              {/* Console Hardware Header Bar */}
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <span className="led-emerald" />
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#94A3B8]">
                    Live Sync Console
                  </span>
                </div>
                <span className="clay-lift-badge px-3 py-1 text-[11px] font-bold font-tabular inline-flex items-center gap-1">
                  <TrendingUp className="w-3 h-3" />
                  +142% Reach Lift
                </span>
              </div>

              {/* Top Console Row: Hardware Virality Dial + Mini Glass Heatmap */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-5 flex flex-col items-center gap-2.5">
                  <ViralityDial score={94} size={136} label="VIRALITY" />
                  <div className="text-[10px] font-tabular text-[#94A3B8]">
                    Est. <span className="text-[#F8FAFC] font-bold">48,920</span> reach
                  </div>
                </div>

                {/* Layer 2: Mini Glassmorphic Heatmap */}
                <div className="sm:col-span-7 glass-layer p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#F8FAFC]">
                      Audience Activity
                    </span>
                    <span className="keycap !rounded-full px-2.5 py-0.5 text-[10px] font-bold text-[#F59E0B] inline-flex items-center gap-1">
                      <Clock className="w-2.5 h-2.5" />
                      Tue 8 PM
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {PREVIEW_HEAT.map((row, rIdx) => (
                      <div key={rIdx} className="grid grid-cols-7 gap-1.5">
                        {row.map((val, cIdx) => (
                          <div
                            key={cIdx}
                            style={{ background: cellFill(val) }}
                            className="h-5 rounded-[6px] border border-white/[0.06]"
                          />
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Layer 4: Neumorphic Before -> After Caption Card */}
              <div className="neu-well p-4 flex items-center gap-3.5">
                <div className="w-10 h-10 metal-bezel rounded-xl flex items-center justify-center shrink-0">
                  <Wand2 className="w-4 h-4 text-[#EC4899]" />
                </div>
                <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-black/30 border border-white/[0.05] px-3 py-2">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-[#94A3B8]">
                      Before
                    </div>
                    <div className="text-xs text-[#94A3B8] truncate">&ldquo;New post up&rdquo;</div>
                  </div>
                  <div className="rounded-xl bg-gradient-to-r from-[#EC4899]/18 to-[#7C3AED]/18 border border-[#EC4899]/35 px-3 py-2">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-pink-300">
                      After
                    </div>
                    <div className="text-xs font-medium text-[#F8FAFC] truncate">
                      &ldquo;3 hidden AI tricks nobody told you...&rdquo;
                    </div>
                  </div>
                </div>
              </div>
            </LiquidGlassCard>
          </div>
        </div>
      </div>
    </div>
  )
}
