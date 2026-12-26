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
import LiquidGlassCard from './LiquidGlassCard'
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
      {/* Left Console: Neumorphic Controls + Skeuomorphic Hardware Cues + Claymorphic CTA */}
      <LiquidGlassCard className="lg:col-span-5 p-6">
        <div className="h-full flex flex-col justify-between space-y-5">
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="metal-bezel w-9 h-9 rounded-xl flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-[#EC4899]" />
                </div>
                <h2 className="font-display text-xl font-bold text-[#F8FAFC]">Caption Studio</h2>
              </div>
              <span className="keycap !rounded-full px-3 py-1 font-tabular text-[11px] font-semibold">
                {draftCaption.length} ch
              </span>
            </div>

            {/* Layer 4: Neumorphic Format Selector Track */}
            <div className="neu-track rounded-full p-1.5 grid grid-cols-3 gap-1">
              {FORMATS.map(({ id, label, icon: Icon }) => {
                const active = mediaType === id
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMediaType(id)}
                    className={`py-2 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      active
                        ? 'neu-toggle-active'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#EC4899]' : ''}`} />
                    {label}
                  </button>
                )
              })}
            </div>

            {/* Recessed Posting Time Controls */}
            <div className="grid grid-cols-2 gap-3">
              <div className="neu-well p-3.5">
                <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#94A3B8] mb-1.5">
                  <Calendar className="w-3 h-3 text-[#7C3AED]" />
                  Day
                </label>
                <select
                  value={dayOfWeek}
                  onChange={(e) => setDayOfWeek(e.target.value)}
                  className="w-full bg-transparent text-sm font-semibold text-[#F8FAFC] focus:outline-none cursor-pointer"
                >
                  {DAYS.map((d) => (
                    <option key={d} value={d} className="bg-[#0D0D1A] text-[#F8FAFC]">
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div className="neu-well p-3.5">
                <label className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#94A3B8] mb-2">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-[#F59E0B]" />
                    Hour
                  </span>
                  <span className="font-tabular text-xs font-bold text-[#F8FAFC]">
                    {String(postHour).padStart(2, '0')}:00
                  </span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={23}
                  value={postHour}
                  onChange={(e) => setPostHour(Number(e.target.value))}
                  className="w-full accent-[#EC4899] cursor-pointer"
                />
              </div>
            </div>

            {/* Layer 4: Recessed Neumorphic Draft Input Well */}
            <textarea
              value={draftCaption}
              onChange={(e) => setDraftCaption(e.target.value)}
              rows={7}
              placeholder="Drop your rough draft here..."
              className="w-full neu-well p-4 text-sm leading-relaxed resize-none"
            />

            {/* Layer 5: Topic Keycap Chips */}
            {keywords?.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {keywords.slice(0, 5).map((kw) => (
                  <span
                    key={kw}
                    className="keycap !rounded-full px-2.5 py-1 text-[10px] font-semibold"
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

          {/* Layer 3: Tactile Claymorphic CTA */}
          <button
            onClick={handleOptimize}
            disabled={isRunning}
            className="clay-cta w-full py-4 px-5 text-[#F8FAFC] font-display font-bold text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed"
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
      </LiquidGlassCard>

      {/* Right Scoreboard: Liquid Glass + Hardware Virality Dial + Claymorphic Lift Badge */}
      <LiquidGlassCard className="lg:col-span-7 p-6">
        {!result ? (
          <div className="h-full min-h-[460px] flex flex-col items-center justify-center text-center gap-6">
            <ViralityDial score={0} size={156} label="READY" />
            <div>
              <h3 className="font-display text-2xl font-bold text-[#F8FAFC] mb-2">
                Before → After Arena
              </h3>
              <div className="flex items-center justify-center gap-2.5">
                <span className="keycap !rounded-full px-3 py-1 text-xs font-semibold">Hook</span>
                <span className="keycap !rounded-full px-3 py-1 text-xs font-semibold">SEO Tags</span>
                <span className="keycap !rounded-full px-3 py-1 text-xs font-semibold">CTA</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="h-full flex flex-col justify-between space-y-5">
            {/* Top Scoreboard with Hardware Dial & Clay Lift Pill */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
              <div className="flex items-center gap-5">
                <ViralityDial score={result.after.content_score} size={126} label="SCORE" />
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="led-emerald" />
                    <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#94A3B8]">
                      Verified Output
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-tabular text-2xl font-bold text-[#94A3B8]">
                      {result.before.reach.toLocaleString()}
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#EC4899]" />
                    <span className="font-tabular text-3xl font-bold text-[#F8FAFC]">
                      {result.after.reach.toLocaleString()}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#94A3B8]">
                    Likes + Saves:{' '}
                    <span className="font-tabular text-[#F8FAFC] font-semibold">
                      {result.after.likes_plus_saves.toLocaleString()}
                    </span>{' '}
                    · Eng:{' '}
                    <span className="font-tabular text-[#F8FAFC] font-semibold">
                      {(result.after.engagement_rate * 100).toFixed(2)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Layer 3: Claymorphic Lift Pill */}
              <span className="clay-lift-badge px-4 py-2 text-xs font-bold font-tabular inline-flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5" />
                {hasReachLift
                  ? `${formatSignedPct(result.lift.reach_pct)} Lift`
                  : `${formatSignedPct(result.lift.content_score_pct)} Score Lift`}
              </span>
            </div>

            {/* Rewritten Caption Well + Skeuomorphic 1-Click Copy Switch */}
            <div className="neu-well p-5 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#EC4899] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Rewritten Caption
                  </span>

                  {/* Layer 5: Physical Hardware Switch Button */}
                  <button
                    onClick={handleCopy}
                    className={`rounded-full px-4 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                      copied ? 'clay-lift-badge' : 'hardware-btn'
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

                <div className="text-sm text-[#F8FAFC] whitespace-pre-wrap leading-relaxed select-all max-h-[245px] overflow-y-auto pr-1">
                  {result.optimization.caption}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 mt-4 pt-3 border-t border-white/[0.06]">
                {result.signal_diff.map((s) => (
                  <span
                    key={s.signal}
                    className="keycap !rounded-full px-2.5 py-1 inline-flex items-center gap-1 text-[10px] font-semibold"
                  >
                    {s.improved && <CheckCircle2 className="w-3 h-3 text-[#10B981]" />}
                    {s.signal}: <span className="font-tabular text-[#F8FAFC]">{s.after}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </LiquidGlassCard>
    </div>
  )
}
