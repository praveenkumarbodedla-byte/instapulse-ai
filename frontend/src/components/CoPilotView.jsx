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
      {/* Left: Neumorphic & Skeuomorphic Control Deck */}
      <LiquidGlassCard className="lg:col-span-5 p-6">
        <div className="h-full flex flex-col justify-between space-y-5">
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="titanium-bezel w-9 h-9 rounded-xl flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-[#FFD166]" />
                </div>
                <h2 className="font-display text-xl font-bold text-[#F8FAFC]">Control Deck</h2>
              </div>
              <span className="glass-keycap !rounded-full px-3 py-1 font-tabular text-[11px] font-semibold">
                {draftCaption.length} ch
              </span>
            </div>

            {/* Physical-Style Format Switches */}
            <div className="neu-track rounded-full p-1.5 grid grid-cols-3 gap-1">
              {FORMATS.map(({ id, label, icon: Icon }) => {
                const active = mediaType === id
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMediaType(id)}
                    className={`py-2 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      active ? 'neu-active' : 'text-[#F8FAFC]/55 hover:text-[#F8FAFC]'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#00F5D4]' : ''}`} />
                    {label}
                  </button>
                )
              })}
            </div>

            {/* Time Selector */}
            <div className="grid grid-cols-2 gap-3">
              <div className="neu-console p-3.5">
                <label className="flex items-center gap-1.5 font-tabular text-[10px] font-bold uppercase tracking-wider text-[#F8FAFC]/55 mb-1.5">
                  <Calendar className="w-3 h-3 text-[#00F5D4]" />
                  Day
                </label>
                <select
                  value={dayOfWeek}
                  onChange={(e) => setDayOfWeek(e.target.value)}
                  className="w-full bg-transparent text-sm font-semibold text-[#F8FAFC] focus:outline-none cursor-pointer"
                >
                  {DAYS.map((d) => (
                    <option key={d} value={d} className="bg-[#0A0B12] text-[#F8FAFC]">
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div className="neu-console p-3.5">
                <label className="flex items-center justify-between font-tabular text-[10px] font-bold uppercase tracking-wider text-[#F8FAFC]/55 mb-2">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-[#FF5E3A]" />
                    Hour
                  </span>
                  <span className="font-tabular text-xs font-bold text-[#FFD166]">
                    {String(postHour).padStart(2, '0')}:00
                  </span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={23}
                  value={postHour}
                  onChange={(e) => setPostHour(Number(e.target.value))}
                  className="w-full accent-[#00F5D4] cursor-pointer"
                />
              </div>
            </div>

            {/* Deep Recessed Draft Well */}
            <textarea
              value={draftCaption}
              onChange={(e) => setDraftCaption(e.target.value)}
              rows={7}
              placeholder="Enter rough post draft..."
              className="w-full neu-console p-4 text-sm leading-relaxed resize-none"
            />

            {keywords?.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {keywords.slice(0, 5).map((kw) => (
                  <span
                    key={kw}
                    className="glass-keycap !rounded-full px-2.5 py-1 text-[10px] font-semibold"
                  >
                    #{kw}
                  </span>
                ))}
              </div>
            )}

            {error && (
              <div className="rounded-2xl border border-[#FF5E3A]/45 bg-[#FF5E3A]/15 px-4 py-2.5 text-xs text-[#F8FAFC]">
                {error}
              </div>
            )}
          </div>

          {/* Chunky Claymorphic Trigger */}
          <button
            onClick={handleOptimize}
            disabled={isRunning}
            className="clay-jewel-cta w-full py-4 px-5 font-display font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed"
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

      {/* Right: Liquid Glass Holographic Scoreboard */}
      <LiquidGlassCard className="lg:col-span-7 p-6">
        {!result ? (
          <div className="h-full min-h-[460px] flex flex-col items-center justify-center text-center gap-6">
            <ViralityDial score={0} size={160} label="STANDBY" />
            <div>
              <h3 className="font-display text-2xl font-bold text-[#F8FAFC] mb-3">
                Dual-Console Arena
              </h3>
              <div className="flex items-center justify-center gap-2.5">
                <span className="glass-keycap !rounded-full px-3.5 py-1 text-xs font-semibold">
                  Hook
                </span>
                <span className="glass-keycap !rounded-full px-3.5 py-1 text-xs font-semibold">
                  SEO Tags
                </span>
                <span className="glass-keycap !rounded-full px-3.5 py-1 text-xs font-semibold">
                  CTA
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="h-full flex flex-col justify-between space-y-5">
            {/* Scoreboard Header with Skeuomorphic Dial & Claymorphic Lift Pill */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
              <div className="flex items-center gap-5">
                <ViralityDial score={result.after.content_score} size={132} label="SCORE" />
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="led-live" />
                    <span className="font-tabular text-[10px] font-bold uppercase tracking-[0.14em] text-[#00F5D4]">
                      Verified Telemetry
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-tabular text-2xl font-bold text-[#F8FAFC]/45">
                      {result.before.reach.toLocaleString()}
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#FF5E3A]" />
                    <span className="font-tabular text-3xl font-bold text-[#F8FAFC]">
                      {result.after.reach.toLocaleString()}
                    </span>
                  </div>
                  <div className="font-tabular text-[11px] text-[#F8FAFC]/65">
                    Likes+Saves: <span className="text-[#FFD166] font-bold">{result.after.likes_plus_saves.toLocaleString()}</span> · Eng:{' '}
                    <span className="text-[#00F5D4] font-bold">
                      {(result.after.engagement_rate * 100).toFixed(2)}%
                    </span>
                  </div>
                </div>
              </div>

              <span className="clay-lift px-4 py-2 text-xs font-bold font-tabular inline-flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5" />
                {hasReachLift
                  ? `${formatSignedPct(result.lift.reach_pct)} Reach Lift`
                  : `${formatSignedPct(result.lift.content_score_pct)} Score Lift`}
              </span>
            </div>

            {/* Rewritten Caption Well + Tactile Copy Keycap */}
            <div className="neu-console p-5 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="font-tabular text-[11px] font-bold uppercase tracking-[0.14em] text-[#FFD166] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Optimized Caption
                  </span>

                  <button
                    onClick={handleCopy}
                    className={`rounded-full px-4 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                      copied ? 'clay-lift' : 'glass-keycap'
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
                        Copy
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
                    className="glass-keycap !rounded-full px-2.5 py-1 inline-flex items-center gap-1 text-[10px] font-semibold"
                  >
                    {s.improved && <CheckCircle2 className="w-3 h-3 text-[#00F5D4]" />}
                    {s.signal}: <span className="font-tabular text-[#FFD166]">{s.after}</span>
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
