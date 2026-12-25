import { useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { completeOAuthCallback, refreshSession } from './api'
import OnboardingModal from './components/OnboardingModal'
import TopKpiBar from './components/TopKpiBar'
import AnalyticsView from './components/AnalyticsView'
import CoPilotView from './components/CoPilotView'
import InstaPulseLogo from './components/InstaPulseLogo'

const STORAGE_USER_ID_KEY = 'instapulse_ig_user_id'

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

  const persistSession = (data) => {
    setSession(data)
    setActiveView('analytics')
    if (data?.profile?.ig_user_id) {
      localStorage.setItem(STORAGE_USER_ID_KEY, String(data.profile.ig_user_id))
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
        persistSession(data)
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

  const runSilentRefresh = (igUserId, { silent = true } = {}) => {
    if (!igUserId) return
    setIsRefreshing(true)
    if (!silent) {
      setIsOAuthSyncing(true)
      setSyncMessage('Refreshing your Instagram posts, insights, and account multiplier...')
    }
    setError('')

    refreshSession(igUserId)
      .then((data) => {
        setSession(data)
      })
      .catch((err) => {
        if (err.status === 401) {
          localStorage.removeItem(STORAGE_USER_ID_KEY)
          setSession(null)
        }
        setError(err.message || 'Could not refresh your Instagram session.')
      })
      .finally(() => {
        setIsRefreshing(false)
        setIsOAuthSyncing(false)
      })
  }

  // Handle popup callback + returning-user automatic 60-day token refresh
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

    // Returning creator: silently refresh using stored ig_user_id + 60-day SQLite token.
    const savedId = localStorage.getItem(STORAGE_USER_ID_KEY)
    if (savedId && !refreshAttemptedRef.current) {
      refreshAttemptedRef.current = true
      runSilentRefresh(savedId, { silent: false })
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
    localStorage.removeItem(STORAGE_USER_ID_KEY)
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
        onManualRefresh={() => runSilentRefresh(session.profile.ig_user_id, { silent: true })}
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
