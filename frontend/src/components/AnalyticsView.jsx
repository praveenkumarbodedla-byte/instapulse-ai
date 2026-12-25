import { useMemo, useState } from 'react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  CartesianGrid,
} from 'recharts'
import {
  Layers,
  Eye,
  Heart,
  Trophy,
  Flame,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Clock,
} from 'lucide-react'

const FORMAT_COLORS = {
  Reel: '#E1306C',
  Carousel: '#A855F7',
  Image: '#F77737',
}

function getHeatmapColor(value, minVal, maxVal, count) {
  if (!count || count <= 0) {
    return 'rgba(255, 255, 255, 0.03)'
  }
  const range = Math.max(maxVal - minVal, 1)
  const norm = Math.max(0, Math.min(1, (value - minVal) / range))
  if (norm < 0.25) return 'rgba(56, 189, 248, 0.28)'
  if (norm < 0.5) return 'rgba(168, 85, 247, 0.48)'
  if (norm < 0.75) return 'rgba(225, 48, 108, 0.72)'
  return 'rgba(251, 146, 60, 0.92)'
}

function cleanDriverLabel(label) {
  return String(label || '')
    .replace(/^Bucket:\s*/i, 'Tier: ')
    .replace(/^Post Datetime\s*/i, 'Time Slot ')
    .replace(/^Post Date\s*/i, 'Date ')
    .replace(/Account Id/i, 'Account Profile')
}

function CustomBarTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="studio-card-elevated px-3.5 py-2.5 text-xs">
      <div className="font-bold text-white mb-1">{row.label}</div>
      <div className="text-zinc-300">
        Avg Reach: <span className="font-semibold text-white">{row.avg_reach.toLocaleString()}</span>
      </div>
      <div className="text-zinc-400">
        Avg Likes: <span className="text-zinc-200">{row.avg_likes.toLocaleString()}</span> · Saves:{' '}
        <span className="text-zinc-200">{row.avg_saves.toLocaleString()}</span>
      </div>
      <div className="text-zinc-500 mt-0.5">{row.post_count} posts analyzed</div>
    </div>
  )
}

export default function AnalyticsView({ analytics }) {
  const [driverMode, setDriverMode] = useState('content')
  const [hoveredCell, setHoveredCell] = useState(null)
  const [showPosts, setShowPosts] = useState(false)

  const {
    kpis,
    format_breakdown: formatBreakdown,
    heatmap,
    audience_active_hours: activeHours = [],
    feature_importances_actionable: impActionable = [],
    gain_importances_actionable: gainActionable = [],
    recent_posts: recentPosts = [],
  } = analytics

  const cellMap = useMemo(() => {
    const map = new Map()
    ;(heatmap?.cells || []).forEach((c) => {
      map.set(`${c.day}-${c.hour}`, c)
    })
    return map
  }, [heatmap])

  // Prefer non-zero content impact weights so creators always see meaningful drivers.
  const actionableSum = impActionable.reduce((acc, item) => acc + (item.importance || 0), 0)
  const contentDrivers = actionableSum > 0 ? impActionable : gainActionable
  const activeDrivers = driverMode === 'content' ? contentDrivers : gainActionable
  const maxDriver = useMemo(
    () => Math.max(...activeDrivers.map((f) => f.importance), 0.000001),
    [activeDrivers]
  )

  const kpiCards = [
    {
      label: 'Posts Analyzed',
      value: kpis.posts_analyzed.toLocaleString(),
      sub: 'Synced from your account',
      icon: Layers,
      iconClass: 'text-sky-400',
      glow: 'from-sky-500/15 to-transparent',
    },
    {
      label: 'Avg Reach / Post',
      value: kpis.avg_reach.toLocaleString(),
      sub: 'Across all formats',
      icon: Eye,
      iconClass: 'text-pink-400',
      glow: 'from-pink-500/15 to-transparent',
    },
    {
      label: 'Avg Engagement Rate',
      value: `${kpis.avg_engagement_rate.toFixed(2)}%`,
      sub: 'Likes, comments, saves & shares',
      icon: Heart,
      iconClass: 'text-violet-400',
      glow: 'from-violet-500/15 to-transparent',
    },
    {
      label: 'Top Performing Format',
      value: kpis.top_format,
      sub: 'Highest average reach',
      icon: Trophy,
      iconClass: 'text-amber-400',
      glow: 'from-amber-500/15 to-transparent',
    },
  ]

  return (
    <div className="space-y-5 animate-fade-up">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.label}
              className="studio-card p-5 relative overflow-hidden hover:-translate-y-0.5"
            >
              <div className={`pointer-events-none absolute -top-12 -right-12 w-32 h-32 rounded-full bg-gradient-to-br ${card.glow} blur-2xl`} />
              <div className="flex items-start justify-between mb-3 relative">
                <span className="text-xs font-medium text-zinc-400">{card.label}</span>
                <div className="p-2 rounded-xl bg-white/[0.05] border border-white/[0.08]">
                  <Icon className={`w-4 h-4 ${card.iconClass}`} />
                </div>
              </div>
              <div className="font-display text-2xl sm:text-[26px] font-extrabold tracking-tight text-white relative">
                {card.value}
              </div>
              <div className="text-[11px] text-zinc-500 mt-1 relative">{card.sub}</div>
            </div>
          )
        })}
      </div>

      {/* Format Breakdown & Audience Activity Heatmap */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Format Breakdown Bar Chart */}
        <div className="xl:col-span-5 studio-card p-6 flex flex-col">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display text-base font-bold text-white">Reach by Format</h2>
              <p className="text-xs text-zinc-400 mt-0.5">Average reach across Reels, Carousels &amp; Images</p>
            </div>
          </div>

          {formatBreakdown.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-zinc-500 min-h-[260px]">
              Publish a few posts to unlock format comparisons.
            </div>
          ) : (
            <div className="h-[290px] w-full flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={formatBreakdown} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#A1A1AA', fontSize: 12, fontWeight: 500 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#71717A', fontSize: 11 }}
                    tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v)}
                  />
                  <Tooltip content={<CustomBarTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                  <Bar dataKey="avg_reach" radius={[12, 12, 0, 0]} maxBarSize={76}>
                    {formatBreakdown.map((entry) => (
                      <Cell
                        key={entry.media_type}
                        fill={FORMAT_COLORS[entry.label] || '#E1306C'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Audience Activity & Best Time to Post Heatmap */}
        <div className="xl:col-span-7 studio-card p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-400" />
                Audience Activity &amp; Best Time to Post
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Average reach by day and posting hour
              </p>
            </div>

            <div className="flex items-center gap-1.5 text-[10px] text-zinc-400">
              <span>Low</span>
              <span className="w-3.5 h-3.5 rounded-sm bg-sky-400/30" />
              <span className="w-3.5 h-3.5 rounded-sm bg-violet-500/50" />
              <span className="w-3.5 h-3.5 rounded-sm bg-pink-600/75" />
              <span className="w-3.5 h-3.5 rounded-sm bg-amber-400/90" />
              <span>Peak</span>
            </div>
          </div>

          {heatmap.hours.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-zinc-500 min-h-[240px]">
              Post timing trends will appear here once more posts are synced.
            </div>
          ) : (
            <div className="overflow-x-auto pb-2">
              <div className="min-w-[520px]">
                <div
                  className="grid gap-1.5 mb-1.5"
                  style={{ gridTemplateColumns: `52px repeat(${heatmap.hours.length}, minmax(0, 1fr))` }}
                >
                  <div />
                  {heatmap.hours.map((hr) => (
                    <div key={hr} className="text-center text-[10px] text-zinc-500">
                      {String(hr).padStart(2, '0')}h
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  {heatmap.days.map((day) => (
                    <div
                      key={day}
                      className="grid gap-1.5 items-center"
                      style={{ gridTemplateColumns: `52px repeat(${heatmap.hours.length}, minmax(0, 1fr))` }}
                    >
                      <div className="text-[11px] font-medium text-zinc-400">{day.slice(0, 3)}</div>
                      {heatmap.hours.map((hr) => {
                        const cell = cellMap.get(`${day}-${hr}`) || {
                          day,
                          hour: hr,
                          avg_reach: 0,
                          post_count: 0,
                        }
                        const bg = getHeatmapColor(
                          cell.avg_reach,
                          heatmap.min_reach,
                          heatmap.max_reach,
                          cell.post_count
                        )
                        const isHovered =
                          hoveredCell?.day === day && hoveredCell?.hour === hr
                        return (
                          <button
                            key={`${day}-${hr}`}
                            type="button"
                            onMouseEnter={() => setHoveredCell(cell)}
                            onMouseLeave={() => setHoveredCell(null)}
                            style={{ backgroundColor: bg }}
                            className={`h-8 rounded-md transition-all cursor-default border ${
                              isHovered
                                ? 'border-white scale-110 z-10 shadow-lg'
                                : 'border-white/[0.04]'
                            }`}
                            aria-label={`${day} ${hr}:00 avg reach ${cell.avg_reach}`}
                          />
                        )
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs min-h-[28px]">
            {hoveredCell ? (
              <div className="flex items-center gap-3">
                <span className="font-semibold text-white">
                  {hoveredCell.day} · {String(hoveredCell.hour).padStart(2, '0')}:00
                </span>
                {hoveredCell.post_count > 0 ? (
                  <>
                    <span className="text-amber-300 font-semibold">
                      {hoveredCell.avg_reach.toLocaleString()} avg reach
                    </span>
                    <span className="text-zinc-500">
                      ({hoveredCell.post_count}{' '}
                      {hoveredCell.post_count === 1 ? 'post' : 'posts'})
                    </span>
                  </>
                ) : (
                  <span className="text-zinc-500">No posts in this time slot yet</span>
                )}
              </div>
            ) : (
              <span className="text-zinc-500">
                Hover over any slot to see average reach for that time window.
              </span>
            )}
          </div>
        </div>
      </div>

      {/* What Drives Your Reach */}
      <div className="studio-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-pink-400" />
              What Drives Your Reach
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Top content and timing signals linked to higher performance
            </p>
          </div>

          <div className="flex items-center p-1 rounded-xl bg-white/[0.04] border border-white/[0.08] text-xs">
            <button
              onClick={() => setDriverMode('content')}
              className={`px-3 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                driverMode === 'content'
                  ? 'bg-white/12 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Content Impact
            </button>
            <button
              onClick={() => setDriverMode('overall')}
              className={`px-3 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                driverMode === 'overall'
                  ? 'bg-white/12 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Overall Rank
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
          {activeDrivers.map((item, idx) => {
            const pct =
              item.importance > 0 ? Math.max(6, (item.importance / maxDriver) * 100) : 0
            return (
              <div key={item.feature} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-200 font-medium truncate pr-2">
                    <span className="text-zinc-500 mr-2">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    {cleanDriverLabel(item.display_name)}
                  </span>
                  <span className="text-[11px] font-semibold text-pink-300 shrink-0">
                    {Math.round(pct)} score
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full ig-gradient-bg transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>

        {activeHours.length > 0 && (
          <div className="mt-6 pt-5 border-t border-white/[0.06]">
            <div className="text-xs font-semibold text-white mb-3 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-sky-400" />
              When Your Followers Are Online
            </div>
            <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
              {activeHours.map((slot) => (
                <div
                  key={slot.hour}
                  className="rounded-xl bg-white/[0.04] border border-white/[0.07] p-2 text-center"
                >
                  <div className="text-[10px] text-zinc-500">
                    {String(slot.hour).padStart(2, '0')}h
                  </div>
                  <div className="text-[11px] font-semibold text-sky-300">
                    {slot.followers_online.toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Expandable Recent Posts Table */}
      <div className="studio-card overflow-hidden">
        <button
          onClick={() => setShowPosts((v) => !v)}
          className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
        >
          <div>
            <h3 className="text-sm font-bold text-white">Recent Posts</h3>
            <p className="text-xs text-zinc-500">
              Your latest {recentPosts.length} synced posts and metrics
            </p>
          </div>
          {showPosts ? (
            <ChevronUp className="w-4 h-4 text-zinc-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-zinc-400" />
          )}
        </button>

        {showPosts && (
          <div className="overflow-x-auto border-t border-white/[0.07]">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/[0.03] text-zinc-400 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Format</th>
                  <th className="py-3 px-4 text-right">Reach</th>
                  <th className="py-3 px-4 text-right">Likes</th>
                  <th className="py-3 px-4 text-right">Saves</th>
                  <th className="py-3 px-4">Caption</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {recentPosts.map((p) => (
                  <tr key={p.post_id} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-4 text-zinc-500 whitespace-nowrap">
                      {p.timestamp}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                        style={{
                          backgroundColor: `${FORMAT_COLORS[p.media_type] || '#E1306C'}22`,
                          color: FORMAT_COLORS[p.media_type] || '#E1306C',
                        }}
                      >
                        {p.media_type}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-semibold text-white">
                      {p.reach.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right text-zinc-300">
                      {p.likes.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right text-zinc-300">
                      {p.saves.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-zinc-400 max-w-md truncate">{p.caption}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
