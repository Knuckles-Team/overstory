import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { installCspNonce } from './lib/csp-nonce'
import App from './App.tsx'
import { loadConversation } from './components/ChatPanel'

installCspNonce()

// Where the conversation is the page, fetch its code at once, beside the first render.
if (/^\/(chat|workspace\/work)?\/?$/.test(window.location.pathname)) void loadConversation()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
