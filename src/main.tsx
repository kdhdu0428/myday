import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { SessionGate } from './SessionGate'

const root = document.getElementById('root')!

// A restored document may contain UI rendered under an earlier session.
window.addEventListener('pagehide', event => {
  if (event.persisted) root.hidden = true
})
window.addEventListener('pageshow', event => {
  if (event.persisted) window.location.reload()
})

createRoot(root).render(
  <StrictMode>
    <SessionGate />
  </StrictMode>,
)
