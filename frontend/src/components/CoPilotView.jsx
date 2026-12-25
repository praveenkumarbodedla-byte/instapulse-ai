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
  Wand2,
  Loader2,
  Copy,
  Check,
  TrendingUp,
  Info,
  Sparkles,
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
  if (val === null || val === undefined) return '0.0%'
  const sign = val > 0 ? '+' : ''
  return `${sign}${Number(val).toFixed(1)}%`
}

function CompareTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="ig-card-elevated px-3.5 py-2.5 text-xs border border-[#363636]">
      <div className="font-bold text-[#F5F5F5] mb-1">{label}</div>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center justify-between gap-4 text-[#A8A8A8]">
          <span style={{ color: entry.color }}>{entry.name}</span>
          <span className="font-mono font-semibold text-[#F5F5F5]">
            {Number(entry.value).toLocaleString()}
          </span>
        </div>
      ))}
    </div>
  )
}

export default function CoPilotView({
  profile,
  keywords,
  geminiApiKey,
  envGeminiConfigured = false,
}) {
  const [mediaType, setMediaType] = useState('reel')
  const [dayOfWeek, setDayOfWeek] = useState('Wednesday')
  const [postHour, setPostHour] = useState(18)
  const [draftCaption, setDraftCaption] = useState(
    'new python project video showing how i built a quick dashboard #coding'
  )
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
      setError('Enter a rough draft caption before clicking Optimize Caption.')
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
        gemini_api_key: geminiApiKey,
        optimize: true,
      })
      setResult(data)
    } catch (err) {
      setError(err.message || 'Optimization request failed.')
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
          metric: 'Est. Reach',
          Before: result.before.reach,
          After: result.after.reach,
        },
        {
          metric: 'Likes + Saves',
          Before: result.before.likes_plus_saves,
          After: result.after.likes_plus_saves,
        },
        {
          metric: 'Interactions',
          Before: result.before.interactions,
          After: result.after.interactions,
        },
      ]
    : []

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Split-Screen Editor */}
      <div className="lg:col-span-5 ig-card p-6 space-y-5">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider ig-gradient-text mb-1">
            <Wand2 className="w-3.5 h-3.5 text-[#E1306C]" />
            Pre-Post Simulator
          </div>
          <h2 className="text-lg font-bold text-[#F5F5F5]">Draft &amp; Schedule</h2>
          <p className="text-xs text-[#A8A8A8] mt-0.5">
            Configure format &amp; timing, rewrite with Gemini + TF-IDF, and re-score with XGBoost.
          </p>
        </div>

        {/* Media Format Selector */}
        <div>
          <label className="block text-xs font-medium text-[#A8A8A8] mb-2">Media Format</label>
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
                      ? 'bg-[#0095F6] text-white border-[#0095F6]'
                      : 'bg-[#1C1C1E] text-[#A8A8A8] border-[#363636] hover:text-[#F5F5F5] hover:border-[#737373]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Day & Hour */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="flex items-center gap-1.5 text-xs font-medium text-[#A8A8A8] mb-2">
              <Calendar className="w-3.5 h-3.5 text-[#0095F6]" />
              Day of Week
            </label>
            <select
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(e.target.value)}
              className="w-full ig-input rounded-xl px-3 py-2.5 text-xs"
            >
              {DAYS.map((d) => (
                <option key={d} value={d} className="bg-[#1C1C1E] text-[#F5F5F5]">
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="flex items-center justify-between text-xs font-medium text-[#A8A8A8] mb-2">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#F77737]" />
                Post Hour
              </span>
              <span className="font-mono text-[#F5F5F5] font-semibold">
                {String(postHour).padStart(2, '0')}:00
              </span>
            </label>
            <input
              type="range"
              min={0}
              max={23}
              value={postHour}
              onChange={(e) => setPostHour(Number(e.target.value))}
              className="w-full accent-[#E1306C] mt-2 cursor-pointer"
            />
          </div>
        </div>

        {/* Draft Caption Editor */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-medium text-[#A8A8A8]">Rough Draft Caption</label>
            <span className="text-[11px] font-mono text-[#737373]">{draftCaption.length} chars</span>
          </div>
          <textarea
            value={draftCaption}
            onChange={(e) => setDraftCaption(e.target.value)}
            rows={6}
            placeholder="Write your rough draft caption and hashtags..."
            className="w-full ig-input rounded-xl px-3.5 py-3 text-sm leading-relaxed resize-y"
          />

          {/* Live Diagnostic Pills */}
          <div className="flex flex-wrap gap-2 mt-2.5">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border ${
                liveHasCta
                  ? 'bg-[#00BA7C]/12 text-[#00BA7C] border-[#00BA7C]/30'
                  : 'bg-[#ED4956]/12 text-[#ED4956] border-[#ED4956]/30'
              }`}
            >
              {liveHasCta ? (
                <CheckCircle2 className="w-3 h-3" />
              ) : (
                <AlertCircle className="w-3 h-3" />
              )}
              {liveHasCta ? 'CTA Detected' : 'Missing CTA'}
            </span>
            <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#1C1C1E] text-[#A8A8A8] border border-[#363636]">
              #{liveHashtags} hashtags
            </span>
          </div>
        </div>

        {/* Target Keywords Preview */}
        {keywords?.length > 0 && (
          <div>
            <div className="text-[11px] font-medium text-[#737373] mb-1.5">
              Target SEO Keywords to weave in:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {keywords.slice(0, 6).map((kw) => (
                <span
                  key={kw}
                  className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#1C1C1E] text-[#F5F5F5] border border-[#363636]"
                >
                  #{kw}
                </span>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-[#ED4956]/40 bg-[#ED4956]/10 px-3.5 py-2.5 text-xs text-[#F5F5F5]">
            {error}
          </div>
        )}

        {/* Primary CTA — Signature 5-stop Instagram Gradient */}
        <button
          onClick={handleOptimize}
          disabled={isRunning}
          className="w-full ig-gradient-bg hover:opacity-92 active:scale-[0.99] transition-all text-white text-sm font-semibold py-3.5 px-4 rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-[#dc2743]/25 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {isRunning ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Optimizing with Gemini...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Optimize Caption
            </>
          )}
        </button>
      </div>

      {/* Right Split-Screen Results Panel */}
      <div className="lg:col-span-7 space-y-5">
        {!result ? (
          <div className="ig-card p-10 text-center flex flex-col items-center justify-center min-h-[460px]">
            <div className="w-16 h-16 rounded-2xl ig-gradient-bg flex items-center justify-center mb-5 shadow-lg shadow-[#dc2743]/25">
              <Sparkles className="w-7 h-7 text-white" />
            </div>
            <h3 className="text-lg font-bold text-[#F5F5F5] mb-2">Ready to Close the Loop</h3>
            <p className="text-sm text-[#A8A8A8] max-w-md leading-relaxed">
              Click <strong className="text-[#F5F5F5]">Optimize Caption</strong> to rewrite your
              rough draft using <strong className="text-[#F5F5F5]">Google Gemini 2.5 Flash</strong>{' '}
              plus your real historical top TF-IDF keywords, then automatically re-score it through
              XGBoost.
            </p>
          </div>
        ) : (
          <>
            {/* Before vs. After Reach Lift Card */}
            <div className="ig-card p-6 relative overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-[3px] ig-gradient-bg" />

              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#737373]">
                    Closed-Loop Verification
                  </span>
                  <h3 className="text-lg font-bold text-[#F5F5F5]">Before vs. After Lift</h3>
                </div>

                {/* Instagram Insights Green (+% Lift) Badges */}
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#00BA7C]/15 text-[#00BA7C] border border-[#00BA7C]/35 flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5" />
                    Reach {formatSignedPct(result.lift.reach_pct)}
                  </span>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#00BA7C]/15 text-[#00BA7C] border border-[#00BA7C]/35">
                    Readiness +{Math.max(0, result.lift.content_score_delta)} pts
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
                <div className="rounded-xl bg-[#1C1C1E] border border-[#363636] p-3.5">
                  <div className="text-[11px] text-[#A8A8A8] mb-1">Est. Reach</div>
                  <div className="text-lg font-bold text-[#F5F5F5]">
                    {result.after.reach.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-[#737373]">
                    was {result.before.reach.toLocaleString()}
                  </div>
                </div>

                <div className="rounded-xl bg-[#1C1C1E] border border-[#363636] p-3.5">
                  <div className="text-[11px] text-[#A8A8A8] mb-1">Likes + Saves</div>
                  <div className="text-lg font-bold text-[#F5F5F5]">
                    {result.after.likes_plus_saves.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-[#737373]">
                    was {result.before.likes_plus_saves.toLocaleString()}
                  </div>
                </div>

                <div className="rounded-xl bg-[#1C1C1E] border border-[#363636] p-3.5">
                  <div className="text-[11px] text-[#A8A8A8] mb-1">Engagement Rate</div>
                  <div className="text-lg font-bold text-[#F5F5F5]">
                    {(result.after.engagement_rate * 100).toFixed(2)}%
                  </div>
                  <div className="text-[11px] text-[#737373]">
                    was {(result.before.engagement_rate * 100).toFixed(2)}%
                  </div>
                </div>

                <div className="rounded-xl bg-[#1C1C1E] border border-[#00BA7C]/40 p-3.5">
                  <div className="text-[11px] text-[#00BA7C] font-medium mb-1">
                    Caption Readiness
                  </div>
                  <div className="text-lg font-bold text-[#F5F5F5]">
                    {result.after.content_score}
                    <span className="text-xs font-normal text-[#737373]">/100</span>
                  </div>
                  <div className="text-[11px] text-[#00BA7C]">
                    was {result.before.content_score}/100 (
                    {formatSignedPct(result.lift.content_score_pct)})
                  </div>
                </div>
              </div>

              {/* Side-by-Side Comparison Bar Chart */}
              <div className="h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={comparisonChartData}
                    margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                    barGap={6}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#262626" vertical={false} />
                    <XAxis
                      dataKey="metric"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#A8A8A8', fontSize: 11 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#737373', fontSize: 10 }}
                      tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v)}
                    />
                    <Tooltip content={<CompareTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                    <Legend wrapperStyle={{ fontSize: '11px', color: '#A8A8A8' }} />
                    <Bar dataKey="Before" fill="#0095F6" radius={[6, 6, 0, 0]} maxBarSize={44} />
                    <Bar dataKey="After" fill="#E1306C" radius={[6, 6, 0, 0]} maxBarSize={44} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {result.model_flat_note && (
                <div className="mt-4 rounded-xl border border-[#363636] bg-[#1C1C1E] px-3.5 py-2.5 flex items-start gap-2.5 text-[11px] text-[#A8A8A8] leading-relaxed">
                  <Info className="w-4 h-4 text-[#0095F6] shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-[#F5F5F5]">Model Transparency Note:</strong> Raw XGBoost
                    predicted{' '}
                    <code className="font-mono text-[#F5F5F5]">
                      {result.before.raw_prediction.toFixed(6)}
                    </code>{' '}
                    for both drafts because{' '}
                    <code className="text-[#F5F5F5]">base_engagement_model.pkl</code> relies heavily
                    on <code className="text-[#F5F5F5]">performance_bucket_label_*</code> and{' '}
                    <code className="text-[#F5F5F5]">post_datetime_*</code> splits. Retrain
                    without those columns to unlock caption-level XGBoost lift; the{' '}
                    <strong className="text-[#00BA7C]">Caption Readiness Score</strong> above tracks
                    real CTA, hashtag, SEO, and sentiment gains.
                  </div>
                </div>
              )}
            </div>

            {/* Rewritten Caption Card with #0095F6 1-Click Copy Button */}
            <div className="ig-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h3 className="text-sm font-bold text-[#F5F5F5] flex items-center gap-2">
                    AI-Rewritten Caption
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#1C1C1E] text-[#F5F5F5] border border-[#363636]">
                      Gemini 2.5 Flash
                    </span>
                  </h3>
                  <p className="text-[11px] text-[#737373] mt-0.5">{result.optimization.note}</p>
                </div>

                <button
                  onClick={handleCopy}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    copied
                      ? 'bg-[#00BA7C] text-white'
                      : 'bg-[#0095F6] hover:bg-[#1877F2] text-white'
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

              <div className="rounded-xl bg-[#1C1C1E] border border-[#363636] p-4 font-sans text-sm text-[#F5F5F5] whitespace-pre-wrap leading-relaxed select-all">
                {result.optimization.caption}
              </div>

              {/* Signal Diff Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mt-4">
                {result.signal_diff.map((s) => (
                  <div
                    key={s.signal}
                    className="rounded-xl bg-[#1C1C1E] border border-[#363636] px-3 py-2"
                  >
                    <div className="text-[10px] text-[#737373] mb-0.5 truncate">{s.signal}</div>
                    <div className="text-xs font-semibold text-[#F5F5F5] flex items-center gap-1">
                      <span>{s.after}</span>
                      {s.improved && (
                        <CheckCircle2 className="w-3 h-3 text-[#00BA7C] shrink-0" />
                      )}
                    </div>
                    <div className="text-[10px] text-[#737373]">from {s.before}</div>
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
