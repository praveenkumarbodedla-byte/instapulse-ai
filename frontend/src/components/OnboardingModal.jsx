import { useEffect, useRef, useState } from 'react'
import {
  Instagram,
  Sparkles,
  Clock,
  RefreshCw,
  Loader2,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react'
import { fetchOAuthUrl } from '../api'
import InstaPulseLogo from './InstaPulseLogo'

const VALUE_PILLS = [
  {
    icon: Clock,
    text: 'Audience Activity & Best Time to Post',
    accent: 'text-amber-400',
  },
  {
    icon: Sparkles,
    text: 'AI Reach Predictor & Smart Caption Studio',
    accent: 'text-pink-400',
  },
  {
    icon: RefreshCw,
    text: 'Seamless One-Click Sync & Auto-Refresh',
    accent: 'text-sky-400',
  },
]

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
        setOauthError('Instagram sign-in is temporarily unavailable. Please try again in a moment.')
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
        setOauthError(
          'Please allow popups for this site so Instagram sign-in can open in a secure window.'
        )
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
      setOauthError('Unable to reach the sign-in service right now. Please try again shortly.')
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
    <div className="min-h-screen studio-canvas flex items-center justify-center px-5 py-14 relative overflow-hidden">
      {/* Subtle ambient glow accents */}
      <div className="pointer-events-none absolute -top-28 left-1/3 w-[480px] h-[480px] rounded-full bg-pink-600/12 blur-[140px]" />
      <div className="pointer-events-none absolute bottom-0 right-1/4 w-[420px] h-[420px] rounded-full bg-violet-600/12 blur-[140px]" />

      <div className="w-full max-w-2xl relative z-10 text-center">
        {/* Brand mark */}
        <div className="animate-fade-up flex flex-col items-center mb-8">
          <InstaPulseLogo size="lg" stacked className="mb-6" />

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.09] backdrop-blur-md text-xs font-medium text-zinc-300 mb-6">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            AI Studio Ready
          </div>

          <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.1] text-white mb-5">
            Turn Your Instagram Data Into{' '}
            <span className="ig-gradient-text">Predictable Reach</span>
          </h1>

          <p className="text-base sm:text-lg text-zinc-400 max-w-xl mx-auto leading-relaxed">
            Discover when your audience actually engages, see what drives your top-performing posts,
            and craft high-converting captions — all powered by your real Instagram performance.
          </p>
        </div>

        {/* 3 User-Friendly Value Pills */}
        <div className="animate-fade-up-delay flex flex-wrap items-center justify-center gap-2.5 mb-9">
          {VALUE_PILLS.map(({ icon: Icon, text, accent }) => (
            <div
              key={text}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.04] border border-white/[0.09] backdrop-blur-md text-xs sm:text-[13px] font-medium text-zinc-200 hover:bg-white/[0.07] transition-colors"
            >
              <Icon className={`w-3.5 h-3.5 ${accent} shrink-0`} />
              {text}
            </div>
          ))}
        </div>

        {/* Centerpiece Connect Card */}
        <div className="animate-fade-up-delay studio-card max-w-md mx-auto p-6 sm:p-7 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-[2px] ig-gradient-bg opacity-90" />

          {isWaitingForOAuth && (
            <div className="mb-4 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Loader2 className="w-4 h-4 text-sky-400 animate-spin shrink-0" />
                <span className="text-xs font-medium text-zinc-100 truncate">
                  Waiting for Instagram sign-in...
                </span>
              </div>
              <button
                type="button"
                onClick={handleCancelWaiting}
                className="text-xs font-semibold text-zinc-400 hover:text-white shrink-0 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          {displayError && (
            <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-100 text-left">
              {displayError}
            </div>
          )}

          <button
            onClick={handleConnect}
            disabled={oauthLoading || isLoading || isWaitingForOAuth}
            className="w-full ig-gradient-bg hover:brightness-110 active:scale-[0.985] transition-all text-white font-semibold text-sm sm:text-[15px] py-3.5 px-6 rounded-xl flex items-center justify-center gap-2.5 shadow-xl shadow-pink-600/25 cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed"
          >
            {oauthLoading ? (
              <>
                <Loader2 className="w-4.5 h-4.5 animate-spin" />
                Opening Instagram...
              </>
            ) : isWaitingForOAuth ? (
              <>
                <Loader2 className="w-4.5 h-4.5 animate-spin" />
                Waiting for Sign-In...
              </>
            ) : (
              <>
                <Instagram className="w-5 h-5" />
                Connect with Instagram
                <ArrowRight className="w-4 h-4 opacity-90" />
              </>
            )}
          </button>

          <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-zinc-500">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400/90" />
            Powered by Your Real Instagram Performance · Official Secure Sign-In
          </div>
        </div>
      </div>
    </div>
  )
}
