// PriceChart.jsx — Line chart showing 90 days of closing prices
// Receives pre-fetched history data and buy price as props
// Uses Recharts — already installed

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid
} from 'recharts'

// Custom tooltip — the box that appears when you hover over the chart
function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div style={{
      background: '#fff',
      border: '1px solid #F0F0F0',
      borderRadius: 8,
      padding: '8px 12px',
      fontSize: '0.82rem',
      boxShadow: '0 2px 8px rgba(0,0,0,0.08)'
    }}>
      <div style={{ color: '#6B7280', marginBottom: 2 }}>{label}</div>
      <div style={{ color: '#163300', fontWeight: 600 }}>
        ${payload[0].value.toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2
        })}
      </div>
    </div>
  )
}

export default function PriceChart({ history, buyPrice, ticker }) {
  if (!history || history.length === 0) {
    return <p style={{ color: '#9CA3AF', fontSize: '0.85rem' }}>No chart data available.</p>
  }

  // Calculate Y axis domain with some padding above and below
  const prices    = history.map(d => d.price)
  const minPrice  = Math.min(...prices, buyPrice) * 0.97
  const maxPrice  = Math.max(...prices, buyPrice) * 1.03

  // Only show every ~15th date label so the X axis doesn't crowd
  const tickInterval = Math.floor(history.length / 6)

  return (
    <div style={{ marginTop: 8 }}>

      {/* Period label and buy price reference */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        marginBottom: 12,
        fontSize: '0.8rem',
        color: '#6B7280'
      }}>
        <span>90-day price history</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <span style={{
            display: 'inline-block',
            width: 24,
            height: 2,
            background: '#EF4444',
            borderTop: '2px dashed #EF4444'
          }} />
          Avg buy price ${buyPrice?.toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
          })}
        </span>
      </div>

      {/* The chart itself */}
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={history} margin={{ top: 4, right: 8, bottom: 0, left: 8 }}>

          <CartesianGrid
            strokeDasharray="3 3"
            stroke="#F5F5F5"
            vertical={false}
          />

          <XAxis
            dataKey="date"
            tick={{ fontSize: 10, fill: '#9CA3AF' }}
            tickLine={false}
            axisLine={false}
            interval={tickInterval}
            tickFormatter={d => {
              // Format "2024-09-16" → "Sep 16"
              const date = new Date(d)
              return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
            }}
          />

          <YAxis
            domain={[minPrice, maxPrice]}
            tick={{ fontSize: 10, fill: '#9CA3AF' }}
            tickLine={false}
            axisLine={false}
            tickFormatter={v => `$${v.toFixed(0)}`}
            width={48}
          />

          <Tooltip content={<CustomTooltip />} />

          {/* The price line */}
          <Line
            type="monotone"
            dataKey="price"
            stroke="#9FE870"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, fill: '#9FE870', strokeWidth: 0 }}
          />

          {/* Horizontal dashed line at the user's average buy price */}
          <ReferenceLine
            y={buyPrice}
            stroke="#EF4444"
            strokeDasharray="4 3"
            strokeWidth={1.5}
          />

        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}