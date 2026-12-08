import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/index.css'
import App from './App'

// A tab may outlive a Pages deployment and request a removed, hashed route chunk.
// Reload once per minute at most so users recover without creating a reload loop.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault()
  try {
    const key = 'medora:chunk-reload-at'
    const previous = Number(sessionStorage.getItem(key) ?? 0)
    if (Date.now() - previous < 60_000) return
    sessionStorage.setItem(key, String(Date.now()))
  } catch {
    // Storage may be disabled; avoid repeatedly reloading in this tab.
    return
  }
  window.location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => {
      // The app remains fully usable online if offline support cannot be installed.
    })
  })
}
