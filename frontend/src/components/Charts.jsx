import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'

// Brand colours for charts
export const COLORS = { navy: '#0b2545', teal: '#0f9d8f', tealLight: '#7ccfc4', amber: '#d9a23a', red: '#c0392f', grey: '#9aa7b6' }

const axis = { fontSize: 12, fill: '#6b7a8b' }
const tooltipStyle = { borderRadius: 10, border: '1px solid #e2e8ef', boxShadow: '0 6px 20px rgba(11,37,69,.12)', fontSize: 13 }

/** Grouped or stacked bars. series = [{ key, name, color }] */
export function BarsChart({ data, xKey = 'label', series, stacked, height = 260, money }) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#edf1f5" />
          <XAxis dataKey={xKey} tick={axis} tickLine={false} axisLine={false} />
          <YAxis tick={axis} tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={money ? (v) => (v >= 1000 ? `${v / 1000}k` : v) : undefined} />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#f1f5fa' }} formatter={money ? (v) => v.toLocaleString() : undefined} />
          {series.length > 1 && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 13 }} />}
          {series.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} stackId={stacked ? 'a' : undefined} radius={stacked ? 0 : [5, 5, 0, 0]} maxBarSize={32} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Smooth area chart. series = [{ key, name, color }] */
export function TrendChart({ data, xKey = 'label', series, height = 260, money }) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <defs>
            {series.map((s) => (
              <linearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={0.22} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0.02} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid vertical={false} stroke="#edf1f5" />
          <XAxis dataKey={xKey} tick={axis} tickLine={false} axisLine={false} />
          <YAxis tick={axis} tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={money ? (v) => (v >= 1000 ? `${v / 1000}k` : v) : undefined} />
          <Tooltip contentStyle={tooltipStyle} formatter={money ? (v) => v.toLocaleString() : undefined} />
          {series.length > 1 && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 13 }} />}
          {series.map((s) => (
            <Area key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2.5} fill={`url(#g-${s.key})`} dot={{ r: 3, fill: s.color }} />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Donut chart for status distribution. */
export function DonutChart({ data, nameKey = 'label', valueKey = 'count', colors, height = 240 }) {
  const total = data.reduce((s, d) => s + d[valueKey], 0)
  if (total === 0) return <div className="empty" style={{ height }}><p>No data for this period.</p></div>
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey={valueKey} nameKey={nameKey} innerRadius="58%" outerRadius="85%" paddingAngle={2} stroke="none">
            {data.map((d, i) => <Cell key={d[nameKey]} fill={colors[i % colors.length]} />)}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 13 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}

export function ChartCard({ title, subtitle, children, action }) {
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h3>{title}</h3>
          {subtitle && <div className="small muted">{subtitle}</div>}
        </div>
        {action}
      </div>
      <div className="card-body">{children}</div>
    </section>
  )
}
