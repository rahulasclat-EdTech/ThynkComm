import React from 'react'
import ReactDOM from 'react-dom/client'
import { boot } from './cloudSync'

// Pull the latest cloud settings into this browser BEFORE the app loads
// (the app reads templates, theme, accounts, etc. when it starts).
// Dynamic import keeps App from evaluating until the data is in place.
boot()
  .catch(() => {})
  .then(() => import('./App.jsx'))
  .then(({ default: App }) => {
    ReactDOM.createRoot(document.getElementById('root')).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    )
  })
