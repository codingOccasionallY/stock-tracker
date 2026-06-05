import { useState, useEffect } from 'react'
import Portfolio from './components/Portfolio'
import Alerts from './components/Alerts'
import { getExchangeRates } from './api'
import './App.css'

export default function App() {
  const [activeTab, setActiveTab]   = useState('portfolio')
  const [currency, setCurrency]     = useState('MYR')
  const [rates, setRates]           = useState({ USD: 1, SGD: 1.34, MYR: 4.72 })
  const [ratesFetched, setRatesFetched] = useState(false)

  // Fetch live exchange rates once on mount
  useEffect(() => {
    async function fetchRates() {
      try {
        const res = await getExchangeRates()
        setRates(res.data.rates)
        setRatesFetched(true)
      } catch (err) {
        console.error('Could not fetch exchange rates — using fallback')
        setRatesFetched(true)
      }
    }
    fetchRates()
  }, [])

  // Currency symbols for display
  const symbols = { USD: '$', SGD: 'S$', MYR: 'RM' }

  return (
    <div className="app">
      <header className="header">
        <div className="header-left">
          <h1>Stock Portfolio Tracker</h1>
          <p>Live prices via Yahoo Finance · {ratesFetched ? 'Live rates' : 'Loading rates...'}</p>
        </div>

        {/* Currency Toggle — top right of header */}
        <div className="currency-toggle">
          {['USD', 'SGD', 'MYR'].map(c => (
            <button
              key={c}
              className={`currency-btn ${currency === c ? 'active' : ''}`}
              onClick={() => setCurrency(c)}
            >
              {c}
            </button>
          ))}
        </div>
      </header>

      <nav className="tabs">
        <button
          className={activeTab === 'portfolio' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('portfolio')}
        >
          Portfolio & P&L
        </button>
        <button
          className={activeTab === 'alerts' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('alerts')}
        >
          Alerts
        </button>
      </nav>

      <main>
        {activeTab === 'portfolio'
          ? <Portfolio currency={currency} rates={rates} symbol={symbols[currency]} />
          : <Alerts />
        }
      </main>
    </div>
  )
}