import { useEffect, useRef, useState } from 'react'
import {
  Instagram,
  Sparkles,
  BarChart3,
  ShieldCheck,
  Loader2,
  ExternalLink,
  RefreshCw,
} from 'lucide-react'
import { fetchOAuthUrl } from '../api'
import InstaPulseLogo from './InstaPulseLogo'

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
        setOauthError(
          data.message || 'META_LOGIN_URL is not configured in backend/.env yet.'
        )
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
          'Popup blocked by your browser. Please allow popups for this site and click "Connect with Instagram" again.'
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
    } catch (err) {
      setOauthError(err.message || 'Failed to fetch Meta OAuth login URL.')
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
    <div className="min-h-screen bg-[#000000] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        {/* Centered Brand Logo */}
        <div className="text-center mb-8 flex flex-col items-center">
          <InstaPulseLogo size="lg" stacked className="mb-4" />
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#121212] border border-[#262626] text-[11px] font-medium text-[#A8A8A8]">
            <span className="w-2 h-2 rounded-full bg-[#00BA7C]" />
            Meta Graph API · XGBoost · SHAP · Gemini 2.5 Flash
          </div>
        </div>

        {/* Single Clean Instagram-Themed OAuth 2.0 Card */}
        <div className="ig-card p-8 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-[3px] ig-gradient-bg" />

          <div className="flex items-center justify-between mb-6">
            <div className="w-12 h-12 rounded-2xl ig-gradient-bg flex items-center justify-center shadow-lg shadow-[#dc2743]/30">
              <Instagram className="w-6 h-6 text-white" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#0095F6]/12 text-[#0095F6] border border-[#0095F6]/30">
              Official OAuth 2.0
            </span>
          </div>

          <h1 className="text-xl font-bold text-[#F5F5F5] mb-2">Connect with Instagram</h1>
          <p className="text-sm text-[#A8A8A8] leading-relaxed mb-6">
            Authorize your Instagram Business or Creator account to sync your real profile,
            60-day long-lived token, audience active hours, and last 50–100 posts with verified
            reach, save, and share insights.
          </p>

          <ul className="space-y-3 text-xs text-[#A8A8A8] mb-7 bg-[#1C1C1E] border border-[#262626] rounded-xl p-4">
            <li className="flex items-center gap-2.5">
              <BarChart3 className="w-4 h-4 text-[#E1306C] shrink-0" />
              <span>Real EDA insights &amp; Day × Hour active heatmap</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-[#F77737] shrink-0" />
              <span>SHAP explainability &amp; Gemini 2.5 Flash optimizer</span>
            </li>
            <li className="flex items-center gap-2.5">
              <RefreshCw className="w-4 h-4 text-[#0095F6] shrink-0" />
              <span>60-day persistent token with automatic sync</span>
            </li>
            <li className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#00BA7C] shrink-0" />
              <span>Zero synthetic or demo data — 100% live metrics</span>
            </li>
          </ul>

          {/* Waiting Status Indicator */}
          {isWaitingForOAuth && (
            <div className="mb-5 rounded-xl border border-[#0095F6]/40 bg-[#1C1C1E] px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Loader2 className="w-4 h-4 text-[#0095F6] animate-spin shrink-0" />
                <div className="text-xs text-[#F5F5F5] truncate">
                  Waiting for Instagram authorization...
                </div>
              </div>
              <button
                type="button"
                onClick={handleCancelWaiting}
                className="text-[11px] font-semibold text-[#A8A8A8] hover:text-[#F5F5F5] shrink-0 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          {displayError && (
            <div className="mb-5 rounded-xl border border-[#ED4956]/40 bg-[#ED4956]/10 px-3.5 py-2.5 text-xs text-[#F5F5F5]">
              {displayError}
            </div>
          )}

          <button
            onClick={handleConnect}
            disabled={oauthLoading || isLoading || isWaitingForOAuth}
            className="w-full ig-gradient-bg hover:opacity-92 active:scale-[0.99] transition-all text-white text-sm font-semibold py-3.5 px-4 rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-[#dc2743]/25 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {oauthLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Opening Meta Popup...
              </>
            ) : isWaitingForOAuth ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Waiting for Auth...
              </>
            ) : (
              <>
                <Instagram className="w-4 h-4" />
                Connect with Instagram
                <ExternalLink className="w-3.5 h-3.5 opacity-85" />
              </>
            )}
          </button>

          <p className="text-[11px] text-[#737373] text-center mt-4">
            Opens securely in a popup window · Your token stays encrypted in the backend SQLite store
          </p>
        </div>
      </div>
    </div>
  )
}
