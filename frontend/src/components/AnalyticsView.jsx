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
  Reel: 'bg-[#FF5E3A]/20 text-[#FF9B82] border-[#FF5E3A]/40',
  Carousel: 'bg-[#00F5D4]/15 text-[#00F5D4] border-[#00F5D4]/35',
  Image: 'bg-[#FFD166]/20 text-[#FFD166] border-[#FFD166]/40',
}

function getHeatBg(value, minVal, maxVal, count) {
  if (!count || count <= 0) return 'rgba(255, 255, 255, 0.035)'
  const range = Math.max(maxVal - minVal, 1)
  const norm = Math.max(0, Math.min(1, (value - minVal) / range))
  if (norm < 0.25) return 'rgba(0, 245, 212, 0.24)'
  if (norm < 0.5) return 'rgba(0, 245, 212, 0.58)'
  if (norm < 0.78) return 'rgba(255, 209, 102, 0.82)'
  return 'linear-gradient(135deg, #FF5E3A, #FFD166)'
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
      accent: 'text-[#00F5D4]',
    },
    {
      label: 'Avg Reach',
      value: Number(kpis?.avg_reach || 0).toLocaleString(),
      icon: Eye,
      accent: 'text-[#FF5E3A]',
    },
    {
      label: 'Engagement Rate',
      value: `${Number(kpis?.avg_engagement_rate || 0).toFixed(2)}%`,
      icon: Heart,
      accent: 'text-[#FFD166]',
    },
    {
      label: 'Account Multiplier',
      value: `${Number(profile?.account_multiplier || 1).toFixed(2)}×`,
      icon: Zap,
      accent: 'text-[#00F5D4]',
    },
  ]

  return (
    <div className="space-y-5 animate-rise">
      {/* Top Row: 4 Liquid Glass + Neumorphic KPI Pods */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon
          return (
            <LiquidGlassCard key={card.label} className="p-5">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="font-tabular text-[10px] font-bold uppercase tracking-[0.14em] text-[#F8FAFC]/55 mb-2">
                    {card.label}
                  </div>
                  <div className="font-tabular text-3xl font-bold text-[#F8FAFC] truncate">
                    {card.value}
                  </div>
                </div>
                <div className="neu-pod w-12 h-12 flex items-center justify-center shrink-0">
                  <Icon className={`w-5 h-5 ${card.accent}`} />
                </div>
              </div>
            </LiquidGlassCard>
          )
        })}
      </div>

      {/* Asymmetric 7/5 Bento Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left (7 cols): Glassmorphic Audience Activity Heatmap */}
        <div className="xl:col-span-7 glass-wing p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <h2 className="font-display text-lg font-bold text-[#F8FAFC] flex items-center gap-2.5">
              <span className="neu-pod w-9 h-9 flex items-center justify-center">
                <Flame className="w-4 h-4 text-[#FF5E3A]" />
              </span>
              Audience Activity Heatmap
            </h2>

            <div className="flex items-center gap-1.5 text-[10px] font-tabular text-[#F8FAFC]/60">
              <span>Low</span>
              <span className="w-3.5 h-3.5 rounded-md bg-[#00F5D4]/25" />
              <span className="w-3.5 h-3.5 rounded-md bg-[#00F5D4]/65" />
              <span className="w-3.5 h-3.5 rounded-md bg-[#FFD166]/85" />
              <span className="w-3.5 h-3.5 rounded-md solar-gradient-bg" />
              <span>Peak</span>
            </div>
          </div>

          {heatmap.hours.length === 0 ? (
            <div className="flex-1 min-h-[240px] neu-console flex flex-col items-center justify-center text-center p-6">
              <Flame className="w-7 h-7 text-[#FF5E3A]/80 mb-2.5" />
              <div className="font-display text-sm font-bold text-[#F8FAFC]">No Heatmap Slots Yet</div>
              <div className="text-xs text-[#F8FAFC]/55 mt-1">
                Peak hours ignite once posts are synced.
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
                    <div key={hr} className="text-center text-[10px] font-tabular text-[#F8FAFC]/45">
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
                      <div className="text-[11px] font-semibold text-[#F8FAFC]/65">
                        {day.slice(0, 3)}
                      </div>
                      {heatmap.hours.map((hr) => {
                        const cell = cellMap.get(`${day}-${hr}`) || {
                          day,
                          hour: hr,
                          avg_reach: 0,
                          post_count: 0,
                        }
                        const bg = getHeatBg(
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
                                ? 'border-[#F8FAFC] scale-110 z-10 shadow-lg shadow-[#00F5D4]/35'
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

          <div className="mt-4 pt-3 border-t border-white/[0.08] min-h-[28px] flex items-center justify-between text-xs">
            {hoveredCell ? (
              <div className="flex items-center gap-3">
                <span className="font-tabular font-semibold text-[#F8FAFC]">
                  {hoveredCell.day} · {String(hoveredCell.hour).padStart(2, '0')}:00
                </span>
                {hoveredCell.post_count > 0 ? (
                  <span className="clay-lift px-2.5 py-0.5 font-tabular text-[11px] font-bold">
                    {hoveredCell.avg_reach.toLocaleString()} avg reach
                  </span>
                ) : (
                  <span className="text-[#F8FAFC]/45">Empty slot</span>
                )}
              </div>
            ) : (
              <span className="text-[#F8FAFC]/50">Hover any slot for peak reach</span>
            )}
            {activeHours.length > 0 && (
              <span className="flex items-center gap-1.5 font-tabular text-[10px] uppercase tracking-wider text-[#00F5D4] font-bold">
                <span className="led-live" />
                Live Feed
              </span>
            )}
          </div>
        </div>

        {/* Right (5 cols): What Drives Your Reach */}
        <div className="xl:col-span-5 glass-wing p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <h2 className="font-display text-lg font-bold text-[#F8FAFC] flex items-center gap-2.5">
              <span className="neu-pod w-9 h-9 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-[#00F5D4]" />
              </span>
              What Drives Your Reach
            </h2>

            <div className="flex items-center p-1 rounded-full neu-track text-[11px]">
              <button
                onClick={() => setDriverMode('content')}
                className={`px-3 py-1 rounded-full font-semibold transition-all cursor-pointer ${
                  driverMode === 'content' ? 'neu-active' : 'text-[#F8FAFC]/55'
                }`}
              >
                Content Impact
              </button>
              <button
                onClick={() => setDriverMode('overall')}
                className={`px-3 py-1 rounded-full font-semibold transition-all cursor-pointer ${
                  driverMode === 'overall' ? 'neu-active' : 'text-[#F8FAFC]/55'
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
                      <span className="font-tabular text-[#00F5D4]/80 mr-2">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      {cleanDriverLabel(item.display_name)}
                    </span>
                    <span className="font-tabular text-[11px] font-bold text-[#FFD166] shrink-0">
                      {Math.round(pct)}
                    </span>
                  </div>
                  <div className="neu-console !rounded-full h-2.5 overflow-hidden">
                    <div
                      className="h-full rounded-full solar-gradient-bg transition-all duration-700"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row: Frosted Glass Recent Posts Gallery */}
      <div className="glass-wing p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-bold text-[#F8FAFC]">Recent Posts</h2>
          <span className="glass-keycap !rounded-full px-3 py-1 text-[11px] font-tabular font-semibold">
            {recentPosts.length} posts
          </span>
        </div>

        {recentPosts.length === 0 ? (
          <div className="neu-console py-12 px-6 flex flex-col items-center text-center">
            <div className="titanium-bezel w-14 h-14 rounded-2xl flex items-center justify-center mb-4">
              <Camera className="w-6 h-6 text-[#00F5D4]" />
            </div>
            <h3 className="font-display text-base font-bold text-[#F8FAFC] mb-1">
              Ready For Takeoff
            </h3>
            <p className="text-xs text-[#F8FAFC]/55">
              Publish a Reel or Carousel, then hit Refresh to stream live telemetry.
            </p>
          </div>
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
            {recentPosts.map((p) => (
              <div
                key={p.post_id}
                className="min-w-[260px] max-w-[260px] snap-start rounded-2xl bg-[#090A12]/75 border border-white/[0.09] hover:border-[#00F5D4]/35 p-4 flex flex-col justify-between transition-all shrink-0"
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
                    <span className="font-tabular text-[10px] text-[#F8FAFC]/45">
                      {p.timestamp.split(' ')[0]}
                    </span>
                  </div>
                  <p className="text-xs text-[#F8FAFC]/85 line-clamp-2 leading-relaxed min-h-[34px] mb-4">
                    {p.caption || 'No caption'}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/[0.07]">
                  <div>
                    <div className="text-[9px] text-[#F8FAFC]/50 flex items-center gap-1">
                      <Eye className="w-2.5 h-2.5" /> Reach
                    </div>
                    <div className="font-tabular text-xs font-bold text-[#F8FAFC] mt-0.5">
                      {p.reach.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-[#F8FAFC]/50 flex items-center gap-1">
                      <Heart className="w-2.5 h-2.5" /> Likes
                    </div>
                    <div className="font-tabular text-xs font-bold text-[#F8FAFC] mt-0.5">
                      {p.likes.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-[#F8FAFC]/50 flex items-center gap-1">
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
