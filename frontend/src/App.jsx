import { useState } from 'react'
import Portfolio from './components/Portfolio'
import Alerts from './components/Alerts'
import './App.css'

export default function App() {
  const [activeTab, setActiveTab] = useState('portfolio')

  return (
    <div className="app">
      <header className="header">
        <h1>Stock Portfolio Tracker</h1>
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
      </header>

      <main className="main">
        {activeTab === 'portfolio' ? <Portfolio /> : <Alerts />}
      </main>
    </div>
  )
}