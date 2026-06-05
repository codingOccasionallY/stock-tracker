import { useState, useEffect } from 'react'
import { getHoldings, addHolding, deleteHolding, getHoldingHistory } from '../api'
import PriceChart from './PriceChart'
import React from 'react'

const fmt = (num, rate = 1, decimals = 2) =>
  (num * rate)?.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  })

export default function Portfolio({ currency, rates, symbol }) {
  const [holdings, setHoldings]             = useState([])
  const [portfolio, setPortfolio]           = useState(null)
  const [loading, setLoading]               = useState(true)
  const [submitting, setSubmitting]         = useState(false)
  const [error, setError]                   = useState(null)
  const [success, setSuccess]               = useState(null)
  const [lastUpdated, setLastUpdated]       = useState(null)
  const [expandedTicker, setExpandedTicker] = useState(null)
  const [chartData, setChartData]           = useState({})
  const [chartLoading, setChartLoading]     = useState(false)

  const [form, setForm] = useState({
    ticker: '', quantity: '', buy_price: '', buy_date: ''
  })

  const rate = rates[currency] || 1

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
      setSubmitting(true)
      setError(null)
      setSuccess(null)
      await addHolding({
        ticker:    form.ticker.toUpperCase(),
        quantity:  parseFloat(form.quantity),
        buy_price: parseFloat(form.buy_price),
        buy_date:  form.buy_date
      })
      setForm({ ticker: '', quantity: '', buy_price: '', buy_date: '' })
      setSuccess(`✓ ${form.ticker.toUpperCase()} added successfully`)
      setTimeout(() => setSuccess(null), 3000)
      fetchHoldings()
    } catch (err) {
      const message = err.response?.data?.detail || 'Failed to add holding'
      setError(message)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(lotIds, ticker) {
    const confirmed = window.confirm(
      `Remove your ${ticker} position? This will delete all ${lotIds.length} lot(s) and cannot be undone.`
    )
    if (!confirmed) return
    try {
      for (const id of lotIds) await deleteHolding(id)
      fetchHoldings()
    } catch (err) {
      setError('Failed to remove position')
    }
  }

  async function handleRowClick(ticker) {
    if (expandedTicker === ticker) { setExpandedTicker(null); return }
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

  // Empty state
  if (holdings.length === 0) {
    return (
      <div className="panel">
        <div className="card">
          <div className="empty-state">
            <span className="empty-state-icon">📈</span>
            <h3>Your portfolio is empty</h3>
            <p>Add your first stock holding below to start tracking your P&L in real time.</p>
          </div>

          <div className="getting-started">
            <h3>📖 Getting started</h3>
            <ol>
              <li>
                <strong>Find your stock ticker</strong> — Apple is AAPL, Tesla is TSLA, Nvidia is NVDA. Search Google for the company name plus "stock ticker".
              </li>
              <li>
                <strong>Enter what you bought</strong> — quantity of shares, the price you paid per share in USD, and the date you bought them.
              </li>
              <li>
                <strong>See your live P&L</strong> — the app fetches the current market price and calculates how much you are up or down in real time.
              </li>
              <li>
                <strong>Set alerts</strong> — go to the Alerts tab to get notified when a stock hits a condition you define.
              </li>
              <li>
                <strong>Switch currency</strong> — use the USD / SGD / MYR toggle at the top to see your numbers in your preferred currency.
              </li>
            </ol>

            <div className="glossary">
              <div className="glossary-item">
                <span className="glossary-term">Ticker</span>
                <span className="glossary-def">A stock's unique short code. Apple = AAPL, Google = GOOGL.</span>
              </div>
              <div className="glossary-item">
                <span className="glossary-term">Cost basis</span>
                <span className="glossary-def">Total amount you invested. Shares multiplied by buy price.</span>
              </div>
              <div className="glossary-item">
                <span className="glossary-term">Unrealised P&L</span>
                <span className="glossary-def">Your paper profit or loss. How much you would make if you sold today.</span>
              </div>
              <div className="glossary-item">
                <span className="glossary-term">Return %</span>
                <span className="glossary-def">Your gain or loss as a percentage of what you originally invested.</span>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <h2>Add your first holding</h2>
          {error   && <p className="error">{error}</p>}
          {success && <p className="success">{success}</p>}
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
              min="0.0001"
              step="any"
              required
            />
            <input
              type="number"
              placeholder="Buy price (USD)"
              value={form.buy_price}
              onChange={e => setForm({...form, buy_price: e.target.value})}
              min="0.01"
              step="any"
              required
            />
            <input
              type="date"
              value={form.buy_date}
              onChange={e => setForm({...form, buy_date: e.target.value})}
              required
            />
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? 'Validating...' : 'Add holding'}
            </button>
          </form>
          <p style={{ fontSize: '0.75rem', color: '#9CA3AF', marginTop: 10 }}>
            Buy price should be entered in USD — all US stocks are priced in USD regardless of your display currency.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="panel">

      {/* Portfolio Summary Hero */}
      {portfolio && (
        <div className="summary-card">
          <h2>Portfolio summary</h2>
          <div className="summary-grid">
            <div>
              <span className="label">Total invested</span>
              <span className="value">{symbol}{fmt(portfolio.total_cost_basis, rate)}</span>
            </div>
            <div>
              <span className="label">Current value</span>
              <span className="value">{symbol}{fmt(portfolio.total_current_value, rate)}</span>
            </div>
            <div>
              <span className="label">Unrealised P&L</span>
              <span className={`value ${portfolio.is_gain ? 'green' : 'red'}`}>
                {portfolio.is_gain ? '+' : ''}{symbol}{fmt(portfolio.total_unrealised_pnl, rate)}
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
        {error   && <p className="error">{error}</p>}
        {success && <p className="success">{success}</p>}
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
            min="0.0001"
            step="any"
            required
          />
          <input
            type="number"
            placeholder="Buy price (USD)"
            value={form.buy_price}
            onChange={e => setForm({...form, buy_price: e.target.value})}
            min="0.01"
            step="any"
            required
          />
          <input
            type="date"
            value={form.buy_date}
            onChange={e => setForm({...form, buy_date: e.target.value})}
            required
          />
          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? 'Validating...' : 'Add holding'}
          </button>
        </form>
        <p style={{ fontSize: '0.75rem', color: '#9CA3AF', marginTop: 10 }}>
          Buy price should be entered in USD — all US stocks are priced in USD regardless of your display currency.
        </p>
      </div>

      {/* Holdings Table */}
      <div className="card">
        <div className="run-header">
          <div>
            <h2>Your holdings</h2>
            {lastUpdated && (
              <p style={{ fontSize: '0.75rem', color: '#9CA3AF', marginTop: 2 }}>
                Prices as of {lastUpdated.toLocaleTimeString('en-US', {
                  hour: '2-digit', minute: '2-digit', second: '2-digit'
                })} · Displaying in {currency}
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

        <p style={{ fontSize: '0.8rem', color: '#9CA3AF', marginBottom: 16 }}>
          Click any row to view 90-day price history
        </p>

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
              <React.Fragment key={h.ticker}>
                <tr
                  onClick={() => handleRowClick(h.ticker)}
                  style={{ cursor: 'pointer' }}
                >
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong>{h.ticker}</strong>
                      {h.num_lots > 1 && (
                        <span style={{
                          fontSize:     '0.7rem',
                          background:   '#F3F4F6',
                          color:        '#6B7280',
                          borderRadius: '999px',
                          padding:      '2px 7px',
                          fontWeight:   600
                        }}>
                          {h.num_lots} lots
                        </span>
                      )}
                      <span style={{
                        fontSize:    '0.65rem',
                        color:       '#9CA3AF',
                        marginLeft:  2,
                        transition:  'transform 0.2s',
                        display:     'inline-block',
                        transform:   expandedTicker === h.ticker
                          ? 'rotate(180deg)'
                          : 'rotate(0deg)'
                      }}>
                        ▼
                      </span>
                    </div>
                  </td>
                  <td>{h.quantity}</td>
                  <td>{symbol}{fmt(h.buy_price, rate)}</td>
                  <td>{symbol}{fmt(h.current_price, rate)}</td>
                  <td>{symbol}{fmt(h.cost_basis, rate)}</td>
                  <td>{symbol}{fmt(h.current_value, rate)}</td>
                  <td className={h.is_gain ? 'green' : 'red'}>
                    {h.is_gain ? '+' : ''}{symbol}{fmt(h.unrealised_pnl, rate)}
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
                  <tr>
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
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>

    </div>
  )
}