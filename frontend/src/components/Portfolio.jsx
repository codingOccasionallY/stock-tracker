import { useState, useEffect } from 'react'
import { getHoldings, addHolding, deleteHolding, getHoldingHistory } from '../api'
import PriceChart from './PriceChart'

const fmt = (num) => num?.toLocaleString('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
})

export default function Portfolio() {
  const [holdings, setHoldings]       = useState([])
  const [portfolio, setPortfolio]     = useState(null)
  const [loading, setLoading]         = useState(true)
  const [error, setError]             = useState(null)
  const [lastUpdated, setLastUpdated] = useState(null)
  const [expandedTicker, setExpandedTicker] = useState(null)
  const [chartData, setChartData]           = useState({})
  const [chartLoading, setChartLoading]     = useState(false)

  const [form, setForm] = useState({
    ticker: '', quantity: '', buy_price: '', buy_date: ''
  })

  useEffect(() => { fetchHoldings() }, [])

  async function fetchHoldings() {
    try {
      setLoading(true)
      setError(null)
      const res = await getHoldings()
      setHoldings(res.data.holdings)
      setPortfolio(res.data.portfolio)
      setLastUpdated(new Date())
    } catch (err) {
      setError('Failed to load holdings')
    } finally {
      setLoading(false)
    }
  }

  async function handleAdd(e) {
    e.preventDefault()
    try {
      setError(null)
      await addHolding({
        ticker:    form.ticker.toUpperCase(),
        quantity:  parseFloat(form.quantity),
        buy_price: parseFloat(form.buy_price),
        buy_date:  form.buy_date
      })
      setForm({ ticker: '', quantity: '', buy_price: '', buy_date: '' })
      fetchHoldings()
    } catch (err) {
      const message = err.response?.data?.detail || 'Failed to add holding'
      setError(message)
    }
  }

  async function handleDelete(lotIds, ticker) {
    const confirmed = window.confirm(
      `Remove your ${ticker} position? This will delete all ${lotIds.length} lot(s) and cannot be undone.`
    )
    if (!confirmed) return

    try {
      for (const id of lotIds) {
        await deleteHolding(id)
      }
      fetchHoldings()
    } catch (err) {
      setError('Failed to remove position')
    }
  }

  async function handleRowClick(ticker, buyPrice) {
    if (expandedTicker === ticker) {
      setExpandedTicker(null)
      return
    }

    setExpandedTicker(ticker)

    if (!chartData[ticker]) {
      try {
        setChartLoading(true)
        const res = await getHoldingHistory(ticker)
        setChartData(prev => ({ ...prev, [ticker]: res.data.history }))
      } catch (err) {
        console.error(`Failed to fetch history for ${ticker}`, err)
      } finally {
        setChartLoading(false)
      }
    }
  }

  if (loading) return <div className="loading">Loading portfolio...</div>

  return (
    <div className="panel">

      {/* Portfolio Summary */}
      {portfolio && holdings.length > 0 && (
        <div className="summary-card">
          <h2>Portfolio summary</h2>
          <div className="summary-grid">
            <div>
              <span className="label">Total invested</span>
              <span className="value">${fmt(portfolio.total_cost_basis)}</span>
            </div>
            <div>
              <span className="label">Current value</span>
              <span className="value">${fmt(portfolio.total_current_value)}</span>
            </div>
            <div>
              <span className="label">Unrealised P&L</span>
              <span className={`value ${portfolio.is_gain ? 'green' : 'red'}`}>
                {portfolio.is_gain ? '+' : ''}${fmt(portfolio.total_unrealised_pnl)}
              </span>
            </div>
            <div>
              <span className="label">Return</span>
              <span className={`value ${portfolio.is_gain ? 'green' : 'red'}`}>
                {portfolio.is_gain ? '+' : ''}{portfolio.total_pnl_percentage}%
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Add Holding Form */}
      <div className="card">
        <h2>Add holding</h2>
        {error && <p className="error">{error}</p>}
        <form onSubmit={handleAdd} className="form">
          <input
            placeholder="Ticker (e.g. AAPL)"
            value={form.ticker}
            onChange={e => setForm({...form, ticker: e.target.value})}
            required
          />
          <input
            type="number"
            placeholder="Quantity"
            value={form.quantity}
            onChange={e => setForm({...form, quantity: e.target.value})}
            required
          />
          <input
            type="number"
            step="0.01"
            placeholder="Buy price (USD)"
            value={form.buy_price}
            onChange={e => setForm({...form, buy_price: e.target.value})}
            required
          />
          <input
            type="date"
            value={form.buy_date}
            onChange={e => setForm({...form, buy_date: e.target.value})}
            required
          />
          <button type="submit" className="btn-primary">Add holding</button>
        </form>
      </div>

      {/* Holdings Table */}
      <div className="card">
        <div className="run-header">
          <div>
            <h2>Your holdings</h2>
            {lastUpdated && (
              <p style={{ fontSize: '0.75rem', color: '#9CA3AF', marginTop: 2 }}>
                Prices as of {lastUpdated.toLocaleTimeString('en-US', {
                  hour:   '2-digit',
                  minute: '2-digit',
                  second: '2-digit'
                })}
              </p>
            )}
          </div>
          <button
            className="btn-primary"
            onClick={fetchHoldings}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : '↻ Refresh prices'}
          </button>
        </div>

        {holdings.length > 0 && (
          <p style={{ fontSize: '0.8rem', color: '#9CA3AF', marginBottom: 16 }}>
            Click any row to view 90-day price history
          </p>
        )}

        {holdings.length === 0 ? (
          <p className="empty">No holdings yet. Add one above.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Ticker</th>
                <th>Qty</th>
                <th>Avg buy price</th>
                <th>Current price</th>
                <th>Cost basis</th>
                <th>Current value</th>
                <th>P&L</th>
                <th>Return %</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {holdings.map(h => (
                <>
                  <tr
                    key={h.ticker}
                    onClick={() => handleRowClick(h.ticker, h.buy_price)}
                    style={{ cursor: 'pointer' }}
                  >
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <strong>{h.ticker}</strong>
                        {h.num_lots > 1 && (
                          <span style={{
                            fontSize:     '0.7rem',
                            background:   '#F0F0F0',
                            color:        '#6B7280',
                            borderRadius: '999px',
                            padding:      '2px 7px',
                            fontWeight:   500
                          }}>
                            {h.num_lots} lots
                          </span>
                        )}
                        <span style={{
                          fontSize:     '0.7rem',
                          color:        '#9CA3AF',
                          marginLeft:   2,
                          transition:   'transform 0.2s',
                          display:      'inline-block',
                          transform:    expandedTicker === h.ticker ? 'rotate(180deg)' : 'rotate(0deg)'
                        }}>
                          ▼
                        </span>
                      </div>
                    </td>
                    <td>{h.quantity}</td>
                    <td>${fmt(h.buy_price)}</td>
                    <td>${fmt(h.current_price)}</td>
                    <td>${fmt(h.cost_basis)}</td>
                    <td>${fmt(h.current_value)}</td>
                    <td className={h.is_gain ? 'green' : 'red'}>
                      {h.is_gain ? '+' : ''}${fmt(h.unrealised_pnl)}
                    </td>
                    <td className={h.is_gain ? 'green' : 'red'}>
                      {h.is_gain ? '+' : ''}{h.pnl_percentage}%
                    </td>
                    <td>
                      <button
                        className="btn-delete"
                        onClick={e => {
                          e.stopPropagation()
                          handleDelete(h.lot_ids, h.ticker)
                        }}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>

                  {expandedTicker === h.ticker && (
                    <tr key={`${h.ticker}-chart`}>
                      <td
                        colSpan={9}
                        style={{
                          padding:      '16px 24px 24px',
                          background:   '#FAFAFA',
                          borderBottom: '1px solid #F0F0F0'
                        }}
                      >
                        {chartLoading && !chartData[h.ticker] ? (
                          <p style={{ color: '#9CA3AF', fontSize: '0.85rem' }}>
                            Loading chart...
                          </p>
                        ) : (
                          <PriceChart
                            history={chartData[h.ticker]}
                            buyPrice={h.buy_price}
                            ticker={h.ticker}
                          />
                        )}
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        )}
      </div>

    </div>
  )
}