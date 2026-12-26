import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Instagram,
  Loader2,
  Clapperboard,
  Clock,
  ChevronDown,
  Sparkles,
  RefreshCw,
  Pencil,
  Copy,
  Check,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { fetchOAuthUrl } from '../api'
import InstaPulseLogo from './InstaPulseLogo'

const FORECAST_POINTS = [
  { hr: 14, label: '2 PM', timeLabel: '2:00 PM', reach: 4.8 },
  { hr: 15, label: '3 PM', timeLabel: '3:00 PM', reach: 6.4 },
  { hr: 16, label: '4 PM', timeLabel: '4:00 PM', reach: 10.6 },
  { hr: 17, label: '5 PM', timeLabel: '5:00 PM', reach: 12.1 },
  { hr: 18, label: '6 PM', timeLabel: '6:00 PM', reach: 15.8 },
  { hr: 19, label: '7 PM', timeLabel: '7:00 PM', reach: 18.4 },
  { hr: 20, label: '8 PM', timeLabel: '8:00 PM', reach: 24.8 },
  { hr: 21, label: '9 PM', timeLabel: '9:00 PM', reach: 19.2 },
  { hr: 22, label: '10 PM', timeLabel: '10:00 PM', reach: 14.5 },
]

const SAMPLE_CAPTIONS = [
  'Turn it up at 0:07.',
  'Wait for the drop at 0:05. Save this mix.',
  'POV: midnight edits hit different.',
  'Bookmark this pacing trick for your next Reel.',
]

const EQ_HEIGHTS = [10, 18, 28, 16, 36, 22, 42, 26, 18, 30, 14, 22, 12]

function formatDuration(sec) {
  const s = Math.max(0, Math.floor(sec))
  return `0:${String(s).padStart(2, '0')}`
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
  const [selectedHour, setSelectedHour] = useState(20)
  const [captionIdx, setCaptionIdx] = useState(0)
  const [isEditingCaption, setIsEditingCaption] = useState(false)
  const [customCaption, setCustomCaption] = useState(SAMPLE_CAPTIONS[0])
  const [copied, setCopied] = useState(false)
  const [isPlaying, setIsPlaying] = useState(true)
  const [isMuted, setIsMuted] = useState(false)
  const [currentSec, setCurrentSec] = useState(6)
  const [portraitOk, setPortraitOk] = useState(true)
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

  // Gentle scrubber progression when playing
  useEffect(() => {
    if (!isPlaying) return
    const timer = setInterval(() => {
      setCurrentSec((s) => (s >= 24 ? 0 : +(s + 0.25).toFixed(2)))
    }, 250)
    return () => clearInterval(timer)
  }, [isPlaying])

  const activePoint =
    FORECAST_POINTS.find((p) => p.hr === selectedHour) || FORECAST_POINTS[6]

  // Compute SVG sparkline paths (viewBox 260 x 88)
  const chart = useMemo(() => {
    const w = 260
    const padX = 6
    const maxR = 26.5
    const baseY = 78
    const usableH = 62
    const coords = FORECAST_POINTS.map((p, i) => {
      const x = padX + (i / (FORECAST_POINTS.length - 1)) * (w - padX * 2)
      const y = baseY - (p.reach / maxR) * usableH
      return { ...p, x, y }
    })
    const line = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ')
    const area = `${line} L ${coords[coords.length - 1].x.toFixed(1)} ${baseY} L ${coords[0].x.toFixed(1)} ${baseY} Z`
    const active = coords.find((c) => c.hr === selectedHour) || coords[6]
    return { coords, line, area, active, baseY }
  }, [selectedHour])

  const handleCycleCaption = () => {
    const next = (captionIdx + 1) % SAMPLE_CAPTIONS.length
    setCaptionIdx(next)
    setCustomCaption(SAMPLE_CAPTIONS[next])
    setIsEditingCaption(false)
  }

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(customCaption)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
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
  const axisLabels = FORECAST_POINTS.filter((p) => p.hr % 2 === 0)

  return (
    <div className="ip-canvas min-h-screen lg:h-screen flex flex-col justify-between overflow-hidden px-5 sm:px-10 lg:px-14 pt-6 pb-4">
      {/* Top Minimal Brand Logo */}
      <header className="relative z-30 max-w-[1380px] w-full mx-auto flex items-center justify-between">
        <InstaPulseLogo size="md" />
      </header>

      {/* Main 3-Zone Editorial Stage */}
      <main className="relative z-10 max-w-[1380px] w-full mx-auto flex-1 grid grid-cols-1 lg:grid-cols-12 items-center gap-8 lg:gap-0">
        {/* LEFT COLUMN — Monumental Headline + Acid-Lime CTA */}
        <div className="lg:col-span-4 z-20 flex flex-col items-start animate-rise pt-6 lg:pt-0">
          {/* Eyebrow */}
          <div className="inline-flex items-center gap-2.5 mb-5">
            <span className="inline-flex items-end gap-[2.5px] h-3.5" aria-hidden="true">
              <span className="w-[3px] h-2 rounded-full bg-[#C9FF1E]" />
              <span className="w-[3px] h-3.5 rounded-full bg-[#C9FF1E]" />
              <span className="w-[3px] h-2.5 rounded-full bg-[#C9FF1E]" />
            </span>
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C9FF1E]">
              Instagram Creator Studio
            </span>
          </div>

          {/* Stacked Condensed Display Headline */}
          <h1 className="font-display uppercase text-[68px] sm:text-[84px] xl:text-[98px] leading-[0.9] tracking-[0.005em] mb-6">
            <span className="block text-[#F5F5F5]">STOP THE</span>
            <span className="block text-[#C9FF1E]">SCROLL.</span>
          </h1>

          {/* Subtitle */}
          <p className="text-sm sm:text-base text-[#9CA3AF] max-w-[300px] leading-relaxed mb-8">
            Predict your Reel&apos;s reach, find the best time to post and write a caption that
            fits.
          </p>

          {/* Waiting / Error */}
          {isWaitingForOAuth && (
            <div className="mb-4 inline-flex items-center gap-3 ip-card !rounded-full px-4 py-2 text-xs">
              <Loader2 className="w-3.5 h-3.5 text-[#C9FF1E] animate-spin" />
              <span className="text-[#F5F5F5] font-medium">Waiting for Instagram...</span>
              <button
                type="button"
                onClick={handleCancelWaiting}
                className="text-[#C9FF1E] font-semibold hover:underline cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          {displayError && (
            <div className="mb-4 max-w-xs rounded-2xl border border-[#C9FF1E]/40 bg-[#C9FF1E]/10 px-4 py-2 text-xs text-[#F5F5F5]">
              {displayError}
            </div>
          )}

          {/* Solid Acid-Lime Pill CTA */}
          <button
            onClick={handleConnect}
            disabled={oauthLoading || isLoading || isWaitingForOAuth}
            className="ip-lime-btn px-7 py-4 text-sm sm:text-[15px] inline-flex items-center gap-2.5 cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed"
          >
            {oauthLoading || isWaitingForOAuth ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Instagram className="w-5 h-5" strokeWidth={2.2} />
            )}
            <span>
              {oauthLoading
                ? 'Opening...'
                : isWaitingForOAuth
                ? 'Authorizing...'
                : 'Connect with Instagram'}
            </span>
          </button>
        </div>

        {/* CENTER COLUMN — Solid Acid-Lime Halo Circle + Monochrome Headphones Portrait + Floating Scrubber */}
        <div className="lg:col-span-5 relative flex items-end justify-center self-end min-h-[380px] sm:min-h-[480px] lg:h-full">
          {/* Acid-Lime Halo Circle */}
          <div
            className="pointer-events-none absolute top-[6%] sm:top-[5%] left-1/2 -translate-x-1/2 w-[300px] h-[300px] sm:w-[390px] sm:h-[390px] xl:w-[420px] xl:h-[420px] rounded-full bg-[#C9FF1E] z-0"
            aria-hidden="true"
          />

          {/* Subtle Left Lime Equalizer Bars */}
          <div
            className="pointer-events-none hidden sm:flex items-center gap-[4px] absolute left-[-4%] bottom-[38%] z-10 h-12"
            aria-hidden="true"
          >
            {EQ_HEIGHTS.slice(0, 10).map((h, i) => (
              <span
                key={`l-${i}`}
                style={{
                  height: `${h}px`,
                  animationDelay: `${i * 0.08}s`,
                }}
                className={`w-[2px] rounded-full bg-[#C9FF1E]/85 eq-bar ${
                  isPlaying && !isMuted ? '' : 'eq-bar-paused'
                }`}
              />
            ))}
          </div>

          {/* Subtle Right Lime Equalizer Bars */}
          <div
            className="pointer-events-none hidden sm:flex items-center gap-[4px] absolute right-[-4%] bottom-[38%] z-10 h-12"
            aria-hidden="true"
          >
            {EQ_HEIGHTS.slice(2).map((h, i) => (
              <span
                key={`r-${i}`}
                style={{
                  height: `${h}px`,
                  animationDelay: `${i * 0.1}s`,
                }}
                className={`w-[2px] rounded-full bg-[#C9FF1E]/85 eq-bar ${
                  isPlaying && !isMuted ? '' : 'eq-bar-paused'
                }`}
              />
            ))}
          </div>

          {/* Monochrome Headphones Creator Portrait (Transparent PNG Cutout) */}
          {portraitOk && (
            <div className="relative z-10 w-[330px] sm:w-[450px] xl:w-[495px] h-[400px] sm:h-[540px] xl:h-[590px] flex items-end justify-center pointer-events-none">
              <img
                src="/hero-creator.png"
                alt="Creator listening to music in monochrome editorial style"
                onError={() => setPortraitOk(false)}
                className="w-full h-full object-contain object-bottom"
              />
            </div>
          )}

          {/* Bottom Floating Audio / Reel Scrubber Bar */}
          <div className="ip-card-glass !rounded-full absolute bottom-3 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-[440px] px-3 py-2 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsPlaying((v) => !v)}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-9 h-9 rounded-full bg-[#F5F5F5] text-[#050605] flex items-center justify-center shrink-0 hover:scale-105 transition-transform cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-[#050605]" />
              ) : (
                <Play className="w-4 h-4 fill-[#050605] ml-0.5" />
              )}
            </button>

            <div className="relative flex-1 h-5 flex items-center">
              <div className="w-full h-[3px] rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full bg-[#C9FF1E]"
                  style={{ width: `${(currentSec / 24) * 100}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={24}
                step={0.25}
                value={currentSec}
                onChange={(e) => setCurrentSec(Number(e.target.value))}
                aria-label="Reel timeline"
                className="ip-range absolute inset-0 w-full h-full m-0"
              />
            </div>

            <span className="font-tabular text-xs font-medium text-[#F5F5F5]/85 whitespace-nowrap">
              {formatDuration(currentSec)} / 0:24
            </span>

            <button
              type="button"
              onClick={() => setIsMuted((v) => !v)}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              className="text-[#F5F5F5]/75 hover:text-[#F5F5F5] transition-colors pr-1 cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN — Floating "Reel forecast" Card */}
        <div className="lg:col-span-3 z-20 flex justify-center lg:justify-end animate-rise-delay pb-4 lg:pb-0">
          <div className="ip-card w-full max-w-[330px] p-5 space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F5F5F5]">
                <Clapperboard className="w-4.5 h-4.5 text-[#F5F5F5]" />
                Reel forecast
              </div>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full border border-white/15 text-[#9CA3AF]">
                Sample
              </span>
            </div>

            {/* Predicted Reach */}
            <div>
              <div className="text-xs text-[#9CA3AF] mb-1">Predicted reach</div>
              <div className="font-tabular text-[40px] leading-none font-bold text-[#F5F5F5] tracking-tight">
                {activePoint.reach.toFixed(1)}K
              </div>
            </div>

            {/* Acid-Lime Sparkline Area Chart */}
            <div>
              <svg viewBox="0 0 260 88" className="w-full h-[94px] overflow-visible">
                <defs>
                  <linearGradient id="ip-spark-fill" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#C9FF1E" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="#C9FF1E" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                {/* Horizontal dashed grid */}
                {[22, 42, 62, 78].map((gy) => (
                  <line
                    key={gy}
                    x1="4"
                    y1={gy}
                    x2="256"
                    y2={gy}
                    stroke="rgba(255,255,255,0.08)"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                ))}

                {/* Active vertical crosshair */}
                <line
                  x1={chart.active.x}
                  y1={chart.active.y}
                  x2={chart.active.x}
                  y2={chart.baseY}
                  stroke="rgba(201,255,30,0.45)"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />

                <path d={chart.area} fill="url(#ip-spark-fill)" />
                <path
                  d={chart.line}
                  fill="none"
                  stroke="#C9FF1E"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Glowing active point */}
                <circle
                  cx={chart.active.x}
                  cy={chart.active.y}
                  r="7"
                  fill="rgba(201,255,30,0.22)"
                />
                <circle
                  cx={chart.active.x}
                  cy={chart.active.y}
                  r="4"
                  fill="#050605"
                  stroke="#C9FF1E"
                  strokeWidth="2.4"
                />
              </svg>

              {/* Clickable Hour Labels */}
              <div className="flex items-center justify-between mt-1">
                {axisLabels.map((pt) => (
                  <button
                    key={pt.hr}
                    type="button"
                    onClick={() => setSelectedHour(pt.hr)}
                    className={`font-tabular text-[10px] font-semibold transition-colors cursor-pointer ${
                      selectedHour === pt.hr
                        ? 'text-[#C9FF1E]'
                        : 'text-[#9CA3AF] hover:text-[#F5F5F5]'
                    }`}
                  >
                    {pt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Best time Row */}
            <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
                <Clock className="w-4 h-4" />
                Best time
              </div>
              <div className="relative inline-flex items-center">
                <select
                  value={selectedHour}
                  onChange={(e) => setSelectedHour(Number(e.target.value))}
                  className="appearance-none bg-transparent pr-5 text-xs font-bold text-[#F5F5F5] focus:outline-none cursor-pointer font-tabular"
                  aria-label="Select best posting time"
                >
                  {FORECAST_POINTS.map((p) => (
                    <option key={p.hr} value={p.hr} className="bg-[#111211] text-[#F5F5F5]">
                      {p.timeLabel}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#9CA3AF] pointer-events-none absolute right-0" />
              </div>
            </div>

            {/* AI caption Row */}
            <div className="pt-3 border-t border-white/[0.08] space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs text-[#9CA3AF]">
                  <Sparkles className="w-3.5 h-3.5 text-[#C9FF1E]" />
                  AI caption
                </div>
                <div className="flex items-center gap-2 text-[#9CA3AF]">
                  <button
                    type="button"
                    onClick={handleCycleCaption}
                    title="Shuffle caption"
                    className="hover:text-[#C9FF1E] transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingCaption((v) => !v)}
                    title="Edit caption"
                    className={`transition-colors cursor-pointer ${
                      isEditingCaption ? 'text-[#C9FF1E]' : 'hover:text-[#F5F5F5]'
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyCaption}
                    title="Copy caption"
                    className="hover:text-[#C9FF1E] transition-colors cursor-pointer"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-[#C9FF1E]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {isEditingCaption ? (
                <input
                  type="text"
                  value={customCaption}
                  onChange={(e) => setCustomCaption(e.target.value)}
                  onBlur={() => setIsEditingCaption(false)}
                  onKeyDown={(e) => e.key === 'Enter' && setIsEditingCaption(false)}
                  autoFocus
                  className="w-full ip-well !rounded-lg px-2.5 py-1.5 text-xs"
                />
              ) : (
                <p className="text-sm font-medium text-[#F5F5F5] leading-snug">
                  {customCaption}
                </p>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
