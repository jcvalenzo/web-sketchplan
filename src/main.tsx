import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { APP_NAME } from './appName'
import { App } from './ui/App'
import './ui/theme.css'
import './ui/styles.css'

document.title = APP_NAME

const root = document.getElementById('app')
if (!root) throw new Error('No se encontró el elemento #app')
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
