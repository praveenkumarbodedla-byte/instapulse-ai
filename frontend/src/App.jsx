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
  const oauthAttemptedRef = useRef(false)
  const refreshAttemptedRef = useRef(false)

  const persistSession = (data, { switchToAnalytics = false } = {}) => {
    setSession(data)
    if (switchToAnalytics) setActiveView('analytics')
    if (data?.profile?.ig_user_id) {
      localStorage.setItem(STORAGE_USER_ID_KEY, String(data.profile.ig_user_id))
    }
    if (data?.long_lived_token) {
      localStorage.setItem(STORAGE_TOKEN_KEY, String(data.long_lived_token))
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
      'Syncing your Instagram posts, audience activity, and top performance insights...'
    )
    setIsLoading(true)
    setError('')

    completeOAuthCallback({ code })
      .then((data) => {
        persistSession(data, { switchToAnalytics: true })
      })
      .catch((err) => {
        oauthAttemptedRef.current = false
        setError(err.message || 'Could not complete Instagram sign-in. Please try again.')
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
      setSyncMessage('Updating your latest Instagram posts and insights...')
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
          if (!isAutoLoad) {
            setError('Your session has expired. Please sign in with Instagram again.')
          }
          return
        }
        if (!isAutoLoad) {
          setError('Unable to refresh right now. Please try again in a moment.')
        }
      })
      .finally(() => {
        setIsRefreshing(false)
        setIsOAuthSyncing(false)
      })
  }

  // Handle popup callback + seamless auto-refresh on page load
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
      setError('Instagram sign-in was cancelled. Click Connect with Instagram to try again.')
      window.history.replaceState({}, document.title, window.location.pathname)
      return
    }

    if (code) {
      window.history.replaceState({}, document.title, window.location.pathname)
      exchangeOAuthCode(code)
      return
    }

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

  // Listen for popup completion message
  useEffect(() => {
    const handleMessage = (event) => {
      if (event.origin !== window.location.origin) return
      const payload = event.data
      if (!payload || typeof payload !== 'object') return

      if (payload.type === 'OAUTH_CODE' && payload.code) {
        exchangeOAuthCode(payload.code)
      } else if (payload.type === 'OAUTH_ERROR') {
        setIsWaitingForOAuth(false)
        setError('Instagram sign-in was cancelled. Click Connect with Instagram to try again.')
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
      <div className="aurora-canvas text-white flex items-center justify-center px-5">
        <div className="aurora-orb aurora-orb-orange" />
        <div className="aurora-orb aurora-orb-pink" />
        <div className="aurora-orb aurora-orb-purple" />
        <div className="relative z-10 glass-card p-9 max-w-sm w-full text-center flex flex-col items-center">
          <InstaPulseLogo size="md" stacked className="mb-6" />
          <div className="w-12 h-12 rounded-full ig-story-ring flex items-center justify-center mb-4">
            <div className="w-full h-full rounded-full bg-[#07060E] flex items-center justify-center">
              <Loader2 className="w-5 h-5 text-white animate-spin" />
            </div>
          </div>
          <h2 className="font-display text-lg font-bold text-white mb-1">
            Syncing Studio
          </h2>
          <p className="text-xs text-zinc-400">{syncMessage}</p>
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
    <div className="aurora-canvas text-white flex flex-col">
      <div className="aurora-orb aurora-orb-orange" />
      <div className="aurora-orb aurora-orb-pink" />
      <div className="aurora-orb aurora-orb-purple" />
      <div className="aurora-orb aurora-orb-indigo" />

      <div className="relative z-10 flex-1 flex flex-col">
        <TopKpiBar
          profile={session.profile}
          activeView={activeView}
          onChangeView={setActiveView}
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

        <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 py-6">
          {error && (
            <div className="mb-5 rounded-2xl border border-rose-500/40 bg-rose-500/15 backdrop-blur-xl px-4 py-3 text-xs text-rose-100">
              {error}
            </div>
          )}

          {activeView === 'analytics' ? (
            <AnalyticsView profile={session.profile} analytics={session.analytics} />
          ) : (
            <CoPilotView profile={session.profile} keywords={session.keywords} />
          )}
        </main>
      </div>
    </div>
  )
}
