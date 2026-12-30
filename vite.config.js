import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { PWA_MANIFEST } from './src/pwaManifest.ts'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // El registro lo hace la app (src/ui/UpdatePrompt.tsx), solo en producción, con aviso antes de actualizar.
      injectRegister: false,
      registerType: 'prompt',
      manifest: PWA_MANIFEST,
      includeAssets: ['icons/apple-touch-icon.png'],
      workbox: {
        // Solo se precachean los archivos de la app (también los trozos de exportación, para usarla sin conexión).
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        // Sin runtimeCaching: el service worker nunca guarda respuestas de red, por ejemplo de una API futura.
        // Una navegación a /api/ no recibe la app guardada en su lugar.
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
      },
      devOptions: { enabled: false },
    }),
  ],
  server: {
    port: 3000,
  },
  // three.js (vista 3D) queda en un archivo de ~570 kB que solo se descarga al entrar al modo 3D.
  build: { chunkSizeWarningLimit: 600 },
})
