import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Instagram,
  Loader2,
  Play,
  Heart,
  MessageCircle,
  Send,
  Clock,
  X,
  Film,
  Sparkles,
  BarChart3,
  Zap,
} from 'lucide-react'
import { fetchOAuthUrl } from '../api'

const REACH_ANCHORS = [
  { hour: 18, value: 14.2 },
  { hour: 19, value: 19.6 },
  { hour: 20, value: 24.8 },
  { hour: 21, value: 21.4 },
  { hour: 22, value: 16.9 },
]

function interpolateReach(hr) {
  const clamped = Math.max(18, Math.min(22, hr))
  for (let i = 0; i < REACH_ANCHORS.length - 1; i++) {
    const a = REACH_ANCHORS[i]
    const b = REACH_ANCHORS[i + 1]
    if (clamped >= a.hour && clamped <= b.hour) {
      const t = (clamped - a.hour) / (b.hour - a.hour)
      // Smooth ease-in-out curve between anchor hours
      const smooth = t * t * (3 - 2 * t)
      return a.value + (b.value - a.value) * smooth
    }
  }
  return 24.8
}

function formatHourBadge(hr) {
  const totalMins = Math.round(hr * 60)
  const h24 = Math.floor(totalMins / 60)
  const mins = totalMins % 60
  const period = h24 >= 12 ? 'PM' : 'AM'
  const h12 = h24 > 12 ? h24 - 12 : h24 === 0 ? 12 : h24
  return `${h12}:${String(mins).padStart(2, '0')} ${period}`
}

const MODAL_CONTENT = {
  features: {
    title: 'Features',
    items: [
      {
        icon: BarChart3,
        heading: 'Live Audience Heatmap',
        desc: 'Pinpoint your highest-reach days and posting slots directly from your real Instagram insights.',
      },
      {
        icon: Sparkles,
        heading: 'AI Caption Studio',
        desc: 'Rewrite rough drafts with scroll-stopping hooks, searchable topics, CTAs, and balanced hashtags.',
      },
      {
        icon: Zap,
        heading: 'Predicted Reach Lift',
        desc: 'Compare before-and-after scores instantly and copy optimized captions in one click.',
      },
    ],
  },
  how: {
    title: 'How it works',
    items: [
      {
        icon: Instagram,
        heading: '1. Connect Instagram',
        desc: 'Authorize your Creator or Business account securely in a quick popup window.',
      },
      {
        icon: BarChart3,
        heading: '2. Read Your Peak Windows',
        desc: 'Explore real post performance, format breakdowns, and audience activity heatmaps.',
      },
      {
        icon: Sparkles,
        heading: '3. Optimize Every Reel',
        desc: 'Draft your caption, choose your slot, generate an AI rewrite, and check the lift.',
      },
    ],
  },
  faq: {
    title: 'FAQ',
    items: [
      {
        icon: Zap,
        heading: 'Which accounts are supported?',
        desc: 'Any Instagram Creator or Business account linked to a Facebook Page.',
      },
      {
        icon: BarChart3,
        heading: 'Is this based on my real posts?',
        desc: 'Yes. Heatmaps, reach predictions, and caption topics are computed strictly from your synced account.',
      },
      {
        icon: Sparkles,
        heading: 'Can I post right after optimizing?',
        desc: 'Click Copy Caption in Caption Studio to paste directly into Instagram.',
      },
    ],
  },
}

function PulseSquareIcon() {
  return (
    <div className="w-8 h-8 rounded-[10px] bg-[#0B0712] border border-[#FF6B2B]/80 flex items-center justify-center shadow-[0_0_16px_rgba(236,72,153,0.45)] shrink-0">
      <svg viewBox="0 0 24 24" className="w-4.5 h-4.5" fill="none">
        <defs>
          <linearGradient id="nav-pulse-g" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#FF7B38" />
            <stop offset="100%" stopColor="#EC4899" />
          </linearGradient>
        </defs>
        <polyline
          points="2,13 6,13 9,5 13.5,19 16.5,10.5 18.5,13 22,13"
          stroke="url(#nav-pulse-g)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
}

/** Animated 3D equalizer pulse wave ribbon whose amplitude responds live to the posting-time slider. */
function PulseWaveRibbon({ intensity }) {
  const bars = useMemo(() => {
    const count = 48
    return Array.from({ length: count }, (_, i) => {
      const t = i / (count - 1)
      // Smooth curved swoop wrapping bottom-left behind creator up to right edge of Reel card
      const x = 18 + t * 564
      const baseY = 238 + Math.sin(t * Math.PI * 1.18 + 0.55) * 68 - Math.pow(t, 2.2) * 86
      const harmonic =
        Math.sin(t * Math.PI * 5.2) * 0.4 +
        Math.cos(t * Math.PI * 9.5) * 0.25 +
        Math.exp(-Math.pow((t - 0.87) / 0.08, 2)) * 1.35 +
        Math.exp(-Math.pow((t - 0.14) / 0.09, 2)) * 0.55
      const height = Math.max(12, (20 + Math.abs(harmonic) * 42) * (0.62 + intensity * 0.58))
      const color =
        t < 0.28 ? '#FF9A3C' : t < 0.55 ? '#FF5578' : t < 0.8 ? '#EC4899' : '#FF7B38'
      const opacity = 0.45 + 0.5 * intensity * (0.55 + Math.sin(t * Math.PI) * 0.45)
      return { x, baseY, height, color, opacity, t }
    })
  }, [intensity])

  return (
    <svg
      viewBox="0 0 600 340"
      className="pointer-events-none absolute inset-x-[-10%] bottom-[-6%] w-[120%] h-[78%] z-10 lp-ribbon-glow"
      fill="none"
    >
      <defs>
        <linearGradient id="ribbon-stroke" x1="0%" y1="50%" x2="100%" y2="20%">
          <stop offset="0%" stopColor="#FFD166" />
          <stop offset="28%" stopColor="#FF6B2B" />
          <stop offset="62%" stopColor="#EC4899" />
          <stop offset="86%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#FF7B38" />
        </linearGradient>
      </defs>

      {/* Back luminous ribbon band */}
      <path
        d={`M ${bars[0].x} ${bars[0].baseY} ` + bars.map((b) => `L ${b.x} ${b.baseY}`).join(' ')}
        stroke="url(#ribbon-stroke)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeOpacity={0.78}
      />

      {/* 3D Vertical equalizer ribs */}
      {bars.map((b, idx) => (
        <line
          key={idx}
          x1={b.x}
          y1={b.baseY + b.height * 0.35}
          x2={b.x}
          y2={b.baseY - b.height * 0.65}
          stroke={b.color}
          strokeWidth={idx % 2 === 0 ? '3.4' : '1.9'}
          strokeLinecap="round"
          strokeOpacity={b.opacity}
          style={{ transition: 'y1 220ms ease-out, y2 220ms ease-out, stroke-opacity 220ms ease-out' }}
        />
      ))}

      {/* Top crest highlight */}
      <path
        d={
          `M ${bars[0].x} ${bars[0].baseY - bars[0].height * 0.65} ` +
          bars.map((b) => `L ${b.x} ${b.baseY - b.height * 0.65}`).join(' ')
        }
        stroke="#FFFFFF"
        strokeWidth="1.2"
        strokeOpacity={0.35 + intensity * 0.35}
        strokeLinecap="round"
      />
    </svg>
  )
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
  const [postingHour, setPostingHour] = useState(20) // Default: 8:00 PM peak
  const [infoModal, setInfoModal] = useState(null)
  const [portraitOk, setPortraitOk] = useState(true)
  const sliderRef = useRef(null)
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

  const predictedReach = interpolateReach(postingHour)
  const intensity = Math.max(0.15, Math.min(1, (predictedReach - 14.0) / 10.8))
  const nearestHour = Math.round(postingHour)

  // Dynamic sparkline points scaled by current slider intensity
  const sparkPath = useMemo(() => {
    const pts = [
      [8, 52],
      [28, 44 - intensity * 4],
      [48, 36 - intensity * 2],
      [68, 40 - intensity * 6],
      [88, 30 - intensity * 10],
      [108, 28 - intensity * 14],
      [128, 22 - intensity * 12],
      [142, 26 - intensity * 18],
    ]
    const line = `M ${pts.map((p) => `${p[0]} ${p[1].toFixed(1)}`).join(' L ')}`
    const area = `${line} L 142 60 L 8 60 Z`
    const end = pts[pts.length - 1]
    return { line, area, end }
  }, [intensity])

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

  const handleFocusSlider = () => {
    sliderRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    sliderRef.current?.focus()
  }

  const displayError = oauthError || error
  const tickCount = 37
  const hourLabels = [
    { hr: 18, label: '6 PM' },
    { hr: 19, label: '7 PM' },
    { hr: 20, label: '8 PM' },
    { hr: 21, label: '9 PM' },
    { hr: 22, label: '10 PM' },
  ]

  return (
    <div className="lp-canvas min-h-screen lg:h-screen flex flex-col justify-between px-5 sm:px-8 lg:px-14 py-5">
      {/* Warm Sunset-Amber, Rose-Magenta & Royal-Violet Glow */}
      <div className="lp-glow" />

      {/* Top Minimal Navigation Bar */}
      <header className="relative z-20 max-w-[1320px] w-full mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <PulseSquareIcon />
          <span className="font-sans text-xl font-extrabold tracking-tight text-white">
            InstaPulse
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-white/75">
          <button
            type="button"
            onClick={() => setInfoModal('features')}
            className="hover:text-white transition-colors cursor-pointer"
          >
            Features
          </button>
          <button
            type="button"
            onClick={() => setInfoModal('how')}
            className="hover:text-white transition-colors cursor-pointer"
          >
            How it works
          </button>
          <button
            type="button"
            onClick={() => setInfoModal('faq')}
            className="hover:text-white transition-colors cursor-pointer"
          >
            FAQ
          </button>
        </nav>

        <button
          type="button"
          onClick={handleFocusSlider}
          className="lp-glass-panel !rounded-full px-4 py-2 text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-2 hover:border-white/35 transition-colors cursor-pointer"
        >
          <Play className="w-3.5 h-3.5" />
          Try demo
        </button>
      </header>

      {/* Main Split Hero */}
      <main className="relative z-10 max-w-[1320px] w-full mx-auto flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-4 items-center py-4 lg:py-0">
        {/* Left Column — Cinematic Mixed-Font Typography + Tactile CTA */}
        <div className="lg:col-span-5 flex flex-col items-start animate-rise">
          {/* Eyebrow with coral pulse icon */}
          <div className="inline-flex items-center gap-2.5 mb-5">
            <svg viewBox="0 0 32 16" className="w-7 h-3.5" fill="none">
              <polyline
                points="0,9 9,9 12,2 16,14 19.5,6.5 22,9 32,9"
                stroke="#FF6B4A"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="font-sans text-[11px] sm:text-xs font-bold uppercase tracking-[0.2em] text-[#FF8066]">
              AI for Instagram Creators
            </span>
          </div>

          {/* Mixed-Font Headline */}
          <h1 className="text-[52px] sm:text-[64px] xl:text-[74px] leading-[1.02] tracking-[-0.03em] font-extrabold text-white mb-5">
            <span className="block">Make every</span>
            <span className="block">
              <span className="font-serif-italic font-bold lp-reel-text pr-2">Reel</span>
              <span className="text-[#FF4F87]">count.</span>
            </span>
          </h1>

          {/* Concise 2-line Subtitle */}
          <p className="text-base sm:text-lg text-white/65 max-w-md leading-relaxed mb-8">
            See how timing changes your predicted reach. Get AI captions tailored to your audience.
          </p>

          {/* Status / Error */}
          {isWaitingForOAuth && (
            <div className="mb-4 inline-flex items-center gap-3 lp-glass-panel !rounded-full px-4 py-2 text-xs">
              <Loader2 className="w-3.5 h-3.5 text-[#FF7B38] animate-spin" />
              <span className="text-white font-medium">Waiting for Instagram...</span>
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
            <div className="mb-4 max-w-sm rounded-2xl border border-[#EC4899]/45 bg-[#EC4899]/15 backdrop-blur-xl px-4 py-2 text-xs text-white">
              {displayError}
            </div>
          )}

          {/* Claymorphic + Gradient CTA Pill */}
          <button
            onClick={handleConnect}
            disabled={oauthLoading || isLoading || isWaitingForOAuth}
            className="lp-cta-btn px-7 py-3.5 text-sm sm:text-base font-bold inline-flex items-center gap-2.5 cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed"
          >
            {oauthLoading || isWaitingForOAuth ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Instagram className="w-5 h-5" />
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

        {/* Right Column — 3D Pop-Out Creator Frame + Pulse Ribbon + Interactive Time Slider */}
        <div className="lg:col-span-7 relative flex flex-col items-center justify-center animate-rise-delay pt-8 lg:pt-0">
          <div className="relative w-full max-w-[600px] h-[440px] sm:h-[500px] flex items-center justify-center">
            {/* Tilted Vertical Dark-Glass Instagram Reel Frame */}
            <div
              className="absolute right-[10%] sm:right-[12%] top-[7%] w-[210px] sm:w-[248px] h-[320px] sm:h-[378px] rounded-[28px] overflow-hidden border border-white/40 shadow-[0_30px_70px_-15px_rgba(0,0,0,0.85),0_0_55px_-12px_rgba(255,107,43,0.45)] z-10"
              style={{
                transform: 'perspective(1000px) rotate(5deg) rotateY(-8deg)',
                background:
                  'linear-gradient(180deg, #FF9E64 0%, #E05E83 34%, #6D3B5E 62%, #241528 100%)',
              }}
            >
              {/* Sunset coastal cliff SVG backdrop inside the Reel */}
              <svg viewBox="0 0 250 380" className="absolute inset-0 w-full h-full" preserveAspectRatio="xMidYMid slice">
                <defs>
                  <linearGradient id="reel-sky" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#94A3B8" stopOpacity="0.45" />
                    <stop offset="32%" stopColor="#F59E0B" stopOpacity="0.85" />
                    <stop offset="56%" stopColor="#FF6B2B" />
                    <stop offset="100%" stopColor="#1E1426" />
                  </linearGradient>
                  <radialGradient id="reel-sun" cx="46%" cy="54%" r="28%">
                    <stop offset="0%" stopColor="#FFF7D6" />
                    <stop offset="35%" stopColor="#FFD166" stopOpacity="0.85" />
                    <stop offset="100%" stopColor="#FF6B2B" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <rect width="250" height="380" fill="url(#reel-sky)" />
                <circle cx="115" cy="205" r="78" fill="url(#reel-sun)" />
                <circle cx="115" cy="205" r="10" fill="#FFFBEB" />
                {/* Distant ocean horizon */}
                <rect x="0" y="220" width="250" height="160" fill="#3B2133" />
                <rect x="0" y="220" width="250" height="28" fill="#FF9A5A" fillOpacity="0.32" />
                {/* Shimmering sun reflection */}
                <ellipse cx="115" cy="236" rx="34" ry="8" fill="#FFD166" fillOpacity="0.45" />
                <ellipse cx="115" cy="252" rx="18" ry="5" fill="#FF7B38" fillOpacity="0.38" />
                {/* Coastal cliffs */}
                <path d="M0,210 L40,198 L72,216 L96,238 L120,256 L142,272 L90,340 L0,340 Z" fill="#1F1220" />
                <path d="M168,248 L205,222 L250,214 L250,380 L150,380 L165,280 Z" fill="#1B101D" />
                <path d="M0,305 L85,282 L160,310 L250,295 L250,380 L0,380 Z" fill="#120A16" />
              </svg>

              {/* Soft inner top specular highlight */}
              <div className="pointer-events-none absolute inset-0 rounded-[28px] border border-white/25" />

              {/* Reels top badge */}
              <div className="relative z-10 flex items-center gap-1.5 px-4 pt-3.5 text-white text-xs font-semibold drop-shadow">
                <Film className="w-4 h-4" />
                Reels
              </div>

              {/* Bottom Reel icons + progress bar */}
              <div className="absolute inset-x-0 bottom-0 z-10 px-4 pb-11 pt-12 bg-gradient-to-t from-black/75 to-transparent">
                <div className="flex items-center gap-3 text-white/90 mb-2">
                  <Heart className="w-4 h-4" />
                  <MessageCircle className="w-4 h-4" />
                  <Send className="w-4 h-4" />
                </div>
                <div className="h-[2.5px] rounded-full bg-white/25 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-white transition-all duration-200"
                    style={{ width: `${32 + intensity * 58}%` }}
                  />
                </div>
              </div>
            </div>

            {/* 3D Pop-Out Creator Portrait (Layered in front of & above Reel border) */}
            {portraitOk && (
              <div
                className="pointer-events-none absolute left-[2%] sm:left-[6%] top-[-2%] w-[64%] sm:w-[66%] h-[82%] z-20 flex items-end justify-center"
                style={{
                  WebkitMaskImage:
                    'radial-gradient(ellipse 68% 72% at 54% 48%, #000 58%, transparent 98%)',
                  maskImage:
                    'radial-gradient(ellipse 68% 72% at 54% 48%, #000 58%, transparent 98%)',
                }}
              >
                <img
                  src="/hero-creator.jpg"
                  alt="Instagram creator smiling in sunset light"
                  onError={() => setPortraitOk(false)}
                  className="w-full h-full object-contain object-bottom mix-blend-lighten drop-shadow-[0_12px_36px_rgba(255,107,43,0.3)]"
                />
              </div>
            )}

            {/* 3D Glowing Pulse Wave Ribbon wrapping lower half */}
            <PulseWaveRibbon intensity={intensity} />

            {/* Floating Liquid-Glass "Predicted reach" Card (Top Right of Reel) */}
            <div className="lp-glass-panel absolute right-[0%] sm:right-[1%] top-[16%] sm:top-[18%] w-[166px] sm:w-[196px] rounded-[22px] p-4 z-30">
              <div className="text-[11px] sm:text-xs font-medium text-white/75 mb-1">
                Predicted reach
              </div>
              <div className="font-sans text-3xl sm:text-[34px] font-extrabold tracking-tight text-white leading-none mb-2 font-tabular">
                {predictedReach.toFixed(1)}K
              </div>

              {/* Dynamic glowing pink-orange sparkline */}
              <svg viewBox="0 0 150 62" className="w-full h-[46px] overflow-visible">
                <defs>
                  <linearGradient id="spark-line" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#FF7B38" />
                    <stop offset="55%" stopColor="#FF4F87" />
                    <stop offset="100%" stopColor="#EC4899" />
                  </linearGradient>
                  <linearGradient id="spark-fill" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#EC4899" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#EC4899" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <path
                  d={sparkPath.area}
                  fill="url(#spark-fill)"
                  style={{ transition: 'd 220ms ease-out' }}
                />
                <path
                  d={sparkPath.line}
                  fill="none"
                  stroke="url(#spark-line)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ transition: 'd 220ms ease-out' }}
                />
                <circle
                  cx={sparkPath.end[0]}
                  cy={sparkPath.end[1]}
                  r="4.2"
                  fill="#FFF"
                  stroke="#EC4899"
                  strokeWidth="2.2"
                  style={{ filter: 'drop-shadow(0 0 8px #EC4899)' }}
                />
              </svg>
            </div>

            {/* Interactive Posting-Time Slider (`6 PM` to `10 PM`) */}
            <div className="lp-glass-panel absolute bottom-[2%] right-[1%] sm:right-[4%] w-[94%] sm:w-[430px] rounded-[24px] px-5 pt-4 pb-3.5 z-30">
              <div className="flex items-center justify-between gap-3 mb-3.5">
                <div className="flex items-center gap-2.5">
                  <Clock className="w-5 h-5 text-white/90" />
                  <span className="text-sm sm:text-base font-semibold text-white">
                    Posting time
                  </span>
                </div>
                <span className="rounded-full bg-[#24132B]/90 border border-[#EC4899]/40 px-3.5 py-1 font-tabular text-xs sm:text-sm font-bold text-[#FF85B3] shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)]">
                  {formatHourBadge(postingHour)}
                </span>
              </div>

              {/* Calibrated Tick Marks + Overlaid Interactive Range Input */}
              <div className="relative h-8 flex items-center">
                <div className="w-full flex items-center justify-between px-1 pointer-events-none">
                  {Array.from({ length: tickCount }, (_, i) => {
                    const isMajor = i % 9 === 0
                    const frac = i / (tickCount - 1)
                    const hr = 18 + frac * 4
                    const active = Math.abs(hr - postingHour) <= 0.18
                    return (
                      <span
                        key={i}
                        className={`rounded-full transition-colors ${
                          isMajor ? 'w-[2px] h-5' : 'w-[1.5px] h-2.5'
                        }`}
                        style={{
                          background: active
                            ? '#FFFFFF'
                            : hr <= postingHour
                            ? isMajor
                              ? '#FFD166'
                              : '#FF7B54'
                            : 'rgba(255,255,255,0.35)',
                        }}
                      />
                    )
                  })}
                </div>

                <input
                  ref={sliderRef}
                  type="range"
                  min={18}
                  max={22}
                  step={0.1}
                  value={postingHour}
                  onChange={(e) => setPostingHour(Number(e.target.value))}
                  aria-label="Posting time between 6 PM and 10 PM"
                  className="lp-range absolute inset-0 w-full h-full m-0"
                />
              </div>

              {/* Hour labels */}
              <div className="flex items-center justify-between mt-1 px-0.5">
                {hourLabels.map((item) => (
                  <button
                    key={item.hr}
                    type="button"
                    onClick={() => setPostingHour(item.hr)}
                    className={`text-[11px] font-semibold transition-colors cursor-pointer ${
                      nearestHour === item.hr
                        ? 'text-[#FF5E9C] font-bold'
                        : 'text-white/65 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <p className="relative z-30 text-[11px] sm:text-xs text-white/65 mt-1 tracking-wide">
            Sample Reel <span className="mx-1.5 text-white/35">•</span> Drag to explore reach
          </p>
        </div>
      </main>

      {/* Sleek Frosted Info Modal for Features / How it works / FAQ */}
      {infoModal && MODAL_CONTENT[infoModal] && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setInfoModal(null)}
        >
          <div
            className="lp-glass-panel rounded-[26px] max-w-md w-full p-6 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setInfoModal(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
            <h2 className="text-xl font-bold text-white mb-5">
              {MODAL_CONTENT[infoModal].title}
            </h2>
            <div className="space-y-4">
              {MODAL_CONTENT[infoModal].items.map(({ icon: Icon, heading, desc }) => (
                <div key={heading} className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#FF6B2B]/25 to-[#EC4899]/25 border border-white/15 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-[#FF85B3]" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">{heading}</div>
                    <div className="text-xs text-white/65 leading-relaxed mt-0.5">{desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
