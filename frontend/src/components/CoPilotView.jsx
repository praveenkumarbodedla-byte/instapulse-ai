import { useState } from 'react'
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
  ArrowRight,
  CheckCircle2,
  Clapperboard,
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

export default function CoPilotView({ profile, keywords }) {
  const [mediaType, setMediaType] = useState('reel')
  const [dayOfWeek, setDayOfWeek] = useState('Tuesday')
  const [postHour, setPostHour] = useState(20)
  const [draftCaption, setDraftCaption] = useState('')
  const [isRunning, setIsRunning] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [copied, setCopied] = useState(false)

  const handleOptimize = async () => {
    if (!draftCaption.trim()) {
      setError('Add a draft caption first.')
      return
    }
    setError('')
    setCopied(false)
    setIsRunning(true)
    try {
      const data = await simulateAndOptimize({
        ig_user_id: profile.ig_user_id,
        draft_caption: draftCaption,
        media_type: mediaType,
        day_of_week: dayOfWeek,
        post_hour: postHour,
        follower_count: Math.max(Number(profile.follower_count || 0), 1),
        account_multiplier: Number(profile.account_multiplier || 1.0),
        target_keywords: keywords,
        optimize: true,
      })
      setResult({ ...data, originalDraft: draftCaption })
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
    if (!result?.optimization?.caption) return
    try {
      await navigator.clipboard.writeText(result.optimization.caption)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  const hasReachLift = result && result.lift.reach_pct > 0

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch animate-rise">
      {/* Left Deck — Editorial Carbon Console */}
      <div className="lg:col-span-5 ip-card p-6 flex flex-col justify-between space-y-5">
        <div className="space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
            <div className="flex items-center gap-2 text-base font-bold text-[#F5F5F5]">
              <Clapperboard className="w-5 h-5 text-[#C9FF1E]" />
              Caption Studio
            </div>
            <span className="font-tabular text-[11px] font-semibold px-2.5 py-0.5 rounded-full border border-white/12 text-[#9CA3AF]">
              {draftCaption.length} ch
            </span>
          </div>

          {/* Format Switches */}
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
                      ? 'bg-[#C9FF1E] text-[#050605]'
                      : 'text-[#9CA3AF] hover:text-[#F5F5F5]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              )
            })}
          </div>

          {/* Day & Hour */}
          <div className="grid grid-cols-2 gap-3">
            <div className="ip-well p-3.5">
              <label className="flex items-center gap-1.5 font-tabular text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF] mb-1.5">
                <Calendar className="w-3 h-3 text-[#C9FF1E]" />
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
                  <Clock className="w-3 h-3 text-[#C9FF1E]" />
                  Hour
                </span>
                <span className="font-tabular text-xs font-bold text-[#C9FF1E]">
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

          {/* Draft Caption Well */}
          <textarea
            value={draftCaption}
            onChange={(e) => setDraftCaption(e.target.value)}
            rows={7}
            placeholder="Write your rough draft caption..."
            className="w-full ip-well p-4 text-sm leading-relaxed resize-none"
          />

          {/* Top Niche Topics */}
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
            <div className="rounded-xl border border-[#C9FF1E]/40 bg-[#C9FF1E]/10 px-4 py-2.5 text-xs text-[#F5F5F5]">
              {error}
            </div>
          )}
        </div>

        {/* Acid-Lime Primary CTA */}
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

      {/* Right Forecast Card — Matches Landing "Reel forecast" Style */}
      <div className="lg:col-span-7 ip-card p-6 flex flex-col justify-between">
        {!result ? (
          <div className="flex-1 min-h-[460px] flex flex-col items-center justify-center text-center gap-6">
            <ViralityDial score={0} size={156} label="READY" />
            <div>
              <h3 className="font-display uppercase text-3xl text-[#F5F5F5] mb-2">
                Reel <span className="text-[#C9FF1E]">Forecast</span>
              </h3>
              <p className="text-xs text-[#9CA3AF]">
                Enter a draft on the left to predict reach and generate an optimized caption.
              </p>
            </div>
          </div>
        ) : (
          <div className="h-full flex flex-col justify-between space-y-5">
            {/* Scoreboard Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
              <div className="flex items-center gap-5">
                <ViralityDial score={result.after.content_score} size={128} label="SCORE" />
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-[#9CA3AF]">Predicted reach</div>
                  <div className="flex items-center gap-3">
                    <span className="font-tabular text-2xl font-bold text-[#6B7280]">
                      {result.before.reach.toLocaleString()}
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#C9FF1E]" />
                    <span className="font-tabular text-3xl font-bold text-[#F5F5F5]">
                      {result.after.reach.toLocaleString()}
                    </span>
                  </div>
                  <div className="font-tabular text-[11px] text-[#9CA3AF]">
                    Likes+Saves:{' '}
                    <span className="text-[#F5F5F5] font-semibold">
                      {result.after.likes_plus_saves.toLocaleString()}
                    </span>{' '}
                    · Eng:{' '}
                    <span className="text-[#C9FF1E] font-semibold">
                      {(result.after.engagement_rate * 100).toFixed(2)}%
                    </span>
                  </div>
                </div>
              </div>

              <span className="ip-lime-badge px-4 py-2 text-xs font-bold font-tabular inline-flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5" />
                {hasReachLift
                  ? `${formatSignedPct(result.lift.reach_pct)} Reach Lift`
                  : `${formatSignedPct(result.lift.content_score_pct)} Score Lift`}
              </span>
            </div>

            {/* Rewritten Caption Well */}
            <div className="ip-well p-5 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#C9FF1E] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    AI caption
                  </span>

                  <button
                    onClick={handleCopy}
                    className={`rounded-full px-4 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                      copied ? 'ip-lime-btn' : 'ip-pill-btn'
                    }`}
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy caption
                      </>
                    )}
                  </button>
                </div>

                <div className="text-sm text-[#F5F5F5] whitespace-pre-wrap leading-relaxed select-all max-h-[245px] overflow-y-auto pr-1">
                  {result.optimization.caption}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 mt-4 pt-3 border-t border-white/[0.08]">
                {result.signal_diff.map((s) => (
                  <span
                    key={s.signal}
                    className="inline-flex items-center gap-1 rounded-full bg-white/[0.04] border border-white/[0.1] px-2.5 py-1 text-[10px] font-semibold text-[#9CA3AF]"
                  >
                    {s.improved && <CheckCircle2 className="w-3 h-3 text-[#C9FF1E]" />}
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
