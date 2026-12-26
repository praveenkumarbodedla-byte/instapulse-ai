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

const HEAT_MATRIX = [
  [0.14, 0.28, 0.44, 0.3, 0.56, 0.36, 0.18],
  [0.28, 0.54, 0.78, 0.65, 0.92, 0.72, 0.4],
  [0.24, 0.62, 0.98, 0.84, 0.9, 0.66, 0.32],
  [0.16, 0.4, 0.58, 0.48, 0.62, 0.42, 0.2],
]

function previewHeatFill(v) {
  if (v > 0.86) return 'linear-gradient(135deg, #FF5E3A, #FFD166)'
  if (v > 0.68) return 'rgba(0, 245, 212, 0.82)'
  if (v > 0.46) return 'rgba(0, 245, 212, 0.42)'
  if (v > 0.26) return 'rgba(255, 94, 58, 0.34)'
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
  const [tilt, setTilt] = useState({ rx: 6, ry: 0 })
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

  const handleStageMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const px = (e.clientX - rect.left) / rect.width - 0.5
    const py = (e.clientY - rect.top) / rect.height - 0.5
    setTilt({
      rx: Math.max(-7, Math.min(10, 4 - py * 12)),
      ry: Math.max(-10, Math.min(10, px * 14)),
    })
  }

  const handleStageMouseLeave = () => {
    setTilt({ rx: 6, ry: 0 })
  }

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
    <div
      className="cockpit-canvas flex flex-col justify-between px-4 sm:px-6 py-5 lg:h-screen lg:overflow-hidden"
      onMouseMove={handleStageMouseMove}
      onMouseLeave={handleStageMouseLeave}
    >
      {/* Animated caustic light waves */}
      <div className="caustic-layer" />
      <div className="caustic-layer-b" />

      {/* Top Floating Liquid-Glass Header */}
      <header className="relative z-10 flex justify-center animate-rise">
        <LiquidGlassCard className="!rounded-full px-5 py-2.5 inline-flex items-center gap-3">
          <InstaPulseLogo size="sm" slash />
          <span className="led-live" />
        </LiquidGlassCard>
      </header>

      {/* Upper-Center Focal Headline + Centerpiece Jewel CTA */}
      <section className="relative z-10 text-center max-w-4xl mx-auto my-4 sm:my-6 animate-rise">
        <h1 className="font-display font-extrabold text-[40px] sm:text-6xl lg:text-[68px] leading-[0.98] tracking-tight mb-4">
          <span className="block text-[#F8FAFC]">Decode The Algorithm.</span>
          <span className="block solar-gradient-text">Engineer Virality.</span>
        </h1>

        <p className="text-sm sm:text-base text-[#F8FAFC]/65 font-medium mb-6">
          Your live Instagram intelligence &amp; AI caption engine.
        </p>

        {/* Optional Status / Error */}
        {isWaitingForOAuth && (
          <div className="mb-4 mx-auto inline-flex items-center gap-3 glass-wing !rounded-full px-4 py-2 text-xs">
            <Loader2 className="w-3.5 h-3.5 text-[#00F5D4] animate-spin" />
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
          <div className="mb-4 mx-auto max-w-md rounded-full border border-[#FF5E3A]/45 bg-[#FF5E3A]/15 backdrop-blur-xl px-4 py-2 text-xs text-[#F8FAFC]">
            {displayError}
          </div>
        )}

        {/* Centerpiece Sculptural 3D Claymorphic-Liquid-Glass Jewel CTA */}
        <div className="flex justify-center">
          <button
            onClick={handleConnect}
            disabled={oauthLoading || isLoading || isWaitingForOAuth}
            className="clay-jewel-cta px-8 py-4 font-display font-extrabold text-base sm:text-lg inline-flex items-center gap-3 cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed"
          >
            <span className="w-8 h-8 rounded-full bg-[#05050A]/20 flex items-center justify-center shadow-inner">
              {oauthLoading || isWaitingForOAuth ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Instagram className="w-4.5 h-4.5" />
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
        </div>
      </section>

      {/* Lower-Center 3D Orbiting Multi-Morphism Cockpit Deck */}
      <section className="relative z-10 w-full max-w-5xl mx-auto animate-rise-delay pb-1">
        <div style={{ perspective: '1200px' }}>
          <div
            style={{
              transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              transition: 'transform 0.25s ease-out',
            }}
            className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center"
          >
            {/* Left Wing — Frosted Glassmorphic Heatmap Card */}
            <div className="md:col-span-4 glass-wing p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-tabular text-[10px] font-bold uppercase tracking-[0.14em] text-[#F8FAFC]/70">
                  Activity Grid
                </span>
                <span className="glass-keycap !rounded-full px-2.5 py-0.5 text-[10px] font-bold text-[#FFD166] inline-flex items-center gap-1">
                  <Clock className="w-2.5 h-2.5" />
                  Peak: Tue 8 PM
                </span>
              </div>
              <div className="space-y-1.5">
                {HEAT_MATRIX.map((row, rIdx) => (
                  <div key={rIdx} className="grid grid-cols-7 gap-1.5">
                    {row.map((val, cIdx) => (
                      <div
                        key={cIdx}
                        style={{ background: previewHeatFill(val) }}
                        className="h-5 rounded-[6px] border border-white/[0.07]"
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>

            {/* Center Piece — Skeuomorphic Camera-Aperture & Virality Dial */}
            <LiquidGlassCard className="md:col-span-4 p-5 flex flex-col items-center justify-center relative">
              <div className="w-full flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-1.5 font-tabular text-[10px] uppercase tracking-[0.14em] text-[#00F5D4]">
                  <span className="led-live" />
                  Telemetry
                </span>
                <span className="font-tabular text-[10px] text-[#F8FAFC]/50">CH-01</span>
              </div>
              <ViralityDial score={94} size={142} label="VIRALITY" />
            </LiquidGlassCard>

            {/* Right Wing — Neumorphic Recessed Caption Console + Floating Claymorphic Lift Pill */}
            <div className="md:col-span-4 relative pt-3 md:pt-0">
              <span className="clay-lift absolute -top-1 right-3 z-20 px-3.5 py-1 text-[11px] font-bold font-tabular inline-flex items-center gap-1">
                <TrendingUp className="w-3 h-3" />
                +142% Lift
              </span>
              <div className="neu-console p-4 space-y-2.5">
                <div className="flex items-center gap-2">
                  <div className="titanium-bezel w-7 h-7 rounded-lg flex items-center justify-center">
                    <Wand2 className="w-3.5 h-3.5 text-[#00F5D4]" />
                  </div>
                  <span className="font-tabular text-[10px] font-bold uppercase tracking-[0.14em] text-[#F8FAFC]/65">
                    Caption Deck
                  </span>
                </div>
                <div className="rounded-xl bg-black/40 border border-white/[0.05] px-3 py-2">
                  <div className="font-tabular text-[9px] uppercase text-[#F8FAFC]/40">Before</div>
                  <div className="text-xs text-[#F8FAFC]/55 truncate">&ldquo;New post&rdquo;</div>
                </div>
                <div className="rounded-xl bg-gradient-to-r from-[#FF5E3A]/20 via-[#FFD166]/10 to-[#00F5D4]/20 border border-[#00F5D4]/35 px-3 py-2">
                  <div className="font-tabular text-[9px] uppercase text-[#00F5D4]">After</div>
                  <div className="text-xs font-semibold text-[#F8FAFC] truncate">
                    &ldquo;3 hidden tricks...&rdquo;
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Physical Skeuomorphic Glass Keycaps */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <div className="glass-keycap px-4 py-2 inline-flex items-center gap-2 text-xs font-semibold cursor-default">
            <Zap className="w-3.5 h-3.5 text-[#FFD166]" />
            Live Sync
          </div>
          <div className="glass-keycap px-4 py-2 inline-flex items-center gap-2 text-xs font-semibold cursor-default">
            <Target className="w-3.5 h-3.5 text-[#FF5E3A]" />
            Reach Dial
          </div>
          <div className="glass-keycap px-4 py-2 inline-flex items-center gap-2 text-xs font-semibold cursor-default">
            <Sparkles className="w-3.5 h-3.5 text-[#00F5D4]" />
            AI Studio
          </div>
        </div>
      </section>
    </div>
  )
}
