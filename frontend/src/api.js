// api.js — Central place for all API calls to the FastAPI backend
// Same pattern as having a single api.js or services file in your Node projects

import axios from 'axios'

const api = axios.create({
  baseURL: 'http://localhost:8000',
  headers: { 'Content-Type': 'application/json' }
})

// Holdings
export const getHoldings        = ()           => api.get('/holdings/')
export const addHolding         = (data)       => api.post('/holdings/', data)
export const deleteHolding      = (id)         => api.delete(`/holdings/${id}`)
export const getHoldingHistory  = (ticker, period = '90d') =>
  api.get(`/holdings/${ticker}/history`, { params: { period } })
export const getExchangeRates   = ()           => api.get('/holdings/exchange-rates')

// Alerts
export const getAlerts   = ()     => api.get('/alerts/')
export const addAlert    = (data) => api.post('/alerts/', data)
export const deleteAlert = (id)   => api.delete(`/alerts/${id}`)
export const resetAlert  = (id)   => api.post(`/alerts/${id}/reset`)
export const runAlerts   = ()     => api.post('/alerts/run')