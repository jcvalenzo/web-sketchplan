import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { APP_NAME } from './appName'
import { App } from './ui/App'
// Solo los componentes de Fomantic UI que se usan (el paquete completo pesa 1,7 MB). Sin site.css: trae fuentes Lato de ~1 MB; la fuente sale del tema.
import 'fomantic-ui-css/components/reset.min.css'
import 'fomantic-ui-css/components/button.min.css'
import 'fomantic-ui-css/components/icon.min.css'
import 'fomantic-ui-css/components/input.min.css'
import 'fomantic-ui-css/components/dropdown.min.css'
import 'fomantic-ui-css/components/form.min.css'
import 'fomantic-ui-css/components/label.min.css'
import 'fomantic-ui-css/components/header.min.css'
import 'fomantic-ui-css/components/message.min.css'
import 'fomantic-ui-css/components/segment.min.css'
import 'fomantic-ui-css/components/dimmer.min.css'
import 'fomantic-ui-css/components/modal.min.css'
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
