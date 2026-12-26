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
} from 'lucide-react'
import { simulateAndOptimize } from '../api'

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
        follower_count: profile.follower_count,
        account_multiplier: profile.account_multiplier,
        target_keywords: keywords,
        optimize: true,
      })
      setResult({ ...data, originalDraft: draftCaption })
    } catch (err) {
      setError(err.message || 'Caption Studio is busy. Try again shortly.')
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
      {/* Left Glass Panel — Controls & Draft */}
      <div className="lg:col-span-5 glass-card p-6 flex flex-col justify-between space-y-5">
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-white flex items-center gap-2.5">
              <span className="w-9 h-9 clay-orb ig-gradient-bg flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-white" />
              </span>
              Caption Studio
            </h2>
            <span className="clay-pill rounded-full px-3 py-1 font-tabular text-[11px] font-semibold text-zinc-200">
              {draftCaption.length} chars
            </span>
          </div>

          {/* Tactile Format Pills */}
          <div className="grid grid-cols-3 gap-2">
            {FORMATS.map(({ id, label, icon: Icon }) => {
              const active = mediaType === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setMediaType(id)}
                  className={`py-2.5 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    active
                      ? 'clay-pill-brand text-white'
                      : 'clay-pill text-zinc-300 hover:text-white'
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
            <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3">
              <label className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                <Calendar className="w-3 h-3 text-[#515BD4]" />
                Day
              </label>
              <select
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(e.target.value)}
                className="w-full bg-transparent text-sm font-semibold text-white focus:outline-none cursor-pointer"
              >
                {DAYS.map((d) => (
                  <option key={d} value={d} className="bg-[#0F0D1C] text-white">
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3">
              <label className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3 text-[#F58529]" />
                  Hour
                </span>
                <span className="font-tabular text-xs font-bold text-white">
                  {String(postHour).padStart(2, '0')}:00
                </span>
              </label>
              <input
                type="range"
                min={0}
                max={23}
                value={postHour}
                onChange={(e) => setPostHour(Number(e.target.value))}
                className="w-full accent-[#DD2A7B] cursor-pointer"
              />
            </div>
          </div>

          {/* Draft Caption */}
          <textarea
            value={draftCaption}
            onChange={(e) => setDraftCaption(e.target.value)}
            rows={7}
            placeholder="Drop your rough draft here..."
            className="w-full glass-input rounded-2xl p-4 text-sm leading-relaxed resize-none"
          />

          {/* Top Topic Chips */}
          {keywords?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {keywords.slice(0, 5).map((kw) => (
                <span
                  key={kw}
                  className="clay-pill rounded-full px-2.5 py-1 text-[10px] font-semibold text-zinc-200"
                >
                  #{kw}
                </span>
              ))}
            </div>
          )}

          {error && (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs text-rose-100">
              {error}
            </div>
          )}
        </div>

        {/* Tactile 3D CTA */}
        <button
          onClick={handleOptimize}
          disabled={isRunning}
          className="clay-btn w-full rounded-2xl py-4 px-5 text-white font-display font-bold text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed"
        >
          {isRunning ? (
            <>
              <Loader2 className="w-4.5 h-4.5 animate-spin" />
              Optimizing...
            </>
          ) : (
            <>
              Optimize &amp; Predict Lift
              <Sparkles className="w-4.5 h-4.5" />
            </>
          )}
        </button>
      </div>

      {/* Right Glass Panel — Before vs After Scoreboard */}
      <div className="lg:col-span-7 glass-card p-6 flex flex-col justify-between">
        {!result ? (
          <div className="flex-1 min-h-[460px] flex flex-col items-center justify-center text-center">
            <div className="w-20 h-20 clay-orb ig-gradient-bg flex items-center justify-center mb-5 float-a">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
            <h3 className="font-display text-2xl font-bold text-white mb-2">
              Before → After Arena
            </h3>
            <div className="flex items-center gap-3 text-xs text-zinc-400">
              <span className="clay-pill rounded-full px-3 py-1">Hook</span>
              <span className="clay-pill rounded-full px-3 py-1">SEO Tags</span>
              <span className="clay-pill rounded-full px-3 py-1">CTA</span>
            </div>
          </div>
        ) : (
          <div className="space-y-5 h-full flex flex-col justify-between">
            {/* Scoreboard */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-lg font-bold text-white">Scoreboard</h3>
                <span className="clay-pill-green rounded-full px-4 py-1.5 text-xs font-bold font-tabular inline-flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5" />
                  {hasReachLift
                    ? `${formatSignedPct(result.lift.reach_pct)} Lift`
                    : `${formatSignedPct(result.lift.content_score_pct)} Score Lift`}
                </span>
              </div>

              <div className="rounded-2xl bg-white/[0.03] border border-white/[0.09] p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1">
                    Original Reach
                  </div>
                  <div className="font-tabular text-3xl font-bold text-zinc-400">
                    {result.before.reach.toLocaleString()}
                  </div>
                </div>

                <div className="w-10 h-10 clay-pill rounded-full flex items-center justify-center text-pink-300 shrink-0">
                  <ArrowRight className="w-4 h-4" />
                </div>

                <div className="text-right">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-pink-300 mb-1">
                    Optimized Reach
                  </div>
                  <div className="font-tabular text-3xl sm:text-4xl font-bold text-white">
                    {result.after.reach.toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Compact Metric Pods */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5 text-center">
                  <div className="text-[10px] text-zinc-400">Likes + Saves</div>
                  <div className="font-tabular text-lg font-bold text-white mt-0.5">
                    {result.after.likes_plus_saves.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5 text-center">
                  <div className="text-[10px] text-zinc-400">Engagement</div>
                  <div className="font-tabular text-lg font-bold text-white mt-0.5">
                    {(result.after.engagement_rate * 100).toFixed(2)}%
                  </div>
                </div>
                <div className="rounded-2xl bg-[#00E59B]/10 border border-[#00E59B]/30 p-3.5 text-center">
                  <div className="text-[10px] text-emerald-300">Caption Score</div>
                  <div className="font-tabular text-lg font-bold text-white mt-0.5">
                    {result.before.content_score} → {result.after.content_score}
                  </div>
                </div>
              </div>
            </div>

            {/* Rewritten Caption Box + Copy Button */}
            <div className="rounded-2xl bg-gradient-to-br from-[#DD2A7B]/12 via-[#8134AF]/8 to-transparent border border-[#DD2A7B]/35 p-5 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-pink-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Rewritten Caption
                  </span>
                  <button
                    onClick={handleCopy}
                    className={`rounded-full px-4 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                      copied ? 'clay-pill-green' : 'clay-white-btn'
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
                        Copy Caption
                      </>
                    )}
                  </button>
                </div>

                <div className="text-sm text-white whitespace-pre-wrap leading-relaxed select-all max-h-[240px] overflow-y-auto pr-1">
                  {result.optimization.caption}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 mt-4 pt-3 border-t border-white/[0.08]">
                {result.signal_diff.map((s) => (
                  <span
                    key={s.signal}
                    className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] border border-white/[0.1] px-2.5 py-1 text-[10px] font-semibold text-zinc-200"
                  >
                    {s.improved && <CheckCircle2 className="w-3 h-3 text-[#00E59B]" />}
                    {s.signal}: <span className="font-tabular text-white">{s.after}</span>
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
