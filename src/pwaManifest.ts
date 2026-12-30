// Manifiesto de la app instalable (PWA). Lo usa vite.config.js; está aquí para poder probarlo.
import type { ManifestOptions } from 'vite-plugin-pwa'
import { APP_NAME } from './appName.ts'

/** Color de fondo del tema oscuro (--color-bg en theme.css): pantalla de inicio y barra del sistema. */
export const PWA_BACKGROUND = '#0a1020'

export const PWA_MANIFEST: Partial<ManifestOptions> = {
  name: APP_NAME,
  short_name: APP_NAME,
  description: 'Croquis de planos con medidas, para trabajar en obra con tablet y lápiz, también sin conexión.',
  lang: 'es',
  dir: 'ltr',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  orientation: 'any',
  background_color: PWA_BACKGROUND,
  theme_color: PWA_BACKGROUND,
  icons: [
    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml' },
  ],
}
