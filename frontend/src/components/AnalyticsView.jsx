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
  RefreshCw,
  AlertCircle,
  Play,
  Share2,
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

function getHeatStyle(value, minVal, maxVal, count) {
  if (!count || count <= 0) {
    return {
      background: 'rgba(255, 255, 255, 0.03)',
      boxShadow: 'none',
      borderColor: 'rgba(255, 255, 255, 0.06)',
    }
  }
  const range = Math.max(maxVal - minVal, 1)
  const norm = Math.max(0, Math.min(1, (value - minVal) / range))
  if (norm < 0.25) {
    return {
      background: 'rgba(198, 255, 0, 0.22)',
      boxShadow: '0 0 10px rgba(198, 255, 0, 0.12)',
      borderColor: 'rgba(198, 255, 0, 0.28)',
    }
  }
  if (norm < 0.55) {
    return {
      background: 'rgba(198, 255, 0, 0.48)',
      boxShadow: '0 0 14px rgba(198, 255, 0, 0.25)',
      borderColor: 'rgba(198, 255, 0, 0.45)',
    }
  }
  if (norm < 0.82) {
    return {
      background: 'rgba(198, 255, 0, 0.78)',
      boxShadow: '0 0 18px rgba(198, 255, 0, 0.38)',
      borderColor: 'rgba(212, 255, 0, 0.7)',
    }
  }
  return {
    background: '#C6FF00',
    boxShadow: '0 0 22px rgba(198, 255, 0, 0.58), inset 0 1px 0 rgba(255,255,255,0.6)',
    borderColor: '#E4FF66',
  }
}

function cleanDriverLabel(label) {
  return String(label || '')
    .replace(/^Bucket:\s*/i, 'Tier: ')
    .replace(/^Post Datetime\s*/i, 'Time Slot ')
    .replace(/^Post Date\s*/i, 'Date ')
    .replace(/Account Id/i, 'Account Profile')
}

function MiniSparkline({ id, points = '2,28 18,22 34,24 50,15 66,18 82,8 96,10' }) {
  const area = `M ${points.split(' ')[0]} L ${points} L 96,34 L 2,34 Z`
  const last = points.split(' ').pop().split(',')
  return (
    <svg viewBox="0 0 100 36" className="w-24 h-10 overflow-visible shrink-0">
      <defs>
        <linearGradient id={id} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#D4FF00" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#D4FF00" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${id})`} />
      <polyline
        points={points}
        fill="none"
        stroke="#D4FF00"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={last[0]}
        cy={last[1]}
        r="3"
        fill="#050605"
        stroke="#D4FF00"
        strokeWidth="2"
        style={{ filter: 'drop-shadow(0 0 5px #D4FF00)' }}
      />
    </svg>
  )
}

function MiniRadialRing({ pct = 0 }) {
  const clamped = Math.max(0, Math.min(100, pct))
  const r = 17
  const c = 2 * Math.PI * r
  const offset = c * (1 - clamped / 100)
  return (
    <svg viewBox="0 0 44 44" className="w-12 h-12 shrink-0 -rotate-90">
      <circle
        cx="22"
        cy="22"
        r={r}
        fill="none"
        stroke="rgba(255,255,255,0.08)"
        strokeWidth="3.5"
      />
      <circle
        cx="22"
        cy="22"
        r={r}
        fill="none"
        stroke="#D4FF00"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        style={{
          filter: 'drop-shadow(0 0 6px rgba(212,255,0,0.6))',
          transition: 'stroke-dashoffset 0.8s cubic-bezier(0.16,1,0.3,1)',
        }}
      />
    </svg>
  )
}

export default function AnalyticsView({
  profile,
  analytics,
  focusedPost = null,
  onClearFocus,
  isRefreshing = false,
  onManualRefresh,
}) {
  const [driverMode, setDriverMode] = useState('content')
  const [hoveredCell, setHoveredCell] = useState(null)

  const {
    kpis,
    insights_status: insightsStatus = {},
    heatmap,
    audience_active_hours: activeHours = [],
    feature_importances_actionable: impActionable = [],
    gain_importances_actionable: gainActionable = [],
    recent_posts: recentPosts = [],
  } = analytics

  const followers = Number(profile?.follower_count || 0)
  const isNewAccount = followers <= 0
  const multiplier = Number(profile?.account_multiplier || 1)
  const multiplierSource =
    insightsStatus?.multiplier_source || profile?.multiplier_source || 'default_baseline'
  const avgReach = kpis?.avg_reach
  const avgViews = kpis?.avg_views
  const engRate = kpis?.avg_engagement_rate
  const engBasis = kpis?.engagement_rate_basis || (isNewAccount ? 'unavailable' : 'followers')
  const formatOptional = (val) =>
    val === null || val === undefined || Number.isNaN(Number(val))
      ? '—'
      : Number(val).toLocaleString()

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

  return (
    <div className="space-y-5 animate-rise">
      {/* Header Row with Last Updated Timestamp + Refresh Insights Action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-[#9CA3AF]">
          {recentPosts.length > 0
            ? `Showing ${kpis?.posts_analyzed ?? recentPosts.length} synced post(s) · Reach & Views separate`
            : 'Connect and publish to track real Instagram Insights'}
          {profile?.last_synced && (
            <span className="ml-2 text-[#6B7280] font-tabular">
              · Updated{' '}
              {new Date(profile.last_synced).toLocaleTimeString('en-IN', {
                hour: 'numeric',
                minute: '2-digit',
                timeZone: 'Asia/Kolkata',
              })}{' '}
              IST
            </span>
          )}
        </div>
        {onManualRefresh && (
          <button
            type="button"
            onClick={onManualRefresh}
            disabled={isRefreshing}
            className="ov-focus inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#D4FF00]/12 border border-[#D4FF00]/35 text-xs font-semibold text-[#D4FF00] hover:bg-[#D4FF00]/20 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            {isRefreshing ? 'Refreshing Insights…' : 'Refresh Insights'}
          </button>
        )}
      </div>

      {/* Honest Diagnostic Banner when Meta Insights are unavailable */}
      {recentPosts.length > 0 && Number(insightsStatus?.missing_insights_count || 0) > 0 && (
        <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-100">
          <AlertCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-semibold">
              {insightsStatus.permission_missing
                ? 'Instagram Insights permission is missing on the current login'
                : `Insights unavailable for ${insightsStatus.missing_insights_count} post(s)`}
            </div>
            <p className="text-[11px] text-amber-100/80 leading-relaxed">
              {insightsStatus.permission_missing
                ? 'Ensure instagram_manage_insights is enabled for your Instagram account in Meta, then sign out and reconnect once to sync live Reach, Views, Saves, and Shares.'
                : insightsStatus.last_error ||
                  'Unavailable metrics are shown as “—” instead of zero.'}
            </p>
          </div>
        </div>
      )}

      {focusedPost && (
        <div className="dash-card-focal p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-tabular font-bold uppercase tracking-[0.14em] text-[#D4FF39]">
              Focused Reel Insights
            </div>
            <p className="text-sm font-semibold text-[#FAFBF6] truncate mt-0.5">
              {focusedPost.caption ? focusedPost.caption.split('\n')[0] : 'Selected Reel'}
            </p>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#CDCDCF] mt-1 tabular-nums">
              <span>
                Reach:{' '}
                <strong className="text-[#FAFBF6]">
                  {focusedPost.insights_available === false
                    ? '—'
                    : Number(focusedPost.reach || 0).toLocaleString()}
                </strong>
              </span>
              <span>
                Shares:{' '}
                <strong className="text-[#FAFBF6]">
                  {focusedPost.insights_available === false
                    ? '—'
                    : Number(focusedPost.shares || 0).toLocaleString()}
                </strong>
              </span>
              <span>
                Saves:{' '}
                <strong className="text-[#FAFBF6]">
                  {focusedPost.insights_available === false
                    ? '—'
                    : Number(focusedPost.saves || 0).toLocaleString()}
                </strong>
              </span>
              {focusedPost.timestamp && <span>{focusedPost.timestamp} IST</span>}
            </div>
          </div>
          {onClearFocus && (
            <button
              type="button"
              onClick={onClearFocus}
              className="ov-focus min-h-[38px] px-3.5 rounded-full border border-white/15 text-xs font-semibold text-[#CDCDCF] hover:text-[#FAFBF6] hover:border-white/30 transition-colors cursor-pointer"
            >
              Clear focus
            </button>
          )}
        </div>
      )}

      {/* Top 4 Frosted Studio KPI Cards with Sparklines & Radial Rings */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Followers */}
        <div className="dash-card p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="font-tabular text-[10px] font-bold uppercase tracking-[0.14em] text-[#9CA3AF] flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#D4FF00]" />
              Followers
            </span>
            <span className="text-[10px] font-tabular text-[#6B7280]">LIVE</span>
          </div>
          <div className="flex items-end justify-between gap-2">
            <div>
              <div className="font-kpi text-4xl xl:text-[42px] leading-none text-[#F5F5F5]">
                {followers.toLocaleString()}
              </div>
              <div className="text-[11px] text-[#6B7280] mt-1.5">
                {isNewAccount ? 'Growing baseline' : 'Total audience'}
              </div>
            </div>
            <MiniSparkline id="sp-followers" points="2,28 18,24 34,25 50,18 66,14 82,11 96,7" />
          </div>
        </div>

        {/* Avg Reach (valid reach values only; separate from Views) */}
        <div className="dash-card p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="font-tabular text-[10px] font-bold uppercase tracking-[0.14em] text-[#9CA3AF] flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-[#D4FF00]" />
              Avg Reach
            </span>
            <span className="text-[10px] font-tabular text-[#6B7280]">PER POST</span>
          </div>
          <div className="flex items-end justify-between gap-2">
            <div>
              <div className="font-kpi text-4xl xl:text-[42px] leading-none text-[#F5F5F5]">
                {formatOptional(avgReach)}
              </div>
              <div className="text-[11px] text-[#6B7280] mt-1.5">
                {avgViews !== null && avgViews !== undefined
                  ? `Avg Views: ${Number(avgViews).toLocaleString()}`
                  : avgReach === null || avgReach === undefined
                  ? 'Insights unavailable'
                  : kpis?.top_format && kpis.top_format !== 'N/A'
                  ? `Top: ${kpis.top_format}`
                  : 'Ready to track'}
              </div>
            </div>
            <MiniSparkline id="sp-reach" points="2,30 18,26 34,20 50,22 66,12 82,6 96,12" />
          </div>
        </div>

        {/* Engagement Rate (uses ER by reach when follower_count is 0!) */}
        <div className="dash-card p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="font-tabular text-[10px] font-bold uppercase tracking-[0.14em] text-[#9CA3AF] flex items-center gap-1.5">
              <Heart className="w-3.5 h-3.5 text-[#D4FF00]" />
              Engagement
            </span>
            <span className="text-[10px] font-tabular text-[#6B7280]">
              {engBasis === 'reach' ? 'BY REACH' : 'RATE'}
            </span>
          </div>
          <div className="flex items-end justify-between gap-2">
            <div>
              <div className="font-kpi text-4xl xl:text-[42px] leading-none text-[#F5F5F5]">
                {engRate !== null && engRate !== undefined
                  ? `${Number(engRate).toFixed(2)}%`
                  : '—'}
              </div>
              <div className="text-[11px] text-[#6B7280] mt-1.5">
                {engBasis === 'reach'
                  ? 'By reach (0 followers)'
                  : engBasis === 'followers'
                  ? 'Likes, saves & shares'
                  : 'Awaiting reach data'}
              </div>
            </div>
            <MiniRadialRing
              pct={
                engRate !== null && engRate !== undefined
                  ? Math.min(100, Number(engRate) * 8)
                  : 0
              }
            />
          </div>
        </div>

        {/* Account Multiplier */}
        <div className="dash-card-focal p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="font-tabular text-[10px] font-bold uppercase tracking-[0.14em] text-[#D4FF00] flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-[#D4FF00]" />
              Multiplier
            </span>
            <span className="ip-lime-badge px-2 py-0.5 text-[9px] font-bold font-tabular">
              IMPACT
            </span>
          </div>
          <div className="flex items-end justify-between gap-2">
            <div>
              <div className="font-kpi text-4xl xl:text-[42px] leading-none text-[#D4FF00]">
                {multiplier.toFixed(2)}×
              </div>
              <div className="text-[11px] text-[#9CA3AF] mt-1.5">
                {multiplierSource === 'actual_reach'
                  ? 'from live reach'
                  : multiplierSource === 'engagement_estimate'
                  ? 'est. (no reach yet)'
                  : 'baseline account'}
              </div>
            </div>
            <MiniRadialRing pct={Math.min(100, (multiplier / 3.0) * 100)} />
          </div>
        </div>
      </div>

      {/* Middle Bento Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left (7 cols): Luminous Neon-Lime Audience Activity Heatmap */}
        <div className="xl:col-span-7 dash-card p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-bold text-[#F5F5F5] flex items-center gap-2">
                <Flame className="w-5 h-5 text-[#D4FF00]" />
                Audience Activity Heatmap
              </h2>
              <span className="font-tabular text-[10px] font-bold px-2 py-0.5 rounded-full border border-white/12 text-[#9CA3AF]">
                IST
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-[10px] font-tabular text-[#9CA3AF]">
              <span>Low</span>
              <span className="w-3.5 h-3.5 rounded-[5px] bg-[#C6FF00]/20 border border-[#C6FF00]/30" />
              <span className="w-3.5 h-3.5 rounded-[5px] bg-[#C6FF00]/48" />
              <span className="w-3.5 h-3.5 rounded-[5px] bg-[#C6FF00]/80" />
              <span className="w-3.5 h-3.5 rounded-[5px] bg-[#C6FF00] shadow-[0_0_10px_rgba(198,255,0,0.65)]" />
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
                      const styleObj = getHeatStyle(
                        cell.avg_reach,
                        slotMin,
                        slotMax,
                        cell.post_count
                      )
                      const isHovered =
                        hoveredCell?.day === day && hoveredCell?.hour === slot.hour
                      return (
                        <button
                          key={`${day}-${slot.hour}`}
                          type="button"
                          onMouseEnter={() => setHoveredCell({ ...cell, slotLabel: slot.label })}
                          onMouseLeave={() => setHoveredCell(null)}
                          style={styleObj}
                          className={`h-8 rounded-lg border transition-all duration-200 cursor-default hover:scale-105 ${
                            isHovered ? 'scale-105 z-10 !border-[#F4FFAE]' : ''
                          }`}
                          aria-label={`${day} ${slot.label} IST`}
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
                  {hoveredCell.day} · {hoveredCell.slotLabel} IST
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
              <span className="text-[#6B7280]">Hover any glowing slot for peak IST reach</span>
            )}
            {activeHours.length > 0 && (
              <span className="text-[10px] font-tabular font-bold uppercase tracking-wider text-[#D4FF00]">
                Live Audience
              </span>
            )}
          </div>
        </div>

        {/* Right (5 cols): What Drives Your Reach — Lime-to-Emerald Bars with Glowing Tip */}
        <div className="xl:col-span-5 dash-card p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <h2 className="text-lg font-bold text-[#F5F5F5] flex items-center gap-2">
              <Sparkles className="w-4.5 h-4.5 text-[#D4FF00]" />
              What Drives Your Reach
            </h2>

            <div className="flex items-center p-1 rounded-full bg-[#090A09] border border-white/[0.08] text-[11px]">
              <button
                onClick={() => setDriverMode('content')}
                className={`px-3 py-1 rounded-full font-semibold transition-all cursor-pointer ${
                  driverMode === 'content'
                    ? 'bg-[#D4FF00] text-[#050605]'
                    : 'text-[#9CA3AF] hover:text-[#F5F5F5]'
                }`}
              >
                Content Impact
              </button>
              <button
                onClick={() => setDriverMode('overall')}
                className={`px-3 py-1 rounded-full font-semibold transition-all cursor-pointer ${
                  driverMode === 'overall'
                    ? 'bg-[#D4FF00] text-[#050605]'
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
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="text-[#F5F5F5] font-medium truncate">
                      <span className="font-tabular text-[#6B7280] mr-2">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      {cleanDriverLabel(item.display_name)}
                    </span>
                    <span className="font-tabular text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#D4FF00]/12 border border-[#D4FF00]/30 text-[#D4FF00] shrink-0">
                      {Math.round(pct)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/[0.06] pr-1">
                    {pct > 0 && (
                      <div
                        className="h-full rounded-full lime-emerald-bar transition-all duration-700"
                        style={{ width: `${pct}%` }}
                      />
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Synced Posts Strip with IST Timestamps */}
      <div className="dash-card p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-[#F5F5F5]">Recent Synced Posts</h2>
          <span className="text-[11px] font-tabular font-semibold px-3 py-1 rounded-full border border-white/12 text-[#9CA3AF]">
            {recentPosts.length} posts · IST
          </span>
        </div>

        {recentPosts.length === 0 ? (
          <div className="ip-well py-12 px-6 flex flex-col items-center text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#161816] border border-white/10 flex items-center justify-center mb-4">
              <Camera className="w-5 h-5 text-[#D4FF00]" />
            </div>
            <h3 className="text-base font-bold text-[#F5F5F5] mb-1">No synced posts yet</h3>
            <p className="text-xs text-[#9CA3AF]">
              Publish a Reel or Carousel on @{profile?.username || 'your account'}, then click
              Refresh.
            </p>
          </div>
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
            {recentPosts.map((p) => {
              const isFocused = focusedPost?.post_id && focusedPost.post_id === p.post_id
              return (
              <div
                key={p.post_id}
                className={`min-w-[308px] max-w-[308px] snap-start rounded-2xl bg-white/[0.03] backdrop-blur-xl border p-4 flex flex-col justify-between transition-all shrink-0 ${
                  isFocused
                    ? 'border-[#D4FF39] ring-1 ring-[#D4FF39]/40'
                    : 'border-white/[0.09] hover:border-[#D4FF00]/40'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="ip-lime-badge text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5">
                      {p.media_type}
                    </span>
                    <span className="font-tabular text-[10px] text-[#9CA3AF]">
                      {p.timestamp ? `${p.timestamp} IST` : '—'}
                    </span>
                  </div>
                  <p className="text-xs text-[#F5F5F5]/85 line-clamp-2 leading-relaxed min-h-[34px] mb-4">
                    {p.caption || 'No caption'}
                  </p>
                </div>

                <div className="grid grid-cols-5 gap-1.5 pt-3 border-t border-white/[0.07]">
                  <div>
                    <div className="text-[9px] text-[#6B7280] flex items-center gap-0.5">
                      <Eye className="w-2.5 h-2.5" /> Reach
                    </div>
                    <div className="font-kpi text-base leading-tight text-[#F5F5F5] mt-0.5">
                      {formatOptional(p.reach_value ?? p.reach)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-[#6B7280] flex items-center gap-0.5">
                      <Play className="w-2.5 h-2.5" /> Views
                    </div>
                    <div className="font-kpi text-base leading-tight text-[#F5F5F5] mt-0.5">
                      {formatOptional(p.views_value ?? p.views)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-[#6B7280] flex items-center gap-0.5">
                      <Heart className="w-2.5 h-2.5" /> Likes
                    </div>
                    <div className="font-kpi text-base leading-tight text-[#F5F5F5] mt-0.5">
                      {Number(p.likes || 0).toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-[#6B7280] flex items-center gap-0.5">
                      <Bookmark className="w-2.5 h-2.5" /> Saves
                    </div>
                    <div className="font-kpi text-base leading-tight text-[#D4FF00] mt-0.5">
                      {formatOptional(p.saves_value ?? p.saves)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-[#6B7280] flex items-center gap-0.5">
                      <Share2 className="w-2.5 h-2.5" /> Shares
                    </div>
                    <div className="font-kpi text-base leading-tight text-[#F5F5F5] mt-0.5">
                      {formatOptional(p.shares_value ?? p.shares)}
                    </div>
                  </div>
                </div>
              </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
