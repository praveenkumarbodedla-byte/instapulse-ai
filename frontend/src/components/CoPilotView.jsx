import { useMemo, useState } from 'react'
import {
  Sparkles,
  Loader2,
  Copy,
  Check,
  TrendingUp,
  Film,
  Layers,
  Image as ImageIcon,
  Calendar,
  Clock,
  CheckCircle2,
  Clapperboard,
  RefreshCw,
  Pencil,
  ArrowRight,
} from 'lucide-react'
import { simulateAndOptimize } from '../api'
import ViralityDial from './ViralityDial'

const FORMATS = [
  { id: 'reel', label: 'Reel', icon: Film },
  { id: 'carousel', label: 'Carousel', icon: Layers },
  { id: 'image', label: 'Image', icon: ImageIcon },
]

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

function formatSignedPct(val) {
  const num = Number(val || 0)
  return `${num > 0 ? '+' : ''}${num.toFixed(1)}%`
}

function formatHour12(hr) {
  const h = Number(hr)
  const period = h >= 12 ? 'PM' : 'AM'
  const h12 = h > 12 ? h - 12 : h === 0 ? 12 : h
  return `${h12}:00 ${period} IST`
}

export default function CoPilotView({
  profile,
  keywords,
  draftCaption: controlledDraft,
  onChangeDraftCaption,
  mediaType: controlledMediaType,
  onChangeMediaType,
  studioContext = '',
  onClearContext,
}) {
  const [localMediaType, setLocalMediaType] = useState('reel')
  const [dayOfWeek, setDayOfWeek] = useState('Tuesday')
  const [postHour, setPostHour] = useState(20)
  const [localDraftCaption, setLocalDraftCaption] = useState('')
  const mediaType = controlledMediaType !== undefined ? controlledMediaType : localMediaType
  const setMediaType = onChangeMediaType || setLocalMediaType
  const draftCaption = controlledDraft !== undefined ? controlledDraft : localDraftCaption
  const setDraftCaption = onChangeDraftCaption || setLocalDraftCaption
  const [isRunning, setIsRunning] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [editableCaption, setEditableCaption] = useState('')
  const [isEditingCaption, setIsEditingCaption] = useState(false)
  const [copied, setCopied] = useState(false)

  const handleOptimize = async () => {
    if (!draftCaption.trim()) {
      setError('Add a draft caption first.')
      return
    }
    setError('')
    setCopied(false)
    setIsEditingCaption(false)
    setIsRunning(true)
    try {
      const data = await simulateAndOptimize({
        ig_user_id: profile.ig_user_id,
        draft_caption: draftCaption,
        media_type: mediaType,
        day_of_week: dayOfWeek,
        post_hour: postHour,
        follower_count: Number(profile.follower_count || 0),
        account_multiplier: Number(profile.account_multiplier ?? 0.15),
        target_keywords: keywords,
        optimize: true,
      })
      const nextCaption = data?.optimized_caption || data?.optimization?.caption || ''
      setResult({ ...data, originalDraft: draftCaption })
      setEditableCaption(nextCaption)
    } catch (err) {
      const msg =
        err?.response?.data?.detail?.[0]?.msg ||
        (typeof err?.response?.data?.detail === 'string' ? err.response.data.detail : '') ||
        (typeof err?.message === 'string' && err.message !== '[object Object]' ? err.message : '') ||
        'Optimization failed. Please try again.'
      setError(msg)
    } finally {
      setIsRunning(false)
    }
  }

  const handleCopy = async () => {
    if (!editableCaption) return
    try {
      await navigator.clipboard.writeText(editableCaption)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  // Smooth glowing Before vs. After area chart mirroring the landing "Reel forecast" card
  const forecastChart = useMemo(() => {
    if (!result) return null
    const beforeScore = Math.max(15, Number(result.before?.content_score || 30))
    const afterScore = Math.max(beforeScore + 8, Number(result.after?.content_score || 90))
    const maxVal = 110
    const baseY = 86
    const usableH = 68

    const shape = [0.22, 0.36, 0.56, 0.64, 0.84, 0.78, 1.0]
    const makePts = (peak) =>
      shape.map((s, i) => {
        const x = 8 + (i / (shape.length - 1)) * 284
        const y = baseY - (peak * s / maxVal) * usableH
        return { x, y }
      })

    const bPts = makePts(beforeScore * 0.72)
    const aPts = makePts(afterScore)
    const toLine = (pts) =>
      pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
    const toArea = (pts) =>
      `${toLine(pts)} L ${pts[pts.length - 1].x.toFixed(1)} ${baseY} L ${pts[0].x.toFixed(1)} ${baseY} Z`

    return {
      beforeLine: toLine(bPts),
      afterLine: toLine(aPts),
      afterArea: toArea(aPts),
      peak: aPts[aPts.length - 1],
      baseY,
    }
  }, [result])

  const originalReach = result
    ? Number(result.original_reach ?? result.before?.reach ?? 0)
    : 0
  const optimizedReach = result
    ? Number(result.optimized_reach ?? result.after?.reach ?? 0)
    : 0
  const beforeScore = result
    ? Number(result.before?.virality_score ?? result.before?.content_score ?? 0)
    : 0
  const afterScore = result
    ? Number(result.after?.virality_score ?? result.after?.content_score ?? 0)
    : 0
  const reachPct = result
    ? Number(result.lift?.reach_pct ?? result.lift_percentage ?? 0)
    : 0
  const liftBadgeText = result
    ? reachPct > 0
      ? `${formatSignedPct(reachPct)} Reach Lift`
      : `${formatSignedPct(result.lift?.content_score_pct ?? 0)} Score Lift`
    : ''

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch animate-rise">
      {/* Left Deck — Input Console */}
      <div className="lg:col-span-5 dash-card p-6 flex flex-col justify-between space-y-5">
        <div className="space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
            <div className="flex items-center gap-2 text-base font-bold text-[#F5F5F5]">
              <Clapperboard className="w-5 h-5 text-[#D4FF00]" />
              Caption Studio
            </div>
            <span className="font-tabular text-[11px] font-semibold px-2.5 py-0.5 rounded-full border border-white/12 text-[#9CA3AF]">
              {draftCaption.length} ch
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-[#090A09] border border-white/[0.08]">
            {FORMATS.map(({ id, label, icon: Icon }) => {
              const active = mediaType === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setMediaType(id)}
                  className={`py-2 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    active
                      ? 'bg-[#D4FF00] text-[#050605]'
                      : 'text-[#9CA3AF] hover:text-[#F5F5F5]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              )
            })}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="ip-well p-3.5">
              <label className="flex items-center gap-1.5 font-tabular text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF] mb-1.5">
                <Calendar className="w-3 h-3 text-[#D4FF00]" />
                Day
              </label>
              <select
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(e.target.value)}
                className="w-full bg-transparent text-sm font-semibold text-[#F5F5F5] focus:outline-none cursor-pointer"
              >
                {DAYS.map((d) => (
                  <option key={d} value={d} className="bg-[#111211] text-[#F5F5F5]">
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="ip-well p-3.5">
              <label className="flex items-center justify-between font-tabular text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF] mb-2">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3 text-[#D4FF00]" />
                  IST Hour
                </span>
                <span className="font-tabular text-xs font-bold text-[#D4FF00]">
                  {String(postHour).padStart(2, '0')}:00
                </span>
              </label>
              <input
                type="range"
                min={0}
                max={23}
                value={postHour}
                onChange={(e) => setPostHour(Number(e.target.value))}
                className="ip-range w-full h-3 bg-white/15 rounded-full"
              />
            </div>
          </div>

          {studioContext && (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#D4FF39]/10 border border-[#D4FF39]/30 px-3.5 py-2 text-xs text-[#FAFBF6]">
              <span className="truncate">
                <span className="text-[#D4FF39] font-semibold">Starting from:</span> {studioContext}
              </span>
              {onClearContext && (
                <button
                  type="button"
                  onClick={onClearContext}
                  className="text-[11px] font-semibold text-[#CDCDCF] hover:text-[#FAFBF6] shrink-0 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          )}

          <textarea
            value={draftCaption}
            onChange={(e) => setDraftCaption(e.target.value)}
            rows={7}
            placeholder="Write your rough draft caption..."
            className="w-full ip-well p-4 text-sm leading-relaxed resize-none"
          />

          {keywords?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {keywords.slice(0, 5).map((kw) => (
                <span
                  key={kw}
                  className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.1] text-[#9CA3AF]"
                >
                  #{kw}
                </span>
              ))}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-[#D4FF00]/40 bg-[#D4FF00]/10 px-4 py-2.5 text-xs text-[#F5F5F5]">
              {error}
            </div>
          )}
        </div>

        <button
          onClick={handleOptimize}
          disabled={isRunning}
          className="ip-lime-btn w-full py-3.5 px-5 text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed"
        >
          {isRunning ? (
            <>
              <Loader2 className="w-4.5 h-4.5 animate-spin" />
              Optimizing...
            </>
          ) : (
            <>
              <Sparkles className="w-4.5 h-4.5" />
              Optimize Caption
            </>
          )}
        </button>
      </div>

      {/* Right Panel — Mirrors the Landing Page's Exact "Reel forecast" Card */}
      <div className="lg:col-span-7 dash-card-focal p-6 flex flex-col justify-between">
        {/* Header matching Reel forecast */}
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2 text-base font-semibold text-[#F5F5F5]">
            <Clapperboard className="w-5 h-5 text-[#D4FF00]" />
            Reel forecast
          </div>
          {result ? (
            <span className="ip-lime-badge px-3 py-1 text-xs font-bold font-tabular inline-flex items-center gap-1.5 shadow-[0_0_16px_rgba(212,255,0,0.3)]">
              <TrendingUp className="w-3.5 h-3.5" />
              {liftBadgeText}
            </span>
          ) : (
            <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full border border-white/15 text-[#9CA3AF]">
              Ready
            </span>
          )}
        </div>

        {!result ? (
          <div className="flex-1 min-h-[420px] flex flex-col items-center justify-center text-center gap-3 px-4">
            <div className="font-kpi text-6xl text-white/15">—</div>
            <div className="text-sm font-semibold text-[#F5F5F5]">
              Your Reel forecast will appear here
            </div>
            <p className="text-xs text-[#9CA3AF] max-w-xs">
              Drop a rough draft and hit <strong className="text-[#D4FF00]">Optimize Caption</strong>{' '}
              to compare Before vs. After curves and generate your rewrite.
            </p>
          </div>
        ) : (
          <div className="flex-1 flex flex-col justify-between space-y-5 pt-4">
            {/* Big Bold Predicted Reach Readout + Dynamic Circular Virality Score Gauge */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs text-[#9CA3AF] mb-1">Predicted reach</div>
                <div className="flex items-baseline gap-3">
                  <div className="font-kpi text-5xl sm:text-6xl leading-none text-[#F5F5F5]">
                    {optimizedReach.toLocaleString()}
                  </div>
                  <div className="inline-flex items-center gap-1.5 font-tabular text-xs sm:text-sm">
                    <span className="text-[#9CA3AF]">{originalReach.toLocaleString()}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#D4FF00]" />
                    <span className="font-bold text-[#D4FF00]">
                      {optimizedReach.toLocaleString()}
                    </span>
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-3 text-[11px] font-tabular text-[#9CA3AF]">
                  <span>
                    Before: <strong className="text-[#F5F5F5]">{beforeScore}</strong>
                  </span>
                  <span className="text-white/20">•</span>
                  <span>
                    After: <strong className="text-[#D4FF00]">{afterScore}</strong>
                  </span>
                </div>
              </div>

              <ViralityDial score={afterScore} size={96} label="SCORE" />
            </div>

            {/* Glowing Curved Before vs. After Area Chart */}
            {forecastChart && (
              <div>
                <svg viewBox="0 0 300 96" className="w-full h-[120px] overflow-visible">
                  <defs>
                    <linearGradient id="cs-spark-fill" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#D4FF00" stopOpacity="0.34" />
                      <stop offset="100%" stopColor="#D4FF00" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>

                  {[22, 44, 66, 86].map((gy) => (
                    <line
                      key={gy}
                      x1="6"
                      y1={gy}
                      x2="294"
                      y2={gy}
                      stroke="rgba(255,255,255,0.08)"
                      strokeDasharray="3 3"
                      strokeWidth="1"
                    />
                  ))}

                  {/* Before dashed muted curve */}
                  <path
                    d={forecastChart.beforeLine}
                    fill="none"
                    stroke="rgba(156,163,175,0.55)"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                    strokeLinecap="round"
                  />

                  {/* After glowing neon-lime curve + fill */}
                  <path d={forecastChart.afterArea} fill="url(#cs-spark-fill)" />
                  <path
                    d={forecastChart.afterLine}
                    fill="none"
                    stroke="#D4FF00"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ filter: 'drop-shadow(0 0 8px rgba(212,255,0,0.45))' }}
                  />

                  {/* Vertical guide + peak node */}
                  <line
                    x1={forecastChart.peak.x}
                    y1={forecastChart.peak.y}
                    x2={forecastChart.peak.x}
                    y2={forecastChart.baseY}
                    stroke="rgba(212,255,0,0.4)"
                    strokeDasharray="3 3"
                  />
                  <circle
                    cx={forecastChart.peak.x}
                    cy={forecastChart.peak.y}
                    r="8"
                    fill="rgba(212,255,0,0.22)"
                  />
                  <circle
                    cx={forecastChart.peak.x}
                    cy={forecastChart.peak.y}
                    r="4.2"
                    fill="#050605"
                    stroke="#D4FF00"
                    strokeWidth="2.4"
                  />
                </svg>
                <div className="flex items-center justify-between text-[10px] font-tabular text-[#9CA3AF] px-1">
                  <span>0h</span>
                  <span>+4h</span>
                  <span>+8h</span>
                  <span>+12h</span>
                  <span>+16h</span>
                  <span>+20h</span>
                  <span className="text-[#D4FF00] font-bold">24h</span>
                </div>
              </div>
            )}

            {/* Best time Row */}
            <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 text-[#9CA3AF]">
                <Clock className="w-4 h-4 text-[#D4FF00]" />
                Planned slot
              </div>
              <span className="font-tabular font-bold text-[#F5F5F5]">
                {dayOfWeek} · {formatHour12(postHour)}
              </span>
            </div>

            {/* AI caption Row with 1-Click Copy, Edit, and Regenerate */}
            <div className="pt-3 border-t border-white/[0.08] space-y-2.5 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-[#D4FF00] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    AI caption
                  </span>
                  <div className="flex items-center gap-2.5 text-[#9CA3AF]">
                    <button
                      type="button"
                      onClick={handleOptimize}
                      disabled={isRunning}
                      title="Regenerate caption"
                      className="hover:text-[#D4FF00] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-4 h-4 ${isRunning ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingCaption((v) => !v)}
                      title="Edit caption"
                      className={`transition-colors cursor-pointer ${
                        isEditingCaption ? 'text-[#D4FF00]' : 'hover:text-[#F5F5F5]'
                      }`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleCopy}
                      title="Copy caption"
                      className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full border border-white/15 hover:border-[#D4FF00] hover:text-[#D4FF00] transition-colors cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#D4FF00]" />
                          <span className="text-[#D4FF00]">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {isEditingCaption ? (
                  <textarea
                    value={editableCaption}
                    onChange={(e) => setEditableCaption(e.target.value)}
                    rows={6}
                    autoFocus
                    className="w-full ip-well p-3.5 text-sm leading-relaxed resize-y"
                  />
                ) : (
                  <div className="ip-well p-4 text-sm text-[#F5F5F5] whitespace-pre-wrap leading-relaxed select-all max-h-[210px] overflow-y-auto">
                    {editableCaption}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                {result.signal_diff.map((s) => (
                  <span
                    key={s.signal}
                    className="inline-flex items-center gap-1 rounded-full bg-white/[0.04] border border-white/[0.1] px-2.5 py-1 text-[10px] font-semibold text-[#9CA3AF]"
                  >
                    {s.improved && <CheckCircle2 className="w-3 h-3 text-[#D4FF00]" />}
                    {s.signal}: <span className="font-tabular text-[#F5F5F5]">{s.after}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
