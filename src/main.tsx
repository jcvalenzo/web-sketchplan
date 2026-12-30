import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { APP_NAME } from './appName'
import { App } from './ui/App'
import './ui/theme.css'
import './ui/styles.css'

document.title = APP_NAME

// El service worker (app instalable y sin conexión) solo en producción; su código va en un archivo aparte.
const UpdatePrompt = import.meta.env.PROD ? lazy(() => import('./ui/UpdatePrompt')) : null

const root = document.getElementById('app')
if (!root) throw new Error('No se encontró el elemento #app')
createRoot(root).render(
  <StrictMode>
    <App />
    {UpdatePrompt && (
      <Suspense fallback={null}>
        <UpdatePrompt />
      </Suspense>
    )}
  </StrictMode>,
)
