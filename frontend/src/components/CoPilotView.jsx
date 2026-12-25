import { useState } from 'react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts'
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
  AlertCircle,
} from 'lucide-react'
import { simulateAndOptimize } from '../api'

const FORMATS = [
  { id: 'reel', label: 'Reel', icon: Film },
  { id: 'carousel', label: 'Carousel', icon: Layers },
  { id: 'image', label: 'Image', icon: ImageIcon },
]

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

function formatSignedPct(val) {
  if (val === null || val === undefined) return '0%'
  const num = Number(val)
  const sign = num > 0 ? '+' : ''
  return `${sign}${num.toFixed(1)}%`
}

function CompareTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="studio-card-elevated px-3.5 py-2.5 text-xs">
      <div className="font-bold text-white mb-1">{label}</div>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center justify-between gap-4 text-zinc-300">
          <span style={{ color: entry.color }}>{entry.name}</span>
          <span className="font-semibold text-white">
            {Number(entry.value).toLocaleString()}
          </span>
        </div>
      ))}
    </div>
  )
}

export default function CoPilotView({ profile, keywords }) {
  const [mediaType, setMediaType] = useState('reel')
  const [dayOfWeek, setDayOfWeek] = useState('Wednesday')
  const [postHour, setPostHour] = useState(18)
  const [draftCaption, setDraftCaption] = useState('')
  const [isRunning, setIsRunning] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [copied, setCopied] = useState(false)

  const liveHashtags = (draftCaption.match(/#/g) || []).length
  const liveHasCta = /comment|save|share|tag|link in bio|follow|click|dm|bookmark|let me know|drop a|tell me|swipe|grab|\?/i.test(
    draftCaption
  )

  const handleOptimize = async () => {
    if (!draftCaption.trim()) {
      setError('Write a quick draft caption first so we can optimize it for reach.')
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
      setError(
        err.message ||
          'Caption Studio is temporarily busy right now. Please try again in a moment.'
      )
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

  const comparisonChartData = result
    ? [
        {
          metric: 'Predicted Reach',
          Original: result.before.reach,
          Optimized: result.after.reach,
        },
        {
          metric: 'Likes + Saves',
          Original: result.before.likes_plus_saves,
          Optimized: result.after.likes_plus_saves,
        },
        {
          metric: 'Total Interactions',
          Original: result.before.interactions,
          Optimized: result.after.interactions,
        },
      ]
    : []

  const hasReachLift = result && result.lift.reach_pct > 0

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-fade-up">
      {/* Left Editor Panel */}
      <div className="lg:col-span-5 studio-card p-6 space-y-5">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider ig-gradient-text mb-1">
            <Sparkles className="w-3.5 h-3.5 text-pink-400" />
            Caption Studio
          </span>
          <h2 className="font-display text-xl font-bold text-white">Plan Your Next Post</h2>
          <p className="text-xs text-zinc-400 mt-1">
            Pick your format and posting window, add your rough draft, and let our AI craft a
            scroll-stopping caption built for saves and shares.
          </p>
        </div>

        {/* Media Format */}
        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-2">Post Format</label>
          <div className="grid grid-cols-3 gap-2">
            {FORMATS.map(({ id, label, icon: Icon }) => {
              const active = mediaType === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setMediaType(id)}
                  className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-zinc-950 border-white shadow-sm'
                      : 'bg-white/[0.04] text-zinc-300 border-white/[0.08] hover:bg-white/[0.08]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Day & Posting Hour */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300 mb-2">
              <Calendar className="w-3.5 h-3.5 text-sky-400" />
              Posting Day
            </label>
            <select
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(e.target.value)}
              className="w-full studio-input rounded-xl px-3 py-2.5 text-xs"
            >
              {DAYS.map((d) => (
                <option key={d} value={d} className="bg-zinc-900 text-white">
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="flex items-center justify-between text-xs font-medium text-zinc-300 mb-2">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                Posting Hour
              </span>
              <span className="font-semibold text-white">
                {String(postHour).padStart(2, '0')}:00
              </span>
            </label>
            <input
              type="range"
              min={0}
              max={23}
              value={postHour}
              onChange={(e) => setPostHour(Number(e.target.value))}
              className="w-full accent-pink-500 mt-2 cursor-pointer"
            />
          </div>
        </div>

        {/* Draft Caption */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-medium text-zinc-300">Your Draft Caption</label>
            <span className="text-[11px] text-zinc-500">{draftCaption.length} chars</span>
          </div>
          <textarea
            value={draftCaption}
            onChange={(e) => setDraftCaption(e.target.value)}
            rows={6}
            placeholder="Type your rough post idea, key takeaway, or draft caption here..."
            className="w-full studio-input rounded-xl px-4 py-3 text-sm leading-relaxed resize-y"
          />

          <div className="flex flex-wrap gap-2 mt-2.5">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border ${
                liveHasCta
                  ? 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25'
                  : 'bg-amber-500/12 text-amber-300 border-amber-500/25'
              }`}
            >
              {liveHasCta ? (
                <CheckCircle2 className="w-3 h-3" />
              ) : (
                <AlertCircle className="w-3 h-3" />
              )}
              {liveHasCta ? 'Call-to-Action included' : 'Add a Call-to-Action'}
            </span>
            <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-white/[0.04] text-zinc-300 border border-white/[0.08]">
              {liveHashtags} hashtags
            </span>
          </div>
        </div>

        {/* Creator's Top Performing Topics */}
        {keywords?.length > 0 && (
          <div>
            <div className="text-[11px] font-medium text-zinc-500 mb-1.5">
              Topics performing best for your audience:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {keywords.slice(0, 6).map((kw) => (
                <span
                  key={kw}
                  className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-white/[0.05] text-zinc-200 border border-white/[0.09]"
                >
                  #{kw}
                </span>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-100">
            {error}
          </div>
        )}

        <button
          onClick={handleOptimize}
          disabled={isRunning}
          className="w-full ig-gradient-bg hover:brightness-110 active:scale-[0.985] transition-all text-white text-sm font-semibold py-3.5 px-5 rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-pink-600/25 cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed"
        >
          {isRunning ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Crafting Your Caption...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Optimize Caption
            </>
          )}
        </button>
      </div>

      {/* Right Results Panel */}
      <div className="lg:col-span-7 space-y-5">
        {!result ? (
          <div className="studio-card p-10 text-center flex flex-col items-center justify-center min-h-[480px]">
            <div className="w-16 h-16 rounded-2xl ig-gradient-bg flex items-center justify-center mb-5 shadow-xl shadow-pink-600/25">
              <Sparkles className="w-7 h-7 text-white" />
            </div>
            <h3 className="font-display text-xl font-bold text-white mb-2">
              Your Smart Caption Studio
            </h3>
            <p className="text-sm text-zinc-400 max-w-md leading-relaxed">
              Add your draft and click <strong className="text-white">Optimize Caption</strong> to
              generate a hook-first rewrite, compare predicted performance side-by-side, and copy
              it in one click.
            </p>
          </div>
        ) : (
          <>
            {/* Performance Lift Header Card */}
            <div className="studio-card p-6 relative overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-[2px] ig-gradient-bg" />

              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Predicted Performance Comparison
                  </span>
                  <h3 className="font-display text-lg font-bold text-white">
                    Before vs. After Optimization
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5" />
                    {hasReachLift
                      ? `${formatSignedPct(result.lift.reach_pct)} Predicted Reach Lift`
                      : `${formatSignedPct(result.lift.content_score_pct)} Caption Score Lift`}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
                <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-3.5">
                  <div className="text-[11px] text-zinc-400 mb-1">Predicted Reach</div>
                  <div className="font-display text-lg font-bold text-white">
                    {result.after.reach.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    was {result.before.reach.toLocaleString()}
                  </div>
                </div>

                <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-3.5">
                  <div className="text-[11px] text-zinc-400 mb-1">Likes + Saves</div>
                  <div className="font-display text-lg font-bold text-white">
                    {result.after.likes_plus_saves.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    was {result.before.likes_plus_saves.toLocaleString()}
                  </div>
                </div>

                <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-3.5">
                  <div className="text-[11px] text-zinc-400 mb-1">Engagement Rate</div>
                  <div className="font-display text-lg font-bold text-white">
                    {(result.after.engagement_rate * 100).toFixed(2)}%
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    was {(result.before.engagement_rate * 100).toFixed(2)}%
                  </div>
                </div>

                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3.5">
                  <div className="text-[11px] text-emerald-300 font-medium mb-1">
                    Caption Score
                  </div>
                  <div className="font-display text-lg font-bold text-white">
                    {result.after.content_score}
                    <span className="text-xs font-normal text-zinc-400">/100</span>
                  </div>
                  <div className="text-[11px] text-emerald-300">
                    +{Math.max(0, result.lift.content_score_delta)} pts from{' '}
                    {result.before.content_score}
                  </div>
                </div>
              </div>

              {/* Seamless Dark Comparison Chart */}
              <div className="h-[185px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={comparisonChartData}
                    margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                    barGap={6}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis
                      dataKey="metric"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#A1A1AA', fontSize: 11 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#71717A', fontSize: 10 }}
                      tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v)}
                    />
                    <Tooltip content={<CompareTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                    <Legend wrapperStyle={{ fontSize: '11px', color: '#A1A1AA' }} />
                    <Bar dataKey="Original" fill="#52525B" radius={[8, 8, 0, 0]} maxBarSize={44} />
                    <Bar dataKey="Optimized" fill="#E1306C" radius={[8, 8, 0, 0]} maxBarSize={44} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Side-by-Side Original Draft vs. AI-Optimized Caption */}
            <div className="studio-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="font-display text-base font-bold text-white">
                    Original Draft vs. AI-Optimized Caption
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Structured with a hook before &ldquo;More...&rdquo;, searchable phrasing, CTA &amp; balanced hashtags.
                  </p>
                </div>

                <button
                  onClick={handleCopy}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    copied
                      ? 'bg-emerald-500 text-white'
                      : 'bg-white text-zinc-950 hover:bg-zinc-200'
                  }`}
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Caption
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-4 flex flex-col">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-2">
                    Original Draft
                  </div>
                  <div className="text-sm text-zinc-400 whitespace-pre-wrap leading-relaxed flex-1">
                    {result.originalDraft}
                  </div>
                </div>

                <div className="rounded-xl bg-gradient-to-br from-pink-500/10 via-violet-500/5 to-transparent border border-pink-500/25 p-4 flex flex-col">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-pink-300 mb-2 flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3" />
                    AI-Optimized Caption
                  </div>
                  <div className="text-sm text-white whitespace-pre-wrap leading-relaxed select-all flex-1">
                    {result.optimization.caption}
                  </div>
                </div>
              </div>

              {/* Clean Upgrade Checklist */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mt-4">
                {result.signal_diff.map((s) => (
                  <div
                    key={s.signal}
                    className="rounded-xl bg-white/[0.03] border border-white/[0.07] px-3 py-2"
                  >
                    <div className="text-[10px] text-zinc-500 mb-0.5 truncate">{s.signal}</div>
                    <div className="text-xs font-semibold text-white flex items-center gap-1">
                      <span>{s.after}</span>
                      {s.improved && (
                        <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                      )}
                    </div>
                    <div className="text-[10px] text-zinc-500">from {s.before}</div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
