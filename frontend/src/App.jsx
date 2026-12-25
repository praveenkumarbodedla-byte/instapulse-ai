import { useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { completeOAuthCallback, refreshSession } from './api'
import OnboardingModal from './components/OnboardingModal'
import TopKpiBar from './components/TopKpiBar'
import AnalyticsView from './components/AnalyticsView'
import CoPilotView from './components/CoPilotView'
import InstaPulseLogo from './components/InstaPulseLogo'

const STORAGE_USER_ID_KEY = 'instapulse_ig_user_id'
const STORAGE_TOKEN_KEY = 'instapulse_long_lived_token'
const STORAGE_TOKEN_EXP_KEY = 'instapulse_token_expires_at'

function clearStoredSession() {
  localStorage.removeItem(STORAGE_USER_ID_KEY)
  localStorage.removeItem(STORAGE_TOKEN_KEY)
  localStorage.removeItem(STORAGE_TOKEN_EXP_KEY)
}

export default function App() {
  const [session, setSession] = useState(null)
  const [activeView, setActiveView] = useState('analytics')
  const [isLoading, setIsLoading] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isWaitingForOAuth, setIsWaitingForOAuth] = useState(false)
  const [isOAuthSyncing, setIsOAuthSyncing] = useState(false)
  const [syncMessage, setSyncMessage] = useState('')
  const [error, setError] = useState('')
  const [geminiApiKey, setGeminiApiKey] = useState(
    () => localStorage.getItem('instapulse_gemini_key') || ''
  )
  const oauthAttemptedRef = useRef(false)
  const refreshAttemptedRef = useRef(false)

  useEffect(() => {
    localStorage.setItem('instapulse_gemini_key', geminiApiKey)
  }, [geminiApiKey])

  const persistSession = (data, { switchToAnalytics = false } = {}) => {
    setSession(data)
    if (switchToAnalytics) setActiveView('analytics')
    if (data?.profile?.ig_user_id) {
      localStorage.setItem(STORAGE_USER_ID_KEY, String(data.profile.ig_user_id))
    }
    const token = data?.long_lived_token
    if (token) {
      localStorage.setItem(STORAGE_TOKEN_KEY, String(token))
    }
    const exp = data?.token_expires_at || data?.profile?.token_expires_at
    if (exp) {
      localStorage.setItem(STORAGE_TOKEN_EXP_KEY, String(exp))
    }
  }

  const exchangeOAuthCode = (code) => {
    if (!code || oauthAttemptedRef.current) return
    oauthAttemptedRef.current = true
    setIsWaitingForOAuth(false)
    setIsOAuthSyncing(true)
    setSyncMessage(
      'Exchanging your OAuth code for a 60-day long-lived token, syncing your last 50–100 posts and insights, and computing SHAP importances...'
    )
    setIsLoading(true)
    setError('')

    completeOAuthCallback({ code })
      .then((data) => {
        persistSession(data, { switchToAnalytics: true })
      })
      .catch((err) => {
        oauthAttemptedRef.current = false
        setError(`Instagram OAuth sync failed: ${err.message}`)
      })
      .finally(() => {
        setIsOAuthSyncing(false)
        setIsLoading(false)
      })
  }

  const runSilentRefresh = (
    igUserId,
    longLivedToken = '',
    tokenExpiresAt = '',
    { isAutoLoad = false, showOverlay = false } = {}
  ) => {
    if (!igUserId && !longLivedToken) return
    setIsRefreshing(true)
    if (showOverlay) {
      setIsOAuthSyncing(true)
      setSyncMessage('Refreshing your Instagram posts, insights, and account multiplier...')
    }
    if (!isAutoLoad) setError('')

    refreshSession(igUserId, longLivedToken, tokenExpiresAt)
      .then((data) => {
        persistSession(data)
        setError('')
      })
      .catch((err) => {
        if (err.status === 401 || err.status === 404) {
          clearStoredSession()
          setSession(null)
          // Silently return to the Connect screen on auto-load when session is missing/expired.
          if (!isAutoLoad) {
            setError(err.message || 'Your Instagram session expired. Please reconnect.')
          }
          return
        }
        if (!isAutoLoad) {
          setError(err.message || 'Could not refresh your Instagram session.')
        }
      })
      .finally(() => {
        setIsRefreshing(false)
        setIsOAuthSyncing(false)
      })
  }

  // Handle popup callback + returning-user automatic refresh (with stateless token fallback)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const code = params.get('code')
    const oauthErr = params.get('error_description') || params.get('error')
    const isPopup = Boolean(window.opener && window.opener !== window)

    if (isPopup && (code || oauthErr)) {
      if (code) {
        window.opener.postMessage({ type: 'OAUTH_CODE', code }, window.location.origin)
      } else {
        window.opener.postMessage({ type: 'OAUTH_ERROR', error: oauthErr }, window.location.origin)
      }
      window.close()
      return
    }

    if (oauthErr) {
      setError(`Instagram authorization cancelled or failed: ${oauthErr}`)
      window.history.replaceState({}, document.title, window.location.pathname)
      return
    }

    if (code) {
      window.history.replaceState({}, document.title, window.location.pathname)
      exchangeOAuthCode(code)
      return
    }

    // Returning creator: pass stored ig_user_id + stateless 60-day token fallback.
    const savedId = localStorage.getItem(STORAGE_USER_ID_KEY) || ''
    const savedToken = localStorage.getItem(STORAGE_TOKEN_KEY) || ''
    const savedExp = localStorage.getItem(STORAGE_TOKEN_EXP_KEY) || ''
    if ((savedId || savedToken) && !refreshAttemptedRef.current) {
      refreshAttemptedRef.current = true
      runSilentRefresh(savedId, savedToken, savedExp, {
        isAutoLoad: true,
        showOverlay: true,
      })
    }
  }, [])

  // Listen for OAUTH_CODE / OAUTH_ERROR posted from the Meta popup window
  useEffect(() => {
    const handleMessage = (event) => {
      if (event.origin !== window.location.origin) return
      const payload = event.data
      if (!payload || typeof payload !== 'object') return

      if (payload.type === 'OAUTH_CODE' && payload.code) {
        exchangeOAuthCode(payload.code)
      } else if (payload.type === 'OAUTH_ERROR') {
        setIsWaitingForOAuth(false)
        setError(`Instagram authorization cancelled or failed: ${payload.error || 'Unknown error'}`)
      }
    }

    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [])

  const handleDisconnect = () => {
    oauthAttemptedRef.current = false
    refreshAttemptedRef.current = false
    clearStoredSession()
    setSession(null)
    setActiveView('analytics')
    setIsWaitingForOAuth(false)
    setError('')
  }

  if (isOAuthSyncing) {
    return (
      <div className="min-h-screen bg-[#000000] text-[#F5F5F5] flex items-center justify-center px-4">
        <div className="ig-card p-8 sm:p-10 max-w-md w-full text-center flex flex-col items-center">
          <InstaPulseLogo size="md" stacked className="mb-6" />
          <div className="w-12 h-12 rounded-full ig-story-ring flex items-center justify-center mb-5">
            <div className="w-full h-full rounded-full bg-[#000000] flex items-center justify-center">
              <Loader2 className="w-5 h-5 text-[#F5F5F5] animate-spin" />
            </div>
          </div>
          <h2 className="text-lg font-bold text-[#F5F5F5] mb-2">
            Syncing Live Instagram Data
          </h2>
          <p className="text-xs text-[#A8A8A8] leading-relaxed">{syncMessage}</p>
        </div>
      </div>
    )
  }

  if (!session) {
    return (
      <OnboardingModal
        isWaitingForOAuth={isWaitingForOAuth}
        onStartOAuthWait={() => {
          setError('')
          setIsWaitingForOAuth(true)
        }}
        onCancelOAuthWait={() => setIsWaitingForOAuth(false)}
        isLoading={isLoading}
        error={error}
      />
    )
  }

  return (
    <div className="min-h-screen bg-[#000000] text-[#F5F5F5] flex flex-col">
      <TopKpiBar
        profile={session.profile}
        keywords={session.keywords}
        envGeminiConfigured={Boolean(session.model_info?.env_gemini_configured)}
        activeView={activeView}
        onChangeView={setActiveView}
        geminiApiKey={geminiApiKey}
        onChangeGeminiKey={setGeminiApiKey}
        isRefreshing={isRefreshing}
        onManualRefresh={() =>
          runSilentRefresh(
            session.profile.ig_user_id,
            localStorage.getItem(STORAGE_TOKEN_KEY) || '',
            localStorage.getItem(STORAGE_TOKEN_EXP_KEY) || '',
            { isAutoLoad: false, showOverlay: false }
          )
        }
        onDisconnect={handleDisconnect}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        {error && (
          <div className="mb-5 rounded-xl border border-[#ED4956]/40 bg-[#ED4956]/10 px-4 py-3 text-xs text-[#F5F5F5]">
            {error}
          </div>
        )}

        {activeView === 'analytics' ? (
          <AnalyticsView analytics={session.analytics} />
        ) : (
          <CoPilotView
            profile={session.profile}
            keywords={session.keywords}
            geminiApiKey={geminiApiKey}
            envGeminiConfigured={Boolean(session.model_info?.env_gemini_configured)}
          />
        )}
      </main>
    </div>
  )
}
