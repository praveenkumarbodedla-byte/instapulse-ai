import { useMemo, useRef, useState } from 'react'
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
  UploadCloud,
  X,
  Eye,
  CalendarClock,
} from 'lucide-react'
import { simulateAndOptimize } from '../api'
import { extractMediaKeyframes } from '../utils/mediaFrames'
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

  // Mandatory browser-side compressed media frames
  const fileInputRef = useRef(null)
  const [mediaAsset, setMediaAsset] = useState(null)
  const [isExtracting, setIsExtracting] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [mediaError, setMediaError] = useState('')

  const [isRunning, setIsRunning] = useState(false)
  const [wakeStatus, setWakeStatus] = useState('')
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [appliedBestTime, setAppliedBestTime] = useState(false)
  const [editableCaption, setEditableCaption] = useState('')
  const [isEditingCaption, setIsEditingCaption] = useState(false)
  const [copied, setCopied] = useState(false)

  const handleSelectedFile = async (file) => {
    if (!file) return
    setMediaError('')
    setError('')
    setIsExtracting(true)
    try {
      const extracted = await extractMediaKeyframes(file)
      setMediaAsset(extracted)
      if (extracted.kind === 'video' && mediaType === 'image') {
        setMediaType('reel')
      }
    } catch (err) {
      setMediaError(err?.message || 'Could not process that file. Try another photo or video.')
    } finally {
      setIsExtracting(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleClearMedia = () => {
    setMediaAsset(null)
    setMediaError('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleOptimize = async () => {
    if (!mediaAsset?.frames?.length) {
      setError('Upload your video or image so AI can analyze the visual scene.')
      return
    }
    setError('')
    setWakeStatus('')
    setCopied(false)
    setAppliedBestTime(false)
    setIsEditingCaption(false)
    setIsRunning(true)
    try {
      const data = await simulateAndOptimize(
        {
          ig_user_id: profile.ig_user_id,
          draft_caption: draftCaption,
          media_type: mediaType,
          day_of_week: dayOfWeek,
          post_hour: postHour,
          follower_count: Number(profile.follower_count || 0),
          account_multiplier: Number(profile.account_multiplier ?? 0.15),
          target_keywords: keywords,
          media_frames: mediaAsset.frames,
          optimize: true,
        },
        { onStatus: (msg) => setWakeStatus(msg) }
      )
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
      setWakeStatus('')
      setIsRunning(false)
    }
  }

  const handleApplyBestTime = () => {
    const audit = result?.timing_audit
    if (!audit?.best_day || audit?.best_hour === undefined) return
    setDayOfWeek(audit.best_day)
    setPostHour(Number(audit.best_hour))
    setAppliedBestTime(true)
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

  const timingAudit = result?.timing_audit || null
  const timingBoostPct =
    timingAudit && !timingAudit.is_optimal_time
      ? Number(timingAudit.timing_reach_boost_pct || 0)
      : 0
  const isOptimalNow = Boolean(timingAudit?.is_optimal_time || appliedBestTime)

  const originalReach = result
    ? Number(result.original_reach ?? result.before?.reach ?? 0)
    : 0
  const baseOptimizedReach = result
    ? Number(result.optimized_reach ?? result.after?.reach ?? 0)
    : 0
  const optimizedReach =
    appliedBestTime && timingBoostPct > 0
      ? Math.round(baseOptimizedReach * (1 + timingBoostPct / 100))
      : baseOptimizedReach

  const beforeScore = result
    ? Number(result.before?.virality_score ?? result.before?.content_score ?? 0)
    : 0
  const afterScore = result
    ? Math.min(
        96,
        Number(result.after?.virality_score ?? result.after?.content_score ?? 0) +
          (appliedBestTime && timingBoostPct > 0 ? 4 : 0)
      )
    : 0
  const reachPct =
    originalReach > 0 ? ((optimizedReach - originalReach) / originalReach) * 100 : 0
  const liftBadgeText = result
    ? reachPct > 0
      ? `${formatSignedPct(reachPct)} Reach Lift`
      : `${formatSignedPct(result.lift?.content_score_pct ?? 0)} Score Lift`
    : ''

  // Smooth glowing Before vs. After area chart
  const forecastChart = useMemo(() => {
    if (!result) return null
    const bPeak = Math.max(15, beforeScore)
    const aPeak = Math.max(bPeak + 8, afterScore)
    const maxVal = 110
    const baseY = 86
    const usableH = 68

    const curve = [0.22, 0.36, 0.56, 0.64, 0.84, 0.78, 1.0]
    const makePts = (peak) =>
      curve.map((s, i) => {
        const x = 8 + (i / (curve.length - 1)) * 284
        const y = baseY - (peak * s / maxVal) * usableH
        return { x, y }
      })

    const bPts = makePts(bPeak * 0.72)
    const aPts = makePts(aPeak)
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
  }, [result, beforeScore, afterScore])

  const canOptimize = Boolean(mediaAsset?.frames?.length) && !isExtracting && !isRunning
  const visualSceneText =
    result?.visual_scene_summary || result?.optimization?.visual_scene_summary || ''
  const holidayNote =
    result?.holiday_and_context_note ||
    result?.optimization?.holiday_and_context_note ||
    timingAudit?.holiday_hint ||
    ''

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch animate-rise">
      {/* Left Deck — Input Console */}
      <div className="lg:col-span-5 dash-card p-6 flex flex-col justify-between space-y-5">
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
            <div className="flex items-center gap-2 text-base font-bold text-[#F5F5F5]">
              <Clapperboard className="w-5 h-5 text-[#D4FF00]" />
              Caption Studio
            </div>
            <span className="font-tabular text-[11px] font-semibold px-2.5 py-0.5 rounded-full border border-white/12 text-[#9CA3AF]">
              {draftCaption.length} ch
            </span>
          </div>

          {/* 1. Mandatory Media Upload Dropzone */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".mp4,.mov,.jpg,.jpeg,.png,.webp,video/*,image/*"
              onChange={(e) => handleSelectedFile(e.target.files?.[0])}
              className="hidden"
            />

            {!mediaAsset ? (
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    fileInputRef.current?.click()
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault()
                  setIsDragging(true)
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setIsDragging(false)
                  handleSelectedFile(e.dataTransfer.files?.[0])
                }}
                className={`w-full rounded-2xl border-2 border-dashed p-5 text-center transition-all cursor-pointer ${
                  isDragging
                    ? 'border-[#D4FF00] bg-[#D4FF00]/10'
                    : 'border-white/18 bg-[#090A09] hover:border-[#D4FF00]/55 hover:bg-white/[0.03]'
                }`}
              >
                <div className="w-11 h-11 rounded-2xl bg-[#D4FF00]/12 border border-[#D4FF00]/30 mx-auto mb-3 flex items-center justify-center">
                  {isExtracting ? (
                    <Loader2 className="w-5 h-5 text-[#D4FF00] animate-spin" />
                  ) : (
                    <UploadCloud className="w-5 h-5 text-[#D4FF00]" />
                  )}
                </div>
                <div className="text-xs font-bold text-[#F5F5F5] leading-snug">
                  {isExtracting
                    ? 'Capturing visual keyframes...'
                    : 'Upload Your Reel / Carousel / Photo (Required for Visual AI Analysis)'}
                </div>
                <div className="text-[11px] text-[#9CA3AF] mt-1.5">
                  MP4, MOV, JPG, PNG or WebP · Compressed locally in your browser
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#0B0D0B] border border-[#D4FF00]/40 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#D4FF00]/15 border border-[#D4FF00]/40 text-[#D4FF00]">
                    <CheckCircle2 className="w-3 h-3" />
                    Visual Scene Captured
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-[11px] font-semibold text-[#9CA3AF] hover:text-[#F5F5F5] px-2 py-1 rounded-lg hover:bg-white/[0.06] cursor-pointer"
                    >
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={handleClearMedia}
                      aria-label="Remove uploaded media"
                      className="w-7 h-7 rounded-lg text-[#9CA3AF] hover:text-[#F5F5F5] hover:bg-white/[0.08] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div
                  className={`grid gap-2 ${
                    mediaAsset.frames.length > 1 ? 'grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {mediaAsset.frames.map((frameUrl, idx) => (
                    <div
                      key={idx}
                      className="relative rounded-xl overflow-hidden border border-white/10 bg-black aspect-[16/10]"
                    >
                      <img
                        src={frameUrl}
                        alt={mediaAsset.labels?.[idx] || `Keyframe ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-1.5 left-1.5 text-[9px] font-semibold px-1.5 py-0.5 rounded bg-black/75 text-[#F5F5F5] backdrop-blur-sm">
                        {mediaAsset.labels?.[idx] || `Frame ${idx + 1}`}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between text-[10px] font-tabular text-[#9CA3AF] px-0.5">
                  <span className="truncate max-w-[70%]">{mediaAsset.fileName}</span>
                  <span>{mediaAsset.approxKb} KB ready</span>
                </div>
              </div>
            )}

            {mediaError && (
              <div className="mt-2 rounded-xl border border-rose-500/40 bg-rose-500/12 px-3 py-2 text-[11px] text-rose-100">
                {mediaError}
              </div>
            )}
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
                onChange={(e) => {
                  setDayOfWeek(e.target.value)
                  setAppliedBestTime(false)
                }}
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
                onChange={(e) => {
                  setPostHour(Number(e.target.value))
                  setAppliedBestTime(false)
                }}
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
            rows={5}
            placeholder="Write your rough draft caption (or leave brief notes)..."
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

        <div className="space-y-2">
          <button
            onClick={handleOptimize}
            disabled={!canOptimize}
            className="ip-lime-btn w-full py-3.5 px-5 text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed disabled:shadow-none"
          >
            {isRunning ? (
              <>
                <Loader2 className="w-4.5 h-4.5 animate-spin" />
                Analyzing Visual Scene...
              </>
            ) : (
              <>
                <Sparkles className="w-4.5 h-4.5" />
                Optimize & Predict Reach ✨
              </>
            )}
          </button>

          {wakeStatus && (
            <p className="text-center text-[11px] text-[#D4FF00] flex items-center justify-center gap-1.5">
              <Loader2 className="w-3 h-3 animate-spin shrink-0" />
              <span>{wakeStatus}</span>
            </p>
          )}

          {!mediaAsset && (
            <p className="text-center text-[11px] text-[#9CA3AF]">
              Upload your video or image so AI can analyze the visual scene
            </p>
          )}
        </div>
      </div>

      {/* Right Panel — Forecast & AI Strategy */}
      <div className="lg:col-span-7 dash-card-focal p-6 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2 text-base font-semibold text-[#F5F5F5]">
            <Clapperboard className="w-5 h-5 text-[#D4FF00]" />
            Forecast & AI Strategy
          </div>
          {result ? (
            <span className="ip-lime-badge px-3 py-1 text-xs font-bold font-tabular inline-flex items-center gap-1.5 shadow-[0_0_16px_rgba(212,255,0,0.3)]">
              <TrendingUp className="w-3.5 h-3.5" />
              {liftBadgeText}
            </span>
          ) : (
            <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full border border-white/15 text-[#9CA3AF]">
              Awaiting Media
            </span>
          )}
        </div>

        {!result ? (
          <div className="flex-1 min-h-[460px] flex flex-col items-center justify-center text-center gap-3 px-4">
            <div className="w-14 h-14 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center">
              <Eye className="w-6 h-6 text-[#D4FF00]/80" />
            </div>
            <div className="text-sm font-semibold text-[#F5F5F5]">
              Upload media to unlock visual AI strategy
            </div>
            <p className="text-xs text-[#9CA3AF] max-w-xs">
              Drop a Reel, Carousel, or Photo and click{' '}
              <strong className="text-[#D4FF00]">Optimize & Predict Reach ✨</strong> for visual
              scene detection, smart posting-time & holiday insights, and your calibrated reach
              forecast.
            </p>
          </div>
        ) : (
          <div className="flex-1 flex flex-col justify-between space-y-4 pt-4">
            {/* 1. Visual Scene Detected Pill */}
            {visualSceneText && (
              <div className="rounded-2xl bg-white/[0.04] border border-white/12 px-4 py-3 flex items-start gap-2.5">
                <Eye className="w-4 h-4 text-[#D4FF00] shrink-0 mt-0.5" />
                <p className="text-xs text-[#F5F5F5] leading-relaxed">
                  <span className="font-bold text-[#D4FF00] mr-1.5">AI detected:</span>
                  {visualSceneText}
                </p>
              </div>
            )}

            {/* 2. Smart Timing & Holiday Advisor Card */}
            {timingAudit && (
              <div
                className={`rounded-2xl border px-4 py-3.5 space-y-2 ${
                  isOptimalNow
                    ? 'bg-emerald-500/10 border-emerald-400/35'
                    : 'bg-amber-500/10 border-amber-400/35'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <CalendarClock
                      className={`w-4 h-4 shrink-0 ${
                        isOptimalNow ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    />
                    {isOptimalNow ? (
                      <span className="text-emerald-200">
                        Peak Window Confirmed · {formatHour12(postHour)} ({dayOfWeek})
                      </span>
                    ) : (
                      <span className="text-amber-100">
                        Better Time Suggested: Post on{' '}
                        <strong className="text-[#D4FF00]">
                          {result.recommended_slot || timingAudit.best_slot_label}
                        </strong>{' '}
                        for{' '}
                        <strong className="text-emerald-300">
                          +{timingBoostPct.toFixed(1)}% Extra Reach
                        </strong>
                      </span>
                    )}
                  </div>

                  {!isOptimalNow && timingBoostPct > 0 && (
                    <button
                      type="button"
                      onClick={handleApplyBestTime}
                      className="ov-focus px-3 py-1.5 rounded-full bg-[#D4FF00] text-[#050605] text-[11px] font-bold hover:bg-[#E2FF4F] transition-colors cursor-pointer shrink-0"
                    >
                      Apply Best Time
                    </button>
                  )}
                </div>

                {holidayNote && (
                  <p className="text-[11px] text-[#E5E7EB]/85 leading-relaxed">{holidayNote}</p>
                )}
              </div>
            )}

            {/* 3. Before vs. After Predicted Reach Scoreboard + Circular Virality Score Gauge */}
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
                  <span className="text-white/20">•</span>
                  <span>
                    {dayOfWeek} · {formatHour12(postHour)}
                  </span>
                </div>
              </div>

              <ViralityDial score={afterScore} size={96} label="SCORE" />
            </div>

            {/* Curved Before vs. After Area Chart */}
            {forecastChart && (
              <div>
                <svg viewBox="0 0 300 96" className="w-full h-[108px] overflow-visible">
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

                  <path
                    d={forecastChart.beforeLine}
                    fill="none"
                    stroke="rgba(156,163,175,0.55)"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                    strokeLinecap="round"
                  />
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

            {/* 4. AI Caption Box with Regenerate, Edit & 1-Click Copy */}
            <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between">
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
                <div className="ip-well p-4 text-sm text-[#F5F5F5] whitespace-pre-wrap leading-relaxed select-all max-h-[200px] overflow-y-auto">
                  {editableCaption}
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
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
