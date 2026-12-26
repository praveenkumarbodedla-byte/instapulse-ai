import { useEffect, useRef, useState } from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'
import { completeOAuthCallback, refreshSession } from './api'
import OnboardingModal from './components/OnboardingModal'
import SidebarRail from './components/SidebarRail'
import OverviewHeader from './components/OverviewHeader'
import OverviewView from './components/OverviewView'
import OverviewSkeleton from './components/OverviewSkeleton'
import DraftConfirmModal from './components/DraftConfirmModal'
import AnalyticsView from './components/AnalyticsView'
import CoPilotView from './components/CoPilotView'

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
  const [activeView, setActiveView] = useState('overview')
  const [isLoading, setIsLoading] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isWaitingForOAuth, setIsWaitingForOAuth] = useState(false)
  const [isOAuthSyncing, setIsOAuthSyncing] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const [error, setError] = useState('')

  // Account-scoped Overview state (reset on account switch / sign-out)
  const [dateRange, setDateRange] = useState('30d')
  const [sortMode, setSortMode] = useState('top')
  const [selectedReelId, setSelectedReelId] = useState(null)
  const [focusedPost, setFocusedPost] = useState(null)
  const overviewScrollRef = useRef(0)

  // Lifted Caption Studio draft state (preserved across tab switches)
  const [draftCaption, setDraftCaption] = useState('')
  const [mediaType, setMediaType] = useState('reel')
  const [studioContext, setStudioContext] = useState('')
  const [pendingIdea, setPendingIdea] = useState(null)

  const oauthAttemptedRef = useRef(false)
  const refreshAttemptedRef = useRef(false)

  const resetWorkspaceState = () => {
    setDateRange('30d')
    setSortMode('top')
    setSelectedReelId(null)
    setFocusedPost(null)
    setDraftCaption('')
    setMediaType('reel')
    setStudioContext('')
    setPendingIdea(null)
    overviewScrollRef.current = 0
  }

  const persistSession = (data, { switchToOverview = false } = {}) => {
    const prevId = session?.profile?.ig_user_id
    const nextId = data?.profile?.ig_user_id
    if (prevId && nextId && String(prevId) !== String(nextId)) {
      resetWorkspaceState()
    }
    setSession(data)
    setLoadFailed(false)
    if (switchToOverview) setActiveView('overview')
    if (nextId) {
      localStorage.setItem(STORAGE_USER_ID_KEY, String(nextId))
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
    setLoadFailed(false)
    setIsLoading(true)
    setError('')

    completeOAuthCallback({ code })
      .then((data) => {
        resetWorkspaceState()
        persistSession(data, { switchToOverview: true })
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
    }
    if (!isAutoLoad) setError('')

    refreshSession(igUserId, longLivedToken, tokenExpiresAt)
      .then((data) => {
        persistSession(data, { switchToOverview: showOverlay && !session })
        setError('')
      })
      .catch((err) => {
        if (err.status === 401 || err.status === 404) {
          clearStoredSession()
          setSession(null)
          resetWorkspaceState()
          setLoadFailed(false)
          if (!isAutoLoad) {
            setError('Your session has expired. Please reconnect with Instagram.')
          }
          return
        }
        if (isAutoLoad && !session) {
          setLoadFailed(true)
        }
        setError(err.message || 'Unable to sync your Instagram data right now. Please try again.')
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

  const handleChangeView = (nextView) => {
    if (activeView === 'overview' && nextView !== 'overview') {
      overviewScrollRef.current = window.scrollY || 0
    }
    setActiveView(nextView)
    if (nextView === 'overview') {
      requestAnimationFrame(() => {
        window.scrollTo({ top: overviewScrollRef.current, behavior: 'auto' })
      })
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' })
    }
  }

  const handleOpenStudioPreservingDraft = () => {
    // Open Caption Studio with no preset selected; preserve any unsaved draft.
    setMediaType('reel')
    handleChangeView('copilot')
  }

  const applyIdeaToStudio = ({ draft, label }) => {
    setMediaType('reel')
    setDraftCaption(draft)
    setStudioContext(label)
    setPendingIdea(null)
    handleChangeView('copilot')
  }

  const requestIdeaIntoStudio = ({ draft, label }) => {
    const hasUnsaved = draftCaption.trim().length > 0 && draftCaption.trim() !== draft.trim()
    if (hasUnsaved) {
      setPendingIdea({ draft, label })
      return
    }
    applyIdeaToStudio({ draft, label })
  }

  const handleSelectIdea = (idea) => {
    requestIdeaIntoStudio({
      draft: idea.idea,
      label: idea.title,
    })
  }

  const handleWriteSimilar = (reel) => {
    const captionText = String(reel?.caption || '').trim()
    const draft = captionText
      ? `Inspired by this Reel:\n${captionText}`
      : 'Write a fresh hook inspired by your top-performing Reel.'
    const shortTitle = captionText
      ? captionText.split('\n')[0].slice(0, 48)
      : 'Selected Reel'
    requestIdeaIntoStudio({
      draft,
      label: shortTitle,
    })
  }

  const handleViewInsights = (reel) => {
    setFocusedPost(reel || null)
    handleChangeView('analytics')
  }

  const handleDisconnect = () => {
    oauthAttemptedRef.current = false
    refreshAttemptedRef.current = false
    clearStoredSession()
    setSession(null)
    resetWorkspaceState()
    setActiveView('overview')
    setIsWaitingForOAuth(false)
    setLoadFailed(false)
    setError('')
  }

  const handleManualRefresh = () => {
    if (!session) {
      const savedId = localStorage.getItem(STORAGE_USER_ID_KEY) || ''
      const savedToken = localStorage.getItem(STORAGE_TOKEN_KEY) || ''
      const savedExp = localStorage.getItem(STORAGE_TOKEN_EXP_KEY) || ''
      runSilentRefresh(savedId, savedToken, savedExp, { isAutoLoad: false, showOverlay: true })
      return
    }
    runSilentRefresh(
      session.profile.ig_user_id,
      localStorage.getItem(STORAGE_TOKEN_KEY) || '',
      localStorage.getItem(STORAGE_TOKEN_EXP_KEY) || '',
      { isAutoLoad: false, showOverlay: false }
    )
  }

  // Quiet loading skeleton — never flash the first-Reel screen while loading!
  if (isOAuthSyncing) {
    return <OverviewSkeleton />
  }

  // Failed initial load with saved credentials — clear retry or reconnect action
  if (!session && loadFailed) {
    return (
      <div className="ov-shell flex items-center justify-center p-5">
        <div className="max-w-md w-full rounded-2xl bg-[#101214] border border-white/[0.12] p-7 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#D4FF39]/12 border border-[#D4FF39]/30 mx-auto flex items-center justify-center">
            <AlertCircle className="w-6 h-6 text-[#D4FF39]" />
          </div>
          <h1 className="text-xl font-bold text-[#FAFBF6]">Couldn’t load your account</h1>
          <p className="text-sm text-[#CDCDCF] leading-relaxed">
            {error || 'Instagram data is temporarily unavailable. Retry syncing or reconnect.'}
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2 justify-center">
            <button
              type="button"
              onClick={handleManualRefresh}
              className="ov-cta min-h-[44px] px-5 text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Retry sync
            </button>
            <button
              type="button"
              onClick={handleDisconnect}
              className="ov-focus min-h-[44px] px-5 rounded-full border border-white/20 text-sm font-semibold text-[#FAFBF6] hover:bg-white/[0.08] cursor-pointer"
            >
              Reconnect
            </button>
          </div>
        </div>
      </div>
    )
  }

  // Public landing page (100% preserved)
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

  const currentViewLabel =
    activeView === 'overview'
      ? 'Overview'
      : activeView === 'analytics'
      ? 'Growth Insights'
      : 'Caption Studio'

  return (
    <div className="ov-shell flex min-h-screen w-full overflow-x-hidden">
      <SidebarRail
        activeView={activeView}
        onChangeView={handleChangeView}
        profile={session.profile}
        isRefreshing={isRefreshing}
        onManualRefresh={handleManualRefresh}
        onDisconnect={handleDisconnect}
      />

      <div className="flex-1 md:pl-[76px] min-w-0 flex flex-col">
        {activeView === 'overview' ? (
          <>
            {error && (
              <div className="px-5 sm:px-8 lg:px-12 pt-3 bg-[#060708]">
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs text-rose-100 flex items-center justify-between gap-3">
                  <span>{error}</span>
                  <button
                    type="button"
                    onClick={handleManualRefresh}
                    className="ov-focus font-semibold underline shrink-0 cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              </div>
            )}
            <OverviewView
              profile={session.profile}
              analytics={session.analytics}
              dateRange={dateRange}
              onChangeDateRange={setDateRange}
              sortMode={sortMode}
              onChangeSortMode={setSortMode}
              selectedReelId={selectedReelId}
              onSelectReelId={setSelectedReelId}
              isRefreshing={isRefreshing}
              onManualRefresh={handleManualRefresh}
              onDisconnect={handleDisconnect}
              onOpenStudio={handleOpenStudioPreservingDraft}
              onSelectIdea={handleSelectIdea}
              onWriteSimilar={handleWriteSimilar}
              onViewInsights={handleViewInsights}
            />
          </>
        ) : (
          <div className="relative flex-1 flex flex-col bg-[#050605] pb-20 md:pb-8">
            <div className="dash-spotlight" aria-hidden="true" />
            <div className="relative z-10 flex-1 flex flex-col">
              <OverviewHeader
                profile={session.profile}
                viewLabel={currentViewLabel}
                showDateFilter={false}
                isRefreshing={isRefreshing}
                onManualRefresh={handleManualRefresh}
                onDisconnect={handleDisconnect}
                overlay={false}
              />

              <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
                {error && (
                  <div className="mb-5 rounded-2xl border border-rose-500/40 bg-rose-500/15 backdrop-blur-xl px-4 py-3 text-xs text-rose-100 flex items-center justify-between gap-3">
                    <span>{error}</span>
                    <button
                      type="button"
                      onClick={handleManualRefresh}
                      className="ov-focus font-semibold underline shrink-0 cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {activeView === 'analytics' ? (
                  <AnalyticsView
                    profile={session.profile}
                    analytics={session.analytics}
                    focusedPost={focusedPost}
                    onClearFocus={() => setFocusedPost(null)}
                  />
                ) : (
                  <CoPilotView
                    profile={session.profile}
                    keywords={session.keywords}
                    draftCaption={draftCaption}
                    onChangeDraftCaption={setDraftCaption}
                    mediaType={mediaType}
                    onChangeMediaType={setMediaType}
                    studioContext={studioContext}
                    onClearContext={() => setStudioContext('')}
                  />
                )}
              </main>
            </div>
          </div>
        )}
      </div>

      <DraftConfirmModal
        isOpen={Boolean(pendingIdea)}
        ideaLabel={pendingIdea?.label}
        onKeepDraft={() => {
          setPendingIdea(null)
          handleChangeView('copilot')
        }}
        onReplaceDraft={() => {
          if (pendingIdea) applyIdeaToStudio(pendingIdea)
        }}
      />
    </div>
  )
}
