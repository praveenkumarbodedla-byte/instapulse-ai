import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Sparkles,
  Plus,
  TrendingUp,
  Play,
  ChevronLeft,
  ChevronRight,
  Eye,
  Film,
  X,
  ExternalLink,
} from 'lucide-react'
import OverviewHeader from './OverviewHeader'

const REEL_IDEAS = [
  {
    id: 'campus',
    title: 'A day on campus',
    image: '/assets/campus.webp',
    alt: 'Students walking through a sunlit campus archway',
    idea: 'Show a day on campus in three clips, from the morning walk to the last laugh after class.',
  },
  {
    id: 'bts',
    title: 'Behind the scenes',
    image: '/assets/behind-the-scenes.webp',
    alt: 'Hands adjusting controls on a lit mixing console',
    idea: 'Open with the finished moment, then cut to the setup and the take that went wrong.',
  },
  {
    id: 'team',
    title: 'Meet the team',
    image: '/assets/team.webp',
    alt: 'Friends laughing together outdoors at golden hour',
    idea: 'Introduce each teammate with a quick cut and one thing the rest of the team always says about them.',
  },
]

function SignalBarsIcon() {
  return (
    <svg
      width="16"
      height="14"
      viewBox="0 0 16 14"
      fill="none"
      className="shrink-0"
      aria-hidden="true"
    >
      <rect x="0.5" y="7" width="2.5" height="6.5" rx="1.25" fill="#D4FF39" />
      <rect x="4.8" y="3" width="2.5" height="10.5" rx="1.25" fill="#D4FF39" />
      <rect x="9.1" y="5.5" width="2.5" height="8" rx="1.25" fill="#D4FF39" />
      <rect x="13.4" y="1" width="2.5" height="12.5" rx="1.25" fill="#D4FF39" />
    </svg>
  )
}

function formatCompact(val) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return '—'
  const n = Number(val)
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (n >= 10_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`
  return n.toLocaleString()
}

function formatExactMetric(val) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return '—'
  return Number(val).toLocaleString()
}

function getReelTitle(caption) {
  const cleaned = String(caption || '')
    .split('\n')[0]
    .replace(/#\S+/g, '')
    .replace(/@\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!cleaned) return 'REEL HIGHLIGHT'
  const words = cleaned.split(' ').slice(0, 5).join(' ')
  return words.replace(/[.!?]+$/, '').toUpperCase()
}

function getReelReach(reel) {
  if (!reel) return null
  if (reel.insights_available === false) return null
  if (reel.reach_value !== undefined) return reel.reach_value
  return typeof reel.reach === 'number' ? reel.reach : null
}

function getReelSaves(reel) {
  if (!reel) return null
  if (reel.insights_available === false) return null
  if (reel.saves_value !== undefined) return reel.saves_value
  return typeof reel.saves === 'number' ? reel.saves : null
}

function getReelShares(reel) {
  if (!reel) return null
  if (reel.insights_available === false) return null
  if (reel.shares_value !== undefined) return reel.shares_value
  return typeof reel.shares === 'number' ? reel.shares : null
}

function parseReelTime(reel) {
  const raw = reel?.timestamp_iso || reel?.timestamp || ''
  if (!raw) return 0
  const parsed = Date.parse(raw)
  return Number.isNaN(parsed) ? 0 : parsed
}

function formatShortDate(reel) {
  const t = parseReelTime(reel)
  if (!t) return ''
  return new Date(t).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  })
}

function getReelCover(reel) {
  return reel?.thumbnail_url || reel?.media_url || ''
}

function isPlayableVideoUrl(url) {
  if (!url || typeof url !== 'string') return false
  return /\.(mp4|mov|webm)(\?|$)/i.test(url) || url.includes('video')
}

function FirstReelOverview({
  profile,
  isRefreshing,
  onManualRefresh,
  onDisconnect,
  onOpenStudio,
  onSelectIdea,
}) {
  return (
    <div className="min-h-screen flex flex-col bg-[#060708] pb-20 md:pb-8">
      {/* Desktop Hero (63svh edge-to-edge) / Mobile Stacked (photo above text, no text across face) */}
      <section className="relative w-full md:h-[63svh] md:min-h-[440px] md:max-h-[600px] flex flex-col overflow-hidden bg-[#060708]">
        {/* Desktop edge-to-edge background photo */}
        <img
          src="/assets/first-reel.webp"
          alt="Creator filming herself at a concert"
          className="hidden md:block absolute inset-0 w-full h-full object-cover object-[78%_center] select-none pointer-events-none"
        />
        {/* Subtle dark fade left & bottom ONLY where needed for text contrast */}
        <div
          className="hidden md:block absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, #060708 0%, rgba(6,7,8,0.92) 24%, rgba(6,7,8,0.52) 44%, rgba(6,7,8,0.08) 64%, rgba(6,7,8,0.0) 100%)',
          }}
          aria-hidden="true"
        />
        <div
          className="hidden md:block absolute inset-x-0 bottom-0 h-28 pointer-events-none"
          style={{
            background: 'linear-gradient(to top, #060708 0%, rgba(6,7,8,0.45) 45%, transparent 100%)',
          }}
          aria-hidden="true"
        />

        {/* Compact overlaid header */}
        <OverviewHeader
          profile={profile}
          viewLabel="Overview"
          showDateFilter={false}
          isRefreshing={isRefreshing}
          onManualRefresh={onManualRefresh}
          onDisconnect={onDisconnect}
          overlay
        />

        {/* Mobile right-focused photo ABOVE text with smooth fade into black */}
        <div className="relative md:hidden w-full h-[245px] sm:h-[290px] overflow-hidden -mt-14 pt-14">
          <img
            src="/assets/first-reel.webp"
            alt="Creator filming herself at a concert"
            className="absolute inset-0 w-full h-full object-cover object-[78%_18%] select-none pointer-events-none"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(to bottom, rgba(6,7,8,0.55) 0%, rgba(6,7,8,0.05) 36%, rgba(6,7,8,0.2) 68%, #060708 100%)',
            }}
            aria-hidden="true"
          />
        </div>

        {/* Hero Copy Column (~40% width on laptop, aligned with subtle extra inset) */}
        <div className="relative z-10 flex-1 flex flex-col justify-center px-5 sm:px-8 lg:px-14 pt-2 pb-6 md:py-0">
          <div className="md:max-w-[44%] lg:max-w-[42%]">
            <h1
              className="ov-headline select-none"
              style={{ fontSize: 'clamp(56px, min(6.5vw, 12svh), 122px)' }}
            >
              <span className="block text-[#FAFBF6]">PLAN YOUR</span>
              <span className="block text-[#D4FF39]">FIRST REEL.</span>
            </h1>

            <p className="mt-5 md:mt-6 text-[15px] sm:text-base md:text-[17px] text-[#CDCDCF] leading-snug max-w-md">
              Pick an idea or write your own caption.
            </p>

            <div className="mt-6 md:mt-7">
              <button
                type="button"
                onClick={onOpenStudio}
                className="ov-cta min-h-[48px] px-6 sm:px-7 text-[14px] sm:text-[15px] inline-flex items-center gap-2.5 cursor-pointer"
              >
                <Sparkles className="w-[18px] h-[18px]" strokeWidth={2.2} />
                Open Caption Studio
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Reel Ideas — Three Equal Cards on Laptop / Swipeable Row on Mobile */}
      <section className="px-5 sm:px-8 lg:px-12 pt-3 md:pt-5 flex-1">
        <h2 className="text-lg sm:text-[21px] font-bold tracking-[-0.015em] text-[#FAFBF6] mb-3.5 md:mb-4">
          Reel ideas
        </h2>

        <div className="flex md:grid md:grid-cols-3 gap-4 md:gap-5 overflow-x-auto md:overflow-visible snap-x snap-mandatory -mx-5 px-5 md:mx-0 md:px-0 pb-2 md:pb-0 no-scrollbar">
          {REEL_IDEAS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectIdea(item)}
              aria-label={`Use idea: ${item.title}`}
              className="group ov-focus relative shrink-0 w-[82vw] max-w-[330px] md:w-auto md:max-w-none snap-start aspect-[16/9] md:aspect-[16/8.8] rounded-[18px] overflow-hidden border border-white/[0.1] hover:border-[#D4FF39]/45 bg-[#0E1012] text-left transition-colors duration-200 cursor-pointer"
            >
              <img
                src={item.image}
                alt={item.alt}
                className="ov-card-zoom absolute inset-0 w-full h-full object-cover"
              />
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(to top, rgba(6,7,8,0.88) 0%, rgba(6,7,8,0.28) 48%, rgba(6,7,8,0.06) 100%)',
                }}
                aria-hidden="true"
              />
              <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 flex items-end justify-between gap-3">
                <span className="text-[16px] sm:text-[18px] font-bold tracking-[-0.015em] text-[#FAFBF6] leading-tight">
                  {item.title}
                </span>
                <span
                  className="w-9 h-9 rounded-[11px] bg-[#D4FF39] text-[#060708] flex items-center justify-center shrink-0 transition-transform duration-180 group-hover:scale-105"
                  aria-hidden="true"
                >
                  <Plus className="w-5 h-5" strokeWidth={2.6} />
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}

function WithReelsOverview({
  profile,
  reels,
  dateRange,
  onChangeDateRange,
  sortMode,
  onChangeSortMode,
  selectedReelId,
  onSelectReelId,
  isRefreshing,
  onManualRefresh,
  onDisconnect,
  onWriteSimilar,
  onViewInsights,
}) {
  const stripRef = useRef(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)
  const [isPlayingInline, setIsPlayingInline] = useState(false)
  const [coverFailedMap, setCoverFailedMap] = useState({})
  const [verticalCoverMap, setVerticalCoverMap] = useState({})

  // Filter Reels by selected period (default 30d)
  const filteredReels = useMemo(() => {
    if (dateRange === 'all') return reels
    const days = dateRange === '90d' ? 90 : 30
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000
    return reels.filter((r) => {
      const t = parseReelTime(r)
      return t >= cutoff
    })
  }, [reels, dateRange])

  const anyReachAvailable = useMemo(
    () => filteredReels.some((r) => getReelReach(r) !== null),
    [filteredReels]
  )

  const effectiveSort = sortMode === 'top' && !anyReachAvailable ? 'latest' : sortMode

  const sortedReels = useMemo(() => {
    const copy = [...filteredReels]
    if (effectiveSort === 'top') {
      copy.sort((a, b) => {
        const ra = getReelReach(a)
        const rb = getReelReach(b)
        if (ra === null && rb === null) return parseReelTime(b) - parseReelTime(a)
        if (ra === null) return 1
        if (rb === null) return -1
        if (rb !== ra) return rb - ra
        return parseReelTime(b) - parseReelTime(a)
      })
    } else {
      copy.sort((a, b) => parseReelTime(b) - parseReelTime(a))
    }
    return copy
  }, [filteredReels, effectiveSort])

  // Determine the true top-reach Reel for the current period
  const topReachReel = useMemo(() => {
    if (!anyReachAvailable || filteredReels.length === 0) return null
    return [...filteredReels]
      .filter((r) => getReelReach(r) !== null)
      .sort((a, b) => (getReelReach(b) ?? -1) - (getReelReach(a) ?? -1))[0] || null
  }, [filteredReels, anyReachAvailable])

  const featuredReel = useMemo(() => {
    if (sortedReels.length === 0) return null
    const found = sortedReels.find((r) => r.post_id === selectedReelId)
    return found || sortedReels[0]
  }, [sortedReels, selectedReelId])

  // Reset inline playback whenever featured Reel changes
  useEffect(() => {
    setIsPlayingInline(false)
  }, [featuredReel?.post_id])

  // Compute reliable baseline excluding featured Reel
  const reachMultiplierText = useMemo(() => {
    if (!featuredReel) return null
    const featuredReach = getReelReach(featuredReel)
    if (featuredReach === null || featuredReach <= 0) return null
    const others = filteredReels.filter((r) => {
      if (r.post_id === featuredReel.post_id) return false
      const rv = getReelReach(r)
      return rv !== null && rv > 0
    })
    if (others.length === 0) return null
    const avgOther = others.reduce((acc, r) => acc + Number(getReelReach(r)), 0) / others.length
    if (avgOther <= 0) return null
    const ratio = featuredReach / avgOther
    if (!Number.isFinite(ratio) || ratio <= 0) return null
    return ratio.toFixed(1)
  }, [featuredReel, filteredReels])

  // Track horizontal overflow for strip arrows (hide unused arrows)
  useEffect(() => {
    const el = stripRef.current
    if (!el) return
    const check = () => {
      setCanScrollLeft(el.scrollLeft > 4)
      setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
    }
    check()
    el.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    return () => {
      el.removeEventListener('scroll', check)
      window.removeEventListener('resize', check)
    }
  }, [sortedReels.length])

  const scrollStrip = (dir) => {
    stripRef.current?.scrollBy({ left: dir * 340, behavior: 'smooth' })
  }

  const periodLabel =
    dateRange === '30d' ? 'LAST 30 DAYS' : dateRange === '90d' ? 'LAST 90 DAYS' : 'ALL TIME'

  const isTopReelSelected =
    Boolean(featuredReel && topReachReel && featuredReel.post_id === topReachReel.post_id)

  const eyebrowText = featuredReel
    ? isTopReelSelected
      ? `TOP REEL · ${periodLabel}`
      : !anyReachAvailable
      ? `LATEST REEL${formatShortDate(featuredReel) ? ` · ${formatShortDate(featuredReel).toUpperCase()}` : ''}`
      : `SELECTED REEL${formatShortDate(featuredReel) ? ` · ${formatShortDate(featuredReel).toUpperCase()}` : ''}`
    : periodLabel

  const coverUrl = featuredReel ? getReelCover(featuredReel) : ''
  const coverOk = coverUrl && !coverFailedMap[featuredReel?.post_id]
  const canPlayInline = Boolean(featuredReel && isPlayableVideoUrl(featuredReel.media_url))
  const validPermalink =
    featuredReel?.permalink && /^https?:\/\//i.test(featuredReel.permalink)
      ? featuredReel.permalink
      : ''

  const featuredReach = getReelReach(featuredReel)
  const featuredShares = getReelShares(featuredReel)
  const featuredSaves = getReelSaves(featuredReel)

  const handlePlayAction = () => {
    if (canPlayInline) {
      setIsPlayingInline(true)
    } else if (validPermalink) {
      window.open(validPermalink, '_blank', 'noopener,noreferrer')
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#060708] pb-20 md:pb-8">
      {/* Hero Section */}
      <section className="relative w-full md:h-[63svh] md:min-h-[450px] md:max-h-[610px] flex flex-col overflow-hidden bg-[#060708]">
        {/* Desktop Cover Backdrop (blurred extension fills wide space cleanly) */}
        {featuredReel && coverOk && (
          <div className="hidden md:block absolute inset-0 overflow-hidden pointer-events-none">
            {/* Blurred ambient extension */}
            <img
              src={coverUrl}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-45"
            />
            {/* Crisp subject positioned right-side (vertical Reels stay fully in frame over blurred extension) */}
            <div
              className={`absolute inset-y-0 right-0 flex justify-end overflow-hidden ${
                verticalCoverMap[featuredReel.post_id] ? 'w-[54%] pr-10' : 'w-[72%]'
              }`}
            >
              <img
                src={coverUrl}
                alt={getReelTitle(featuredReel.caption)}
                onLoad={(e) => {
                  const isVertical = e.currentTarget.naturalHeight > e.currentTarget.naturalWidth
                  setVerticalCoverMap((m) => ({ ...m, [featuredReel.post_id]: isVertical }))
                }}
                onError={() =>
                  setCoverFailedMap((m) => ({ ...m, [featuredReel.post_id]: true }))
                }
                className={
                  verticalCoverMap[featuredReel.post_id]
                    ? 'h-full w-auto max-w-full object-contain'
                    : 'h-full w-full object-cover object-[76%_center]'
                }
              />
            </div>
            {/* Smooth left contrast fade & bottom fade */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(90deg, #060708 0%, rgba(6,7,8,0.95) 26%, rgba(6,7,8,0.68) 46%, rgba(6,7,8,0.14) 70%, rgba(6,7,8,0.08) 100%)',
              }}
            />
            <div
              className="absolute inset-x-0 bottom-0 h-28"
              style={{
                background: 'linear-gradient(to top, #060708 0%, rgba(6,7,8,0.5) 45%, transparent 100%)',
              }}
            />
          </div>
        )}

        {/* Inline video playback modal when user clicks Play on playable MP4 */}
        {isPlayingInline && canPlayInline && (
          <div
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Reel video player"
            onClick={() => setIsPlayingInline(false)}
          >
            <div
              className="relative w-full max-w-[420px] rounded-2xl overflow-hidden bg-black border border-white/15"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setIsPlayingInline(false)}
                aria-label="Close player"
                className="ov-focus absolute top-3 right-3 z-10 w-10 h-10 rounded-full bg-black/70 text-[#FAFBF6] flex items-center justify-center hover:bg-black cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <video
                src={featuredReel.media_url}
                poster={coverUrl || undefined}
                controls
                autoPlay
                playsInline
                className="w-full max-h-[82vh] object-contain bg-black"
              />
            </div>
          </div>
        )}

        {/* Overlaid Header */}
        <OverviewHeader
          profile={profile}
          viewLabel="Overview"
          showDateFilter
          dateRange={dateRange}
          onChangeDateRange={onChangeDateRange}
          isRefreshing={isRefreshing}
          onManualRefresh={onManualRefresh}
          onDisconnect={onDisconnect}
          overlay
        />

        {/* Empty date range state (keeps populated layout shell!) */}
        {!featuredReel ? (
          <div className="relative z-10 flex-1 flex flex-col justify-center px-5 sm:px-8 lg:px-14 py-12">
            <div className="max-w-lg space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[#D4FF39]">
                <SignalBarsIcon />
                {periodLabel}
              </div>
              <h1
                className="ov-headline text-[#FAFBF6]"
                style={{ fontSize: 'clamp(44px, 5vw, 76px)' }}
              >
                NO REELS IN THIS{' '}
                <span className="text-[#D4FF39]">RANGE.</span>
              </h1>
              <p className="text-[15px] text-[#CDCDCF]">
                Your account has Reels outside the selected period. Clear the filter to view them.
              </p>
              <button
                type="button"
                onClick={() => onChangeDateRange('all')}
                className="ov-cta min-h-[46px] px-6 text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                Show all Reels
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Mobile Cover Photo above text */}
            {coverOk && (
              <div className="relative md:hidden w-full h-[225px] sm:h-[280px] overflow-hidden -mt-14 pt-14">
                <img
                  src={coverUrl}
                  alt={getReelTitle(featuredReel.caption)}
                  onError={() =>
                    setCoverFailedMap((m) => ({ ...m, [featuredReel.post_id]: true }))
                  }
                  className="absolute inset-0 w-full h-full object-cover object-[76%_center]"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(to bottom, rgba(6,7,8,0.5) 0%, rgba(6,7,8,0.08) 38%, rgba(6,7,8,0.3) 72%, #060708 100%)',
                  }}
                  aria-hidden="true"
                />
                {(canPlayInline || validPermalink) && (
                  <button
                    type="button"
                    onClick={handlePlayAction}
                    aria-label={canPlayInline ? 'Play Reel' : 'Open Reel on Instagram'}
                    className="ov-focus absolute right-4 bottom-4 w-12 h-12 rounded-full bg-black/55 border border-white/60 backdrop-blur-md text-[#FAFBF6] flex items-center justify-center hover:bg-black/75 cursor-pointer"
                  >
                    {canPlayInline ? (
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    ) : (
                      <ExternalLink className="w-4 h-4" />
                    )}
                  </button>
                )}
              </div>
            )}

            {/* Desktop Hero Content + Play Button */}
            <div className="relative z-10 flex-1 flex items-center justify-between px-5 sm:px-8 lg:px-14 pt-2 pb-6 md:py-0 gap-8">
              <div className="w-full md:max-w-[54%] lg:max-w-[50%]">
                {/* Eyebrow */}
                <div className="inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.11em] text-[#D4FF39] mb-3">
                  <SignalBarsIcon />
                  <span>{eyebrowText}</span>
                </div>

                {/* Title from caption */}
                <h1
                  className="ov-headline text-[#FAFBF6] break-words"
                  style={{ fontSize: 'clamp(44px, min(5.4vw, 9.6svh), 92px)' }}
                >
                  {getReelTitle(featuredReel.caption)}
                  <span className="text-[#D4FF39]">.</span>
                </h1>

                {/* Baseline comparison (ONLY when reliable non-zero baseline exists) */}
                {reachMultiplierText && (
                  <p className="mt-3 text-[15px] sm:text-[17px] text-[#CDCDCF]">
                    This Reel reached{' '}
                    <strong className="font-bold text-[#D4FF39] tabular-nums">
                      {reachMultiplierText}×
                    </strong>{' '}
                    your usual audience.
                  </p>
                )}

                {/* Metrics Row: Reach | Shares | Saves */}
                <div className="mt-5 md:mt-6 flex items-center gap-5 sm:gap-7">
                  <div>
                    <div className="text-[26px] sm:text-[32px] font-bold text-[#FAFBF6] leading-none tabular-nums">
                      {formatCompact(featuredReach)}
                    </div>
                    <div className="text-xs text-[#CDCDCF] mt-1">Reach</div>
                  </div>
                  <div className="h-9 w-px bg-white/20" aria-hidden="true" />
                  <div>
                    <div className="text-[26px] sm:text-[32px] font-bold text-[#FAFBF6] leading-none tabular-nums">
                      {formatExactMetric(featuredShares)}
                    </div>
                    <div className="text-xs text-[#CDCDCF] mt-1">Shares</div>
                  </div>
                  <div className="h-9 w-px bg-white/20" aria-hidden="true" />
                  <div>
                    <div className="text-[26px] sm:text-[32px] font-bold text-[#FAFBF6] leading-none tabular-nums">
                      {formatExactMetric(featuredSaves)}
                    </div>
                    <div className="text-xs text-[#CDCDCF] mt-1">Saves</div>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-6 md:mt-7 flex flex-wrap items-center gap-4 sm:gap-6">
                  <button
                    type="button"
                    onClick={() => onWriteSimilar(featuredReel)}
                    className="ov-cta min-h-[48px] px-6 text-[14px] sm:text-[15px] inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Sparkles className="w-[18px] h-[18px]" strokeWidth={2.2} />
                    Write a similar caption
                  </button>

                  <button
                    type="button"
                    onClick={() => onViewInsights(featuredReel)}
                    className="ov-focus min-h-[44px] px-2 text-sm font-semibold text-[#FAFBF6] hover:text-[#D4FF39] inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <TrendingUp className="w-[18px] h-[18px]" />
                    View insights
                  </button>
                </div>
              </div>

              {/* Desktop Right-side Play Button (only on user request) */}
              {(canPlayInline || validPermalink) && (
                <div className="hidden md:flex flex-1 items-end justify-center self-end pb-8 pr-6">
                  <button
                    type="button"
                    onClick={handlePlayAction}
                    aria-label={canPlayInline ? 'Play Reel' : 'Open Reel on Instagram'}
                    title={canPlayInline ? 'Play Reel' : 'Open Reel on Instagram'}
                    className="ov-focus w-[68px] h-[68px] rounded-full bg-black/40 border border-white/75 backdrop-blur-md text-[#FAFBF6] flex items-center justify-center hover:scale-105 hover:bg-black/60 hover:border-[#D4FF39] transition-all duration-180 cursor-pointer"
                  >
                    {canPlayInline ? (
                      <Play className="w-7 h-7 fill-current ml-1" />
                    ) : (
                      <ExternalLink className="w-6 h-6" />
                    )}
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {/* Bottom: Your Reels Strip + Sorting + Overflow Arrows */}
      <section className="px-5 sm:px-8 lg:px-12 pt-3 md:pt-5 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5 md:mb-4">
          <div className="flex items-center gap-5 sm:gap-7">
            <h2 className="text-lg sm:text-[21px] font-bold tracking-[-0.015em] text-[#FAFBF6]">
              Your Reels
            </h2>

            {sortedReels.length > 0 && (
              <div className="flex items-center gap-5" role="tablist" aria-label="Sort Reels">
                {anyReachAvailable && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={effectiveSort === 'top'}
                    onClick={() => onChangeSortMode('top')}
                    className={`ov-focus pb-1 text-sm font-semibold border-b-2 transition-colors cursor-pointer min-h-[36px] ${
                      effectiveSort === 'top'
                        ? 'text-[#FAFBF6] border-[#D4FF39]'
                        : 'text-[#CDCDCF] border-transparent hover:text-[#FAFBF6]'
                    }`}
                  >
                    Top reach
                  </button>
                )}
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveSort === 'latest'}
                  onClick={() => onChangeSortMode('latest')}
                  className={`ov-focus pb-1 text-sm font-semibold border-b-2 transition-colors cursor-pointer min-h-[36px] ${
                    effectiveSort === 'latest'
                      ? 'text-[#FAFBF6] border-[#D4FF39]'
                      : 'text-[#CDCDCF] border-transparent hover:text-[#FAFBF6]'
                  }`}
                >
                  Latest
                </button>
              </div>
            )}
          </div>

          {/* Hide unused arrows when strip does not overflow */}
          {(canScrollLeft || canScrollRight) && (
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollStrip(-1)}
                disabled={!canScrollLeft}
                aria-label="Scroll Reels left"
                className="ov-focus w-10 h-10 rounded-full border border-white/25 text-[#FAFBF6] flex items-center justify-center hover:border-[#D4FF39] disabled:opacity-35 disabled:cursor-default transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => scrollStrip(1)}
                disabled={!canScrollRight}
                aria-label="Scroll Reels right"
                className="ov-focus w-10 h-10 rounded-full border border-white/25 text-[#FAFBF6] flex items-center justify-center hover:border-[#D4FF39] disabled:opacity-35 disabled:cursor-default transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>

        {sortedReels.length > 0 && (
          <div
            ref={stripRef}
            className="flex gap-3.5 sm:gap-4 overflow-x-auto snap-x snap-mandatory -mx-5 px-5 md:mx-0 md:px-0 pb-2 no-scrollbar"
          >
            {sortedReels.map((reel) => {
              const selected = featuredReel?.post_id === reel.post_id
              const thumb = getReelCover(reel)
              const reachVal = getReelReach(reel)
              const broken = !thumb || coverFailedMap[reel.post_id]
              return (
                <button
                  key={reel.post_id}
                  type="button"
                  onClick={() => onSelectReelId(reel.post_id)}
                  aria-label={`Select Reel: ${getReelTitle(reel.caption)}`}
                  aria-pressed={selected}
                  className={`group ov-focus relative shrink-0 w-[68vw] max-w-[250px] sm:w-[235px] lg:w-[242px] aspect-[16/10] rounded-[14px] overflow-hidden snap-start text-left transition-all duration-180 cursor-pointer bg-[#121417] ${
                    selected ? '' : 'border border-white/[0.12] hover:border-white/30'
                  }`}
                >
                  {!broken ? (
                    <img
                      src={thumb}
                      alt={getReelTitle(reel.caption)}
                      onError={() =>
                        setCoverFailedMap((m) => ({ ...m, [reel.post_id]: true }))
                      }
                      className="ov-card-zoom absolute inset-0 w-full h-full object-cover"
                    />
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-[#121417] px-3 text-center">
                      <Film className="w-6 h-6 text-[#CDCDCF]/60" />
                      <span className="text-[11px] font-semibold text-[#CDCDCF] line-clamp-2">
                        {getReelTitle(reel.caption)}
                      </span>
                    </div>
                  )}

                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'linear-gradient(to top, rgba(6,7,8,0.88) 0%, rgba(6,7,8,0.12) 55%, rgba(6,7,8,0.38) 100%)',
                    }}
                    aria-hidden="true"
                  />

                  <span
                    className="absolute top-2.5 left-2.5 text-[#FAFBF6]/90"
                    aria-hidden="true"
                  >
                    <Film className="w-4 h-4" strokeWidth={2} />
                  </span>

                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center gap-1.5 text-xs font-bold text-[#FAFBF6] tabular-nums">
                    <Eye className="w-3.5 h-3.5 text-[#FAFBF6]/90" />
                    <span>{formatCompact(reachVal)}</span>
                  </div>

                  {selected && (
                    <span
                      className="absolute inset-0 z-10 rounded-[14px] border-2 border-[#D4FF39] pointer-events-none"
                      aria-hidden="true"
                    />
                  )}
                </button>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}

export default function OverviewView({
  profile,
  analytics,
  dateRange,
  onChangeDateRange,
  sortMode,
  onChangeSortMode,
  selectedReelId,
  onSelectReelId,
  isRefreshing,
  onManualRefresh,
  onDisconnect,
  onOpenStudio,
  onSelectIdea,
  onWriteSimilar,
  onViewInsights,
}) {
  const allReels = useMemo(() => {
    if (Array.isArray(analytics?.reels)) return analytics.reels
    const fallback = Array.isArray(analytics?.recent_posts) ? analytics.recent_posts : []
    return fallback.filter((p) => {
      const mt = String(p?.media_type || '').toLowerCase()
      const pt = String(p?.media_product_type || '').toUpperCase()
      return p?.is_reel === true || pt === 'REELS' || mt === 'reel' || mt === 'video'
    })
  }, [analytics])

  const hasReels =
    analytics?.media_summary?.has_reels === true || allReels.length > 0

  if (hasReels) {
    return (
      <WithReelsOverview
        profile={profile}
        reels={allReels}
        dateRange={dateRange}
        onChangeDateRange={onChangeDateRange}
        sortMode={sortMode}
        onChangeSortMode={onChangeSortMode}
        selectedReelId={selectedReelId}
        onSelectReelId={onSelectReelId}
        isRefreshing={isRefreshing}
        onManualRefresh={onManualRefresh}
        onDisconnect={onDisconnect}
        onWriteSimilar={onWriteSimilar}
        onViewInsights={onViewInsights}
      />
    )
  }

  return (
    <FirstReelOverview
      profile={profile}
      isRefreshing={isRefreshing}
      onManualRefresh={onManualRefresh}
      onDisconnect={onDisconnect}
      onOpenStudio={onOpenStudio}
      onSelectIdea={onSelectIdea}
    />
  )
}
