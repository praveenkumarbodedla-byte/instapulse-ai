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
import LiquidGlassCard from './LiquidGlassCard'

const FORMAT_BADGES = {
  Reel: 'bg-[#EC4899]/20 text-pink-200 border-[#EC4899]/40',
  Carousel: 'bg-[#7C3AED]/25 text-purple-200 border-[#7C3AED]/45',
  Image: 'bg-[#F59E0B]/20 text-amber-200 border-[#F59E0B]/40',
}

function getHeatmapBg(value, minVal, maxVal, count) {
  if (!count || count <= 0) return 'rgba(255, 255, 255, 0.035)'
  const range = Math.max(maxVal - minVal, 1)
  const norm = Math.max(0, Math.min(1, (value - minVal) / range))
  if (norm < 0.25) return 'rgba(124, 58, 237, 0.34)'
  if (norm < 0.5) return 'rgba(124, 58, 237, 0.62)'
  if (norm < 0.78) return 'rgba(236, 72, 153, 0.82)'
  return 'linear-gradient(135deg, #F59E0B, #EC4899)'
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
      color: 'text-[#A78BFA]',
    },
    {
      label: 'Avg Reach',
      value: Number(kpis?.avg_reach || 0).toLocaleString(),
      icon: Eye,
      color: 'text-[#EC4899]',
    },
    {
      label: 'Engagement Rate',
      value: `${Number(kpis?.avg_engagement_rate || 0).toFixed(2)}%`,
      icon: Heart,
      color: 'text-[#F59E0B]',
    },
    {
      label: 'Account Multiplier',
      value: `${Number(profile?.account_multiplier || 1).toFixed(2)}×`,
      icon: Zap,
      color: 'text-[#10B981]',
    },
  ]

  return (
    <div className="space-y-5 animate-rise">
      {/* Top Row: 4 Liquid Glass KPI Cards with Neumorphic Icon Wells */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon
          return (
            <LiquidGlassCard key={card.label} className="p-5">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#94A3B8] mb-1.5">{card.label}</div>
                  <div className="font-tabular text-3xl font-bold text-[#F8FAFC] truncate">
                    {card.value}
                  </div>
                </div>
                <div className="neu-icon-well w-12 h-12 flex items-center justify-center shrink-0">
                  <Icon className={`w-5 h-5 ${card.color}`} />
                </div>
              </div>
            </LiquidGlassCard>
          )
        })}
      </div>

      {/* Middle Row: 7/5 Bento Split (Layer 2 Glassmorphism Data Cards) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left (7 cols): Glassmorphic Audience Heatmap */}
        <div className="xl:col-span-7 glass-layer p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <h2 className="font-display text-lg font-bold text-[#F8FAFC] flex items-center gap-2.5">
              <span className="neu-icon-well w-9 h-9 flex items-center justify-center">
                <Flame className="w-4 h-4 text-[#F59E0B]" />
              </span>
              Audience Activity Heatmap
            </h2>

            <div className="flex items-center gap-1.5 text-[10px] font-medium text-[#94A3B8]">
              <span>Low</span>
              <span className="w-3.5 h-3.5 rounded-md bg-[#7C3AED]/35" />
              <span className="w-3.5 h-3.5 rounded-md bg-[#7C3AED]/65" />
              <span className="w-3.5 h-3.5 rounded-md bg-[#EC4899]/85" />
              <span className="w-3.5 h-3.5 rounded-md prism-gradient-bg" />
              <span>Peak</span>
            </div>
          </div>

          {heatmap.hours.length === 0 ? (
            <div className="flex-1 min-h-[240px] neu-well flex flex-col items-center justify-center text-center p-6">
              <Flame className="w-7 h-7 text-[#EC4899]/70 mb-2.5" />
              <div className="text-sm font-semibold text-[#F8FAFC]">No heatmap slots yet</div>
              <div className="text-xs text-[#94A3B8] mt-1">
                Peak hours light up once posts are synced.
              </div>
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
                    <div key={hr} className="text-center text-[10px] font-tabular text-[#94A3B8]">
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
                      <div className="text-[11px] font-semibold text-[#94A3B8]">
                        {day.slice(0, 3)}
                      </div>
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
                                ? 'border-[#F8FAFC] scale-110 z-10 shadow-lg shadow-[#EC4899]/40'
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

          {/* Readout Strip */}
          <div className="mt-4 pt-3 border-t border-white/[0.08] min-h-[28px] flex items-center justify-between text-xs">
            {hoveredCell ? (
              <div className="flex items-center gap-3">
                <span className="font-semibold text-[#F8FAFC]">
                  {hoveredCell.day} · {String(hoveredCell.hour).padStart(2, '0')}:00
                </span>
                {hoveredCell.post_count > 0 ? (
                  <span className="clay-lift-badge px-2.5 py-0.5 font-tabular text-[11px] font-bold">
                    {hoveredCell.avg_reach.toLocaleString()} avg reach
                  </span>
                ) : (
                  <span className="text-[#94A3B8]">Empty slot</span>
                )}
              </div>
            ) : (
              <span className="text-[#94A3B8]">Hover any slot for peak reach</span>
            )}
            {activeHours.length > 0 && (
              <span className="flex items-center gap-1.5 text-[11px] text-[#10B981] font-semibold">
                <span className="led-emerald" />
                Live Audience
              </span>
            )}
          </div>
        </div>

        {/* Right (5 cols): What Drives Your Reach */}
        <div className="xl:col-span-5 glass-layer p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <h2 className="font-display text-lg font-bold text-[#F8FAFC] flex items-center gap-2.5">
              <span className="neu-icon-well w-9 h-9 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-[#EC4899]" />
              </span>
              What Drives Your Reach
            </h2>

            {/* Layer 4: Neumorphic Toggle Pills */}
            <div className="flex items-center p-1 rounded-full neu-track text-[11px]">
              <button
                onClick={() => setDriverMode('content')}
                className={`px-3 py-1 rounded-full font-semibold transition-all cursor-pointer ${
                  driverMode === 'content' ? 'neu-toggle-active' : 'text-[#94A3B8]'
                }`}
              >
                Content Impact
              </button>
              <button
                onClick={() => setDriverMode('overall')}
                className={`px-3 py-1 rounded-full font-semibold transition-all cursor-pointer ${
                  driverMode === 'overall' ? 'neu-toggle-active' : 'text-[#94A3B8]'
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
                    <span className="text-[#F8FAFC] font-medium truncate pr-2">
                      <span className="font-tabular text-[#94A3B8] mr-2">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      {cleanDriverLabel(item.display_name)}
                    </span>
                    <span className="font-tabular text-[11px] font-semibold text-[#F59E0B] shrink-0">
                      {Math.round(pct)}
                    </span>
                  </div>
                  <div className="neu-well !rounded-full h-2.5 overflow-hidden">
                    <div
                      className="h-full rounded-full prism-gradient-bg transition-all duration-700"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row: Glassmorphic Recent Synced Posts Strip */}
      <div className="glass-layer p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-bold text-[#F8FAFC]">Recent Synced Posts</h2>
          <span className="keycap !rounded-full px-3 py-1 text-[11px] font-tabular font-semibold">
            {recentPosts.length} posts
          </span>
        </div>

        {recentPosts.length === 0 ? (
          <div className="neu-well py-12 px-6 flex flex-col items-center text-center">
            <div className="metal-bezel w-14 h-14 rounded-2xl flex items-center justify-center mb-4">
              <Camera className="w-6 h-6 text-[#EC4899]" />
            </div>
            <h3 className="font-display text-base font-bold text-[#F8FAFC] mb-1">
              Your Next Viral Post Starts Here
            </h3>
            <p className="text-xs text-[#94A3B8]">
              Publish a Reel or Carousel, then tap Refresh to sync metrics.
            </p>
          </div>
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
            {recentPosts.map((p) => (
              <div
                key={p.post_id}
                className="min-w-[260px] max-w-[260px] snap-start rounded-2xl bg-[#0C0C18]/75 border border-white/[0.08] hover:border-white/[0.18] p-4 flex flex-col justify-between transition-all shrink-0"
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
                    <span className="font-tabular text-[10px] text-[#94A3B8]">
                      {p.timestamp.split(' ')[0]}
                    </span>
                  </div>
                  <p className="text-xs text-[#F8FAFC]/85 line-clamp-2 leading-relaxed min-h-[34px] mb-4">
                    {p.caption || 'No caption'}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/[0.07]">
                  <div>
                    <div className="text-[9px] text-[#94A3B8] flex items-center gap-1">
                      <Eye className="w-2.5 h-2.5" /> Reach
                    </div>
                    <div className="font-tabular text-xs font-bold text-[#F8FAFC] mt-0.5">
                      {p.reach.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-[#94A3B8] flex items-center gap-1">
                      <Heart className="w-2.5 h-2.5" /> Likes
                    </div>
                    <div className="font-tabular text-xs font-bold text-[#F8FAFC] mt-0.5">
                      {p.likes.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-[#94A3B8] flex items-center gap-1">
                      <Bookmark className="w-2.5 h-2.5" /> Saves
                    </div>
                    <div className="font-tabular text-xs font-bold text-[#F8FAFC] mt-0.5">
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
