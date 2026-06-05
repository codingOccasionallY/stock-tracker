import { useState, useEffect } from 'react'
import { getAlerts, addAlert, deleteAlert, runAlerts, resetAlert } from '../api'

export default function Alerts() {
  const [alerts, setAlerts]       = useState([])
  const [loading, setLoading]     = useState(true)
  const [running, setRunning]     = useState(false)
  const [runResult, setRunResult] = useState(null)
  const [error, setError]         = useState(null)

  const [form, setForm] = useState({ ticker: '', condition: '' })

  useEffect(() => { fetchAlerts() }, [])

  async function fetchAlerts() {
    try {
      setLoading(true)
      const res = await getAlerts()
      setAlerts(res.data.alerts)
    } catch (err) {
      setError('Failed to load alerts')
    } finally {
      setLoading(false)
    }
  }

  async function handleReset(id) {
    try {
      await resetAlert(id)
      fetchAlerts()
    } catch (err) {
      setError('Failed to reset alert')
    }
  }

  async function handleAdd(e) {
    e.preventDefault()
    try {
      await addAlert({
        ticker:    form.ticker.toUpperCase(),
        condition: form.condition
      })
      setForm({ ticker: '', condition: '' })
      fetchAlerts()
    } catch (err) {
      setError('Failed to create alert')
    }
  }

  async function handleDelete(id) {
    try {
      await deleteAlert(id)
      fetchAlerts()
    } catch (err) {
      setError('Failed to delete alert')
    }
  }

  async function handleRunAlerts() {
    try {
      setRunning(true)
      setRunResult(null)
      const res = await runAlerts()
      setRunResult(res.data)
      fetchAlerts()
    } catch (err) {
      setError('Failed to run alerts engine')
    } finally {
      setRunning(false)
    }
  }

  if (loading) return <div className="loading">Loading alerts...</div>

  const variables = [
    'current_price',
    'volume_ratio',
    'price_drop_pct',
    'price_gain_pct',
    'today_volume'
  ]

  return (
    <div className="panel">

      {/* Create Alert Form */}
      <div className="card">
        <h2>Create alert rule</h2>
        <div className="hint">
          <span style={{ marginRight: 6 }}>Available variables:</span>
          {variables.map((v, i) => (
            <span key={v}>
              <span className="chip">{v}</span>
              {i < variables.length - 1 ? ' ' : ''}
            </span>
          ))}
          <div style={{ marginTop: 10 }}>
            <span style={{ marginRight: 8 }}>Example:</span>
            <span className="condition-example">price_drop_pct &gt; 7 AND volume_ratio &gt; 2</span>
          </div>
        </div>
        <form onSubmit={handleAdd} className="form">
          <input
            placeholder="Ticker (e.g. AAPL)"
            value={form.ticker}
            onChange={e => setForm({...form, ticker: e.target.value})}
            required
          />
          <input
            placeholder="Condition (e.g. price_drop_pct > 5)"
            value={form.condition}
            onChange={e => setForm({...form, condition: e.target.value})}
            required
            className="condition-input"
          />
          <button type="submit" className="btn-primary">Create alert</button>
        </form>
      </div>

      {/* Run Engine */}
      <div className="card">
        <div className="run-header">
          <h2>Run alerts engine</h2>
          <button
            className="btn-primary"
            onClick={handleRunAlerts}
            disabled={running}
          >
            {running ? 'Running...' : '▶ Run now'}
          </button>
        </div>
        {runResult && (
          <div className="run-result">
            <p>{runResult.message}</p>
            {runResult.triggered?.map((t, i) => (
              <div key={i} className="triggered-rule">
                <span className="ticker-badge">{t.ticker}</span>
                <span style={{ fontSize: '0.875rem', color: '#163300' }}>{t.condition}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Alert Rules List */}
      <div className="card">
        <h2>Active alert rules</h2>
        {error && <p className="error">{error}</p>}
        {alerts.length === 0 ? (
          <p className="empty">No alert rules yet. Create one above.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Ticker</th>
                <th>Condition</th>
                <th>Status</th>
                <th>Last triggered</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {alerts.map(a => (
                <tr key={a.id}>
                  <td>{a.ticker}</td>
                  <td><code>{a.condition}</code></td>
                  <td>
                    <span className={a.is_active ? 'badge-active' : 'badge-inactive'}>
                      {a.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td style={{ color: '#6B7280', fontSize: '0.85rem' }}>
                    {a.triggered_at ? a.triggered_at.slice(0, 19) : '—'}
                  </td>
                  <td>
                    {a.triggered_at && (
                      <button
                        className="btn-delete"
                        style={{ marginRight: 6, borderColor: '#D1FAE5', color: '#163300' }}
                        onClick={() => handleReset(a.id)}
                      >
                        Reset
                      </button>
                    )}
                    <button
                      className="btn-delete"
                      onClick={() => handleDelete(a.id)}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

    </div>
  )
}