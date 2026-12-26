import { useMemo, useState } from 'react'
import {
  Users,
  Eye,
  Heart,
  Zap,
  Flame,
  Sparkles,
  Bookmark,
  Camera,
} from 'lucide-react'

const FORMAT_BADGES = {
  Reel: 'bg-[#DD2A7B]/20 text-pink-200 border-[#DD2A7B]/40',
  Carousel: 'bg-[#8134AF]/25 text-purple-200 border-[#8134AF]/45',
  Image: 'bg-[#F58529]/20 text-amber-200 border-[#F58529]/40',
}

function getHeatmapBg(value, minVal, maxVal, count) {
  if (!count || count <= 0) return 'rgba(255, 255, 255, 0.035)'
  const range = Math.max(maxVal - minVal, 1)
  const norm = Math.max(0, Math.min(1, (value - minVal) / range))
  if (norm < 0.25) return 'rgba(81, 91, 212, 0.36)'
  if (norm < 0.5) return 'rgba(129, 52, 175, 0.58)'
  if (norm < 0.78) return 'rgba(221, 42, 123, 0.82)'
  return 'linear-gradient(135deg, #F58529, #DD2A7B)'
}

function cleanDriverLabel(label) {
  return String(label || '')
    .replace(/^Bucket:\s*/i, 'Tier: ')
    .replace(/^Post Datetime\s*/i, 'Time Slot ')
    .replace(/^Post Date\s*/i, 'Date ')
    .replace(/Account Id/i, 'Account Profile')
}

export default function AnalyticsView({ profile, analytics }) {
  const [driverMode, setDriverMode] = useState('content')
  const [hoveredCell, setHoveredCell] = useState(null)

  const {
    kpis,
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

  const actionableSum = impActionable.reduce((acc, item) => acc + (item.importance || 0), 0)
  const contentDrivers = actionableSum > 0 ? impActionable : gainActionable
  const activeDrivers = (driverMode === 'content' ? contentDrivers : gainActionable).slice(0, 7)
  const maxDriver = useMemo(
    () => Math.max(...activeDrivers.map((f) => f.importance), 0.000001),
    [activeDrivers]
  )

  const kpiCards = [
    {
      label: 'Followers',
      value: Number(profile?.follower_count || 0).toLocaleString(),
      icon: Users,
      orb: 'bg-gradient-to-br from-[#515BD4] to-[#8134AF]',
    },
    {
      label: 'Avg Reach',
      value: Number(kpis?.avg_reach || 0).toLocaleString(),
      icon: Eye,
      orb: 'bg-gradient-to-br from-[#DD2A7B] to-[#F58529]',
    },
    {
      label: 'Engagement Rate',
      value: `${Number(kpis?.avg_engagement_rate || 0).toFixed(2)}%`,
      icon: Heart,
      orb: 'bg-gradient-to-br from-[#8134AF] to-[#DD2A7B]',
    },
    {
      label: 'Account Multiplier',
      value: `${Number(profile?.account_multiplier || 1).toFixed(2)}×`,
      icon: Zap,
      orb: 'bg-gradient-to-br from-[#F58529] to-[#DD2A7B]',
    },
  ]

  return (
    <div className="space-y-5 animate-rise">
      {/* Top Row: 4 Tactile Glass + Clay KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.label}
              className="glass-card p-5 flex items-center justify-between gap-4 hover:-translate-y-1"
            >
              <div className="min-w-0">
                <div className="text-xs font-medium text-zinc-400 mb-1.5">{card.label}</div>
                <div className="font-tabular text-3xl font-bold text-white tracking-tight truncate">
                  {card.value}
                </div>
              </div>
              <div className={`w-12 h-12 clay-orb ${card.orb} flex items-center justify-center shrink-0`}>
                <Icon className="w-5 h-5 text-white" />
              </div>
            </div>
          )
        })}
      </div>

      {/* Middle Row: Asymmetric 7/5 Bento Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left (7 cols): Audience Activity Heatmap */}
        <div className="xl:col-span-7 glass-card p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2.5">
              <span className="w-9 h-9 clay-orb bg-gradient-to-br from-[#F58529] to-[#DD2A7B] flex items-center justify-center">
                <Flame className="w-4 h-4 text-white" />
              </span>
              Audience Activity Heatmap
            </h2>

            <div className="flex items-center gap-1.5 text-[10px] font-medium text-zinc-400">
              <span>Low</span>
              <span className="w-3.5 h-3.5 rounded-md bg-[#515BD4]/45" />
              <span className="w-3.5 h-3.5 rounded-md bg-[#8134AF]/65" />
              <span className="w-3.5 h-3.5 rounded-md bg-[#DD2A7B]/85" />
              <span className="w-3.5 h-3.5 rounded-md ig-gradient-bg" />
              <span>Peak</span>
            </div>
          </div>

          {heatmap.hours.length === 0 ? (
            <div className="flex-1 min-h-[240px] flex flex-col items-center justify-center text-center rounded-2xl bg-white/[0.02] border border-dashed border-white/[0.12] p-6">
              <Flame className="w-7 h-7 text-pink-400/70 mb-2.5" />
              <div className="text-sm font-semibold text-white">No heatmap slots yet</div>
              <div className="text-xs text-zinc-400 mt-1">Post timing glows appear once posts are synced.</div>
            </div>
          ) : (
            <div className="overflow-x-auto pb-2">
              <div className="min-w-[490px]">
                <div
                  className="grid gap-1.5 mb-2"
                  style={{ gridTemplateColumns: `46px repeat(${heatmap.hours.length}, minmax(0, 1fr))` }}
                >
                  <div />
                  {heatmap.hours.map((hr) => (
                    <div key={hr} className="text-center text-[10px] font-tabular text-zinc-500">
                      {String(hr).padStart(2, '0')}h
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  {heatmap.days.map((day) => (
                    <div
                      key={day}
                      className="grid gap-1.5 items-center"
                      style={{ gridTemplateColumns: `46px repeat(${heatmap.hours.length}, minmax(0, 1fr))` }}
                    >
                      <div className="text-[11px] font-semibold text-zinc-400">{day.slice(0, 3)}</div>
                      {heatmap.hours.map((hr) => {
                        const cell = cellMap.get(`${day}-${hr}`) || {
                          day,
                          hour: hr,
                          avg_reach: 0,
                          post_count: 0,
                        }
                        const bg = getHeatmapBg(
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
                            style={{ background: bg }}
                            className={`h-8 rounded-lg border transition-all cursor-default ${
                              isHovered
                                ? 'border-white scale-110 z-10 shadow-lg shadow-[#DD2A7B]/40'
                                : 'border-white/[0.06]'
                            }`}
                            aria-label={`${day} ${hr}:00`}
                          />
                        )
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Hover Readout Bar */}
          <div className="mt-4 pt-3 border-t border-white/[0.08] min-h-[28px] flex items-center justify-between text-xs">
            {hoveredCell ? (
              <div className="flex items-center gap-3">
                <span className="font-semibold text-white">
                  {hoveredCell.day} · {String(hoveredCell.hour).padStart(2, '0')}:00
                </span>
                {hoveredCell.post_count > 0 ? (
                  <span className="clay-pill-green rounded-full px-2.5 py-0.5 font-tabular text-[11px] font-bold">
                    {hoveredCell.avg_reach.toLocaleString()} avg reach
                  </span>
                ) : (
                  <span className="text-zinc-500">Empty slot</span>
                )}
              </div>
            ) : (
              <span className="text-zinc-500">Hover any slot for peak reach</span>
            )}
            {activeHours.length > 0 && (
              <span className="text-[11px] text-[#00E59B] font-semibold">Live audience data</span>
            )}
          </div>
        </div>

        {/* Right (5 cols): What Drives Your Reach */}
        <div className="xl:col-span-5 glass-card p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2.5">
              <span className="w-9 h-9 clay-orb bg-gradient-to-br from-[#8134AF] to-[#515BD4] flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-white" />
              </span>
              What Drives Your Reach
            </h2>

            <div className="flex items-center p-1 rounded-full bg-white/[0.05] border border-white/[0.09] text-[11px]">
              <button
                onClick={() => setDriverMode('content')}
                className={`px-3 py-1 rounded-full font-semibold transition-all cursor-pointer ${
                  driverMode === 'content' ? 'clay-pill-brand text-white' : 'text-zinc-400'
                }`}
              >
                Content Impact
              </button>
              <button
                onClick={() => setDriverMode('overall')}
                className={`px-3 py-1 rounded-full font-semibold transition-all cursor-pointer ${
                  driverMode === 'overall' ? 'clay-pill-brand text-white' : 'text-zinc-400'
                }`}
              >
                Overall Rank
              </button>
            </div>
          </div>

          <div className="space-y-4 flex-1 flex flex-col justify-center">
            {activeDrivers.map((item, idx) => {
              const pct =
                item.importance > 0 ? Math.max(8, (item.importance / maxDriver) * 100) : 0
              return (
                <div key={item.feature} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-100 font-medium truncate pr-2">
                      <span className="font-tabular text-zinc-500 mr-2">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      {cleanDriverLabel(item.display_name)}
                    </span>
                    <span className="font-tabular text-[11px] font-semibold text-pink-300 shrink-0">
                      {Math.round(pct)}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-white/[0.06] overflow-hidden shadow-inner">
                    <div
                      className="h-full rounded-full ig-gradient-bg transition-all duration-700"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row: Horizontal Glass Gallery of Recent Synced Posts */}
      <div className="glass-card p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-bold text-white">Recent Synced Posts</h2>
          <span className="clay-pill rounded-full px-3 py-1 text-[11px] font-tabular font-semibold text-zinc-200">
            {recentPosts.length} posts
          </span>
        </div>

        {recentPosts.length === 0 ? (
          <div className="rounded-2xl bg-white/[0.025] border border-dashed border-white/[0.12] py-12 px-6 flex flex-col items-center text-center">
            <div className="w-14 h-14 clay-orb ig-gradient-bg flex items-center justify-center mb-4">
              <Camera className="w-6 h-6 text-white" />
            </div>
            <h3 className="font-display text-base font-bold text-white mb-1">
              Your Next Viral Post Starts Here
            </h3>
            <p className="text-xs text-zinc-400">
              Publish a Reel or Carousel, then tap Refresh to see live metrics.
            </p>
          </div>
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
            {recentPosts.map((p) => (
              <div
                key={p.post_id}
                className="min-w-[260px] max-w-[260px] snap-start rounded-2xl bg-white/[0.04] border border-white/[0.09] hover:border-white/[0.2] p-4 flex flex-col justify-between transition-all shrink-0"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${
                        FORMAT_BADGES[p.media_type] || FORMAT_BADGES.Image
                      }`}
                    >
                      {p.media_type}
                    </span>
                    <span className="font-tabular text-[10px] text-zinc-500">
                      {p.timestamp.split(' ')[0]}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-300 line-clamp-2 leading-relaxed min-h-[34px] mb-4">
                    {p.caption || 'No caption'}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/[0.07]">
                  <div>
                    <div className="text-[9px] text-zinc-500 flex items-center gap-1">
                      <Eye className="w-2.5 h-2.5" /> Reach
                    </div>
                    <div className="font-tabular text-xs font-bold text-white mt-0.5">
                      {p.reach.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-zinc-500 flex items-center gap-1">
                      <Heart className="w-2.5 h-2.5" /> Likes
                    </div>
                    <div className="font-tabular text-xs font-bold text-white mt-0.5">
                      {p.likes.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-zinc-500 flex items-center gap-1">
                      <Bookmark className="w-2.5 h-2.5" /> Saves
                    </div>
                    <div className="font-tabular text-xs font-bold text-white mt-0.5">
                      {p.saves.toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
