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
  Cpu,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'

const FORMAT_COLORS = {
  Reel: '#E1306C',
  Carousel: '#833AB4',
  Image: '#F77737',
}

function getHeatmapColor(value, minVal, maxVal, count) {
  if (!count || count <= 0) {
    return '#1C1C1E'
  }
  const range = Math.max(maxVal - minVal, 1)
  const norm = Math.max(0, Math.min(1, (value - minVal) / range))
  if (norm < 0.25) return 'rgba(0, 149, 246, 0.34)'
  if (norm < 0.5) return 'rgba(131, 58, 180, 0.62)'
  if (norm < 0.75) return 'rgba(225, 48, 108, 0.82)'
  return '#F77737'
}

function CustomBarTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="ig-card-elevated px-3.5 py-2.5 text-xs border border-[#363636]">
      <div className="font-bold text-[#F5F5F5] mb-1">{row.label}</div>
      <div className="text-[#A8A8A8]">
        Avg Reach:{' '}
        <span className="font-semibold text-[#F5F5F5]">{row.avg_reach.toLocaleString()}</span>
      </div>
      <div className="text-[#A8A8A8]">
        Avg Likes: <span className="text-[#F5F5F5]">{row.avg_likes.toLocaleString()}</span> ·
        Saves: <span className="text-[#F5F5F5]">{row.avg_saves.toLocaleString()}</span>
      </div>
      <div className="text-[#737373] mt-0.5">{row.post_count} posts analyzed</div>
    </div>
  )
}

export default function AnalyticsView({ analytics }) {
  const [featureMode, setFeatureMode] = useState('actionable')
  const [hoveredCell, setHoveredCell] = useState(null)
  const [showPosts, setShowPosts] = useState(false)

  const {
    kpis,
    format_breakdown: formatBreakdown,
    heatmap,
    audience_active_hours: activeHours = [],
    shap_method: shapMethod = 'shap.TreeExplainer',
    feature_importances_actionable: impActionable,
    feature_importances_raw: impRaw,
    gain_importances_actionable: gainActionable = [],
    recent_posts: recentPosts,
  } = analytics

  const cellMap = useMemo(() => {
    const map = new Map()
    ;(heatmap?.cells || []).forEach((c) => {
      map.set(`${c.day}-${c.hour}`, c)
    })
    return map
  }, [heatmap])

  const activeImportances =
    featureMode === 'actionable'
      ? impActionable
      : featureMode === 'raw'
      ? impRaw
      : gainActionable
  const maxImportance = useMemo(
    () => Math.max(...activeImportances.map((f) => f.importance), 0.000001),
    [activeImportances]
  )

  const kpiCards = [
    {
      label: 'Posts Analyzed',
      value: kpis.posts_analyzed.toLocaleString(),
      sub: 'Persisted in SQLite',
      icon: Layers,
      iconColor: 'text-[#0095F6]',
    },
    {
      label: 'Avg Reach / Post',
      value: kpis.avg_reach.toLocaleString(),
      sub: 'Across all formats',
      icon: Eye,
      iconColor: 'text-[#E1306C]',
    },
    {
      label: 'Avg Engagement Rate',
      value: `${kpis.avg_engagement_rate.toFixed(2)}%`,
      sub: '(Likes + Comments + Saves) / Followers',
      icon: Heart,
      iconColor: 'text-[#833AB4]',
    },
    {
      label: 'Top Performing Format',
      value: kpis.top_format,
      sub: 'Highest average reach',
      icon: Trophy,
      iconColor: 'text-[#F77737]',
    },
  ]

  return (
    <div className="space-y-5">
      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.label}
              className="ig-card p-5 hover:border-[#363636] transition-colors"
            >
              <div className="flex items-start justify-between mb-3">
                <span className="text-xs font-medium text-[#A8A8A8]">{card.label}</span>
                <div className="p-2 rounded-xl bg-[#1C1C1E] border border-[#363636]">
                  <Icon className={`w-4 h-4 ${card.iconColor}`} />
                </div>
              </div>
              <div className="text-2xl font-extrabold tracking-tight text-[#F5F5F5]">
                {card.value}
              </div>
              <div className="text-[11px] text-[#737373] mt-1">{card.sub}</div>
            </div>
          )
        })}
      </div>

      {/* Main Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Format Breakdown Bar Chart */}
        <div className="xl:col-span-5 ig-card p-6 flex flex-col">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-bold text-[#F5F5F5]">Reach by Format</h2>
              <p className="text-xs text-[#A8A8A8] mt-0.5">Average post reach per media type</p>
            </div>
            <div className="flex items-center gap-2 text-[10px] text-[#737373]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#E1306C]" /> Reel
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#833AB4]" /> Carousel
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#F77737]" /> Image
              </span>
            </div>
          </div>

          <div className="h-[290px] w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={formatBreakdown} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#262626" vertical={false} />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#A8A8A8', fontSize: 12, fontWeight: 500 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#737373', fontSize: 11 }}
                  tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v)}
                />
                <Tooltip content={<CustomBarTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Bar dataKey="avg_reach" radius={[10, 10, 0, 0]} maxBarSize={76}>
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
        </div>

        {/* Custom Interactive Day x Hour Heatmap Grid */}
        <div className="xl:col-span-7 ig-card p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-bold text-[#F5F5F5] flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#F77737]" />
                Audience Engagement Heatmap
              </h2>
              <p className="text-xs text-[#A8A8A8] mt-0.5">
                Day of week × Post hour (24-hr) average reach
              </p>
            </div>

            <div className="flex items-center gap-1.5 text-[10px] text-[#737373]">
              <span>Low</span>
              <span className="w-3.5 h-3.5 rounded-sm bg-[#0095F6]/35" />
              <span className="w-3.5 h-3.5 rounded-sm bg-[#833AB4]/65" />
              <span className="w-3.5 h-3.5 rounded-sm bg-[#E1306C]/85" />
              <span className="w-3.5 h-3.5 rounded-sm bg-[#F77737]" />
              <span>Peak</span>
            </div>
          </div>

          <div className="overflow-x-auto pb-2">
            <div className="min-w-[520px]">
              {/* Hour header row */}
              <div
                className="grid gap-1.5 mb-1.5"
                style={{ gridTemplateColumns: `56px repeat(${heatmap.hours.length}, minmax(0, 1fr))` }}
              >
                <div />
                {heatmap.hours.map((hr) => (
                  <div key={hr} className="text-center text-[10px] font-mono text-[#737373]">
                    {String(hr).padStart(2, '0')}h
                  </div>
                ))}
              </div>

              {/* Day rows */}
              <div className="space-y-1.5">
                {heatmap.days.map((day) => (
                  <div
                    key={day}
                    className="grid gap-1.5 items-center"
                    style={{ gridTemplateColumns: `56px repeat(${heatmap.hours.length}, minmax(0, 1fr))` }}
                  >
                    <div className="text-[11px] font-medium text-[#A8A8A8] pr-1">{day.slice(0, 3)}</div>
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
                              ? 'border-[#F5F5F5] scale-110 z-10'
                              : 'border-[#262626]'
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

          {/* Interactive Hover Readout */}
          <div className="mt-4 pt-3 border-t border-[#262626] flex items-center justify-between text-xs min-h-[28px]">
            {hoveredCell ? (
              <div className="flex items-center gap-3">
                <span className="font-semibold text-[#F5F5F5]">
                  {hoveredCell.day} · {String(hoveredCell.hour).padStart(2, '0')}:00
                </span>
                {hoveredCell.post_count > 0 ? (
                  <>
                    <span className="text-[#F77737] font-semibold">
                      {hoveredCell.avg_reach.toLocaleString()} avg reach
                    </span>
                    <span className="text-[#737373]">
                      ({hoveredCell.post_count}{' '}
                      {hoveredCell.post_count === 1 ? 'post' : 'posts'})
                    </span>
                  </>
                ) : (
                  <span className="text-[#737373]">No posts published in this slot yet</span>
                )}
              </div>
            ) : (
              <span className="text-[#737373]">
                Hover over any time slot to inspect exact average reach and post density.
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Top Model SHAP Explainability Bars */}
      <div className="ig-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base font-bold text-[#F5F5F5] flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#0095F6]" />
              SHAP Explainable AI
              <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-[#1C1C1E] text-[#0095F6] border border-[#363636]">
                {shapMethod}
              </span>
            </h2>
            <p className="text-xs text-[#A8A8A8] mt-0.5">
              Mean <code className="text-[#F5F5F5] font-mono">|SHAP value|</code> feature impact
              computed across your synced posts on{' '}
              <code className="text-[#F5F5F5] font-mono">base_engagement_model.pkl</code>
            </p>
          </div>

          <div className="flex items-center p-1 rounded-xl bg-[#1C1C1E] border border-[#363636] text-xs">
            <button
              onClick={() => setFeatureMode('actionable')}
              className={`px-3 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                featureMode === 'actionable'
                  ? 'bg-[#0095F6] text-white'
                  : 'text-[#A8A8A8] hover:text-[#F5F5F5]'
              }`}
            >
              SHAP (Actionable)
            </button>
            <button
              onClick={() => setFeatureMode('raw')}
              className={`px-3 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                featureMode === 'raw'
                  ? 'bg-[#0095F6] text-white'
                  : 'text-[#A8A8A8] hover:text-[#F5F5F5]'
              }`}
            >
              SHAP (All Raw)
            </button>
            <button
              onClick={() => setFeatureMode('gain')}
              className={`px-3 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                featureMode === 'gain'
                  ? 'bg-[#0095F6] text-white'
                  : 'text-[#A8A8A8] hover:text-[#F5F5F5]'
              }`}
            >
              XGBoost Gain
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3.5">
          {activeImportances.map((item, idx) => {
            const pct =
              item.importance > 0 ? Math.max(4, (item.importance / maxImportance) * 100) : 0
            return (
              <div key={item.feature} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#F5F5F5] font-medium truncate pr-2">
                    <span className="text-[#737373] font-mono mr-2">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    {item.display_name}
                  </span>
                  <span className="font-mono text-[11px] text-[#E1306C] shrink-0">
                    {featureMode === 'gain'
                      ? `${(item.importance * 100).toFixed(3)}%`
                      : item.importance.toFixed(6)}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#1C1C1E] overflow-hidden">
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
          <div className="mt-6 pt-5 border-t border-[#262626]">
            <div className="text-xs font-semibold text-[#F5F5F5] mb-3">
              Live Online Followers by Hour (Meta Graph API)
            </div>
            <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
              {activeHours.map((slot) => (
                <div
                  key={slot.hour}
                  className="rounded-lg bg-[#1C1C1E] border border-[#262626] p-2 text-center"
                >
                  <div className="text-[10px] font-mono text-[#737373]">
                    {String(slot.hour).padStart(2, '0')}h
                  </div>
                  <div className="text-[11px] font-semibold text-[#0095F6]">
                    {slot.followers_online.toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {featureMode === 'actionable' && (
          <p className="text-[11px] text-[#737373] mt-5">
            Actionable SHAP view excludes raw <code className="text-[#A8A8A8]">post_datetime_*</code>,{' '}
            <code className="text-[#A8A8A8]">post_date_*</code>, and{' '}
            <code className="text-[#A8A8A8]">performance_bucket_label_*</code> columns. Switch to{' '}
            <strong className="text-[#A8A8A8]">SHAP (All Raw)</strong> to inspect unfiltered TreeExplainer attributions.
          </p>
        )}
      </div>

      {/* Expandable Recent Posts Table */}
      <div className="ig-card overflow-hidden">
        <button
          onClick={() => setShowPosts((v) => !v)}
          className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#1C1C1E]/60 transition-colors cursor-pointer"
        >
          <div>
            <h3 className="text-sm font-bold text-[#F5F5F5]">Recent Synced Posts</h3>
            <p className="text-xs text-[#737373]">
              Latest {recentPosts.length} records persisted in SQLite
            </p>
          </div>
          {showPosts ? (
            <ChevronUp className="w-4 h-4 text-[#A8A8A8]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#A8A8A8]" />
          )}
        </button>

        {showPosts && (
          <div className="overflow-x-auto border-t border-[#262626]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#1C1C1E] text-[#A8A8A8] uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Format</th>
                  <th className="py-3 px-4 text-right">Reach</th>
                  <th className="py-3 px-4 text-right">Likes</th>
                  <th className="py-3 px-4 text-right">Saves</th>
                  <th className="py-3 px-4">Caption</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262626]">
                {recentPosts.map((p) => (
                  <tr key={p.post_id} className="hover:bg-[#1C1C1E]/50">
                    <td className="py-2.5 px-4 font-mono text-[#737373] whitespace-nowrap">
                      {p.timestamp}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                        style={{
                          backgroundColor: `${FORMAT_COLORS[p.media_type] || '#E1306C'}24`,
                          color: FORMAT_COLORS[p.media_type] || '#E1306C',
                        }}
                      >
                        {p.media_type}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-semibold text-[#F5F5F5]">
                      {p.reach.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right text-[#A8A8A8]">
                      {p.likes.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right text-[#A8A8A8]">
                      {p.saves.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-[#737373] max-w-md truncate">{p.caption}</td>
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
