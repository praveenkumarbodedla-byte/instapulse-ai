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

const HEATMAP_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const TIME_SLOTS = [
  { hour: 6, label: '6 AM' },
  { hour: 9, label: '9 AM' },
  { hour: 12, label: '12 PM' },
  { hour: 15, label: '3 PM' },
  { hour: 18, label: '6 PM' },
  { hour: 21, label: '9 PM' },
  { hour: 0, label: '12 AM' },
]

function bucketHourToSlot(hr) {
  const h = ((Number(hr) % 24) + 24) % 24
  if (h >= 23 || h < 3) return 0
  if (h >= 3 && h < 8) return 6
  if (h >= 8 && h < 11) return 9
  if (h >= 11 && h < 14) return 12
  if (h >= 14 && h < 17) return 15
  if (h >= 17 && h < 20) return 18
  return 21
}

function getLimeHeatBg(value, minVal, maxVal, count) {
  if (!count || count <= 0) return 'rgba(255, 255, 255, 0.035)'
  const range = Math.max(maxVal - minVal, 1)
  const norm = Math.max(0, Math.min(1, (value - minVal) / range))
  if (norm < 0.25) return 'rgba(201, 255, 30, 0.16)'
  if (norm < 0.5) return 'rgba(201, 255, 30, 0.36)'
  if (norm < 0.78) return 'rgba(201, 255, 30, 0.65)'
  return '#C9FF1E'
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

  const { slotMap, slotMin, slotMax, hasPopulatedSlots } = useMemo(() => {
    const accum = new Map()
    ;(heatmap?.cells || []).forEach((c) => {
      if (!c.post_count || c.post_count <= 0) return
      const slotHr = bucketHourToSlot(c.hour)
      const key = `${c.day}-${slotHr}`
      const prev = accum.get(key) || { reachSum: 0, count: 0, day: c.day, hour: slotHr }
      prev.reachSum += Number(c.avg_reach || 0) * Number(c.post_count || 1)
      prev.count += Number(c.post_count || 1)
      accum.set(key, prev)
    })

    const map = new Map()
    const vals = []
    accum.forEach((v, k) => {
      const avg = Math.round(v.reachSum / Math.max(v.count, 1))
      vals.push(avg)
      map.set(k, { day: v.day, hour: v.hour, avg_reach: avg, post_count: v.count })
    })

    return {
      slotMap: map,
      slotMin: vals.length ? Math.min(...vals) : 0,
      slotMax: vals.length ? Math.max(...vals) : 0,
      hasPopulatedSlots: vals.length > 0,
    }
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
    },
    {
      label: 'Avg Reach',
      value: Number(kpis?.avg_reach || 0).toLocaleString(),
      icon: Eye,
    },
    {
      label: 'Engagement Rate',
      value: `${Number(kpis?.avg_engagement_rate || 0).toFixed(2)}%`,
      icon: Heart,
    },
    {
      label: 'Account Multiplier',
      value: `${Number(profile?.account_multiplier || 1).toFixed(2)}×`,
      icon: Zap,
    },
  ]

  return (
    <div className="space-y-5 animate-rise">
      {/* Top Row: 4 Editorial Carbon KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon
          return (
            <div key={card.label} className="ip-card p-5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="font-tabular text-[10px] font-bold uppercase tracking-[0.14em] text-[#9CA3AF] mb-2">
                  {card.label}
                </div>
                <div className="font-tabular text-3xl font-bold text-[#F5F5F5] truncate">
                  {card.value}
                </div>
              </div>
              <div className="ip-well !rounded-2xl w-12 h-12 flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5 text-[#C9FF1E]" />
              </div>
            </div>
          )
        })}
      </div>

      {/* Middle Row: 7/5 Bento Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left (7 cols): Full 7x7 Audience Activity Heatmap */}
        <div className="xl:col-span-7 ip-card p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <h2 className="text-lg font-bold text-[#F5F5F5] flex items-center gap-2.5">
              <Flame className="w-5 h-5 text-[#C9FF1E]" />
              Audience Activity Heatmap
            </h2>

            <div className="flex items-center gap-1.5 text-[10px] font-tabular text-[#9CA3AF]">
              <span>Low</span>
              <span className="w-3.5 h-3.5 rounded-[5px] bg-[#C9FF1E]/18" />
              <span className="w-3.5 h-3.5 rounded-[5px] bg-[#C9FF1E]/40" />
              <span className="w-3.5 h-3.5 rounded-[5px] bg-[#C9FF1E]/70" />
              <span className="w-3.5 h-3.5 rounded-[5px] bg-[#C9FF1E]" />
              <span>Peak</span>
            </div>
          </div>

          <div className="overflow-x-auto pb-2">
            <div className="min-w-[490px]">
              <div
                className="grid gap-1.5 mb-2"
                style={{ gridTemplateColumns: `46px repeat(${TIME_SLOTS.length}, minmax(0, 1fr))` }}
              >
                <div />
                {TIME_SLOTS.map((slot) => (
                  <div key={slot.hour} className="text-center text-[10px] font-tabular text-[#9CA3AF]">
                    {slot.label}
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                {HEATMAP_DAYS.map((day) => (
                  <div
                    key={day}
                    className="grid gap-1.5 items-center"
                    style={{ gridTemplateColumns: `46px repeat(${TIME_SLOTS.length}, minmax(0, 1fr))` }}
                  >
                    <div className="text-[11px] font-semibold text-[#9CA3AF]">
                      {day.slice(0, 3)}
                    </div>
                    {TIME_SLOTS.map((slot) => {
                      const cell = slotMap.get(`${day}-${slot.hour}`) || {
                        day,
                        hour: slot.hour,
                        avg_reach: 0,
                        post_count: 0,
                      }
                      const bg = getLimeHeatBg(cell.avg_reach, slotMin, slotMax, cell.post_count)
                      const isHovered =
                        hoveredCell?.day === day && hoveredCell?.hour === slot.hour
                      return (
                        <button
                          key={`${day}-${slot.hour}`}
                          type="button"
                          onMouseEnter={() => setHoveredCell({ ...cell, slotLabel: slot.label })}
                          onMouseLeave={() => setHoveredCell(null)}
                          style={{ background: bg }}
                          className={`h-8 rounded-lg border transition-all cursor-default ${
                            isHovered
                              ? 'border-[#C9FF1E] scale-110 z-10'
                              : 'border-white/[0.06]'
                          }`}
                          aria-label={`${day} ${slot.label}`}
                        />
                      )
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/[0.08] min-h-[28px] flex flex-wrap items-center justify-between gap-2 text-xs">
            {hoveredCell ? (
              <div className="flex items-center gap-3">
                <span className="font-tabular font-semibold text-[#F5F5F5]">
                  {hoveredCell.day} · {hoveredCell.slotLabel}
                </span>
                {hoveredCell.post_count > 0 ? (
                  <span className="ip-lime-badge px-2.5 py-0.5 font-tabular text-[11px] font-bold">
                    {hoveredCell.avg_reach.toLocaleString()} avg reach ({hoveredCell.post_count})
                  </span>
                ) : (
                  <span className="text-[#6B7280]">No posts in this slot yet</span>
                )}
              </div>
            ) : !hasPopulatedSlots || recentPosts.length === 0 ? (
              <span className="text-[#9CA3AF]">
                Publish posts on{' '}
                <strong className="text-[#F5F5F5]">@{profile?.username || 'your account'}</strong>{' '}
                and click Refresh to populate your live heatmap
              </span>
            ) : (
              <span className="text-[#6B7280]">Hover any slot for peak reach</span>
            )}
            {activeHours.length > 0 && (
              <span className="text-[10px] font-tabular font-bold uppercase tracking-wider text-[#C9FF1E]">
                Live Audience
              </span>
            )}
          </div>
        </div>

        {/* Right (5 cols): What Drives Your Reach */}
        <div className="xl:col-span-5 ip-card p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <h2 className="text-lg font-bold text-[#F5F5F5] flex items-center gap-2">
              <Sparkles className="w-4.5 h-4.5 text-[#C9FF1E]" />
              What Drives Your Reach
            </h2>

            <div className="flex items-center p-1 rounded-full bg-[#090A09] border border-white/[0.08] text-[11px]">
              <button
                onClick={() => setDriverMode('content')}
                className={`px-3 py-1 rounded-full font-semibold transition-all cursor-pointer ${
                  driverMode === 'content'
                    ? 'bg-[#C9FF1E] text-[#050605]'
                    : 'text-[#9CA3AF] hover:text-[#F5F5F5]'
                }`}
              >
                Content Impact
              </button>
              <button
                onClick={() => setDriverMode('overall')}
                className={`px-3 py-1 rounded-full font-semibold transition-all cursor-pointer ${
                  driverMode === 'overall'
                    ? 'bg-[#C9FF1E] text-[#050605]'
                    : 'text-[#9CA3AF] hover:text-[#F5F5F5]'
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
                    <span className="text-[#F5F5F5] font-medium truncate pr-2">
                      <span className="font-tabular text-[#6B7280] mr-2">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      {cleanDriverLabel(item.display_name)}
                    </span>
                    <span className="font-tabular text-[11px] font-bold text-[#C9FF1E] shrink-0">
                      {Math.round(pct)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#C9FF1E] transition-all duration-700"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Posts Gallery */}
      <div className="ip-card p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-[#F5F5F5]">Recent Posts</h2>
          <span className="text-[11px] font-tabular font-semibold px-3 py-1 rounded-full border border-white/12 text-[#9CA3AF]">
            {recentPosts.length} posts
          </span>
        </div>

        {recentPosts.length === 0 ? (
          <div className="ip-well py-12 px-6 flex flex-col items-center text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#161816] border border-white/10 flex items-center justify-center mb-4">
              <Camera className="w-5 h-5 text-[#C9FF1E]" />
            </div>
            <h3 className="text-base font-bold text-[#F5F5F5] mb-1">No synced posts yet</h3>
            <p className="text-xs text-[#9CA3AF]">
              Publish a Reel or Carousel on @{profile?.username || 'your account'}, then click
              Refresh.
            </p>
          </div>
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
            {recentPosts.map((p) => (
              <div
                key={p.post_id}
                className="min-w-[260px] max-w-[260px] snap-start rounded-2xl bg-[#0A0B0A] border border-white/[0.08] hover:border-[#C9FF1E]/40 p-4 flex flex-col justify-between transition-all shrink-0"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="ip-lime-badge text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5">
                      {p.media_type}
                    </span>
                    <span className="font-tabular text-[10px] text-[#6B7280]">
                      {p.timestamp.split(' ')[0]}
                    </span>
                  </div>
                  <p className="text-xs text-[#F5F5F5]/85 line-clamp-2 leading-relaxed min-h-[34px] mb-4">
                    {p.caption || 'No caption'}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/[0.07]">
                  <div>
                    <div className="text-[9px] text-[#6B7280] flex items-center gap-1">
                      <Eye className="w-2.5 h-2.5" /> Reach
                    </div>
                    <div className="font-tabular text-xs font-bold text-[#F5F5F5] mt-0.5">
                      {p.reach.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-[#6B7280] flex items-center gap-1">
                      <Heart className="w-2.5 h-2.5" /> Likes
                    </div>
                    <div className="font-tabular text-xs font-bold text-[#F5F5F5] mt-0.5">
                      {p.likes.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-[#6B7280] flex items-center gap-1">
                      <Bookmark className="w-2.5 h-2.5" /> Saves
                    </div>
                    <div className="font-tabular text-xs font-bold text-[#C9FF1E] mt-0.5">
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
