import { useRegisterSW } from 'virtual:pwa-register/react'

/**
 * Registra el service worker (solo se carga en producción, ver main.tsx) y avisa cuando hay una versión nueva.
 * La app nueva se activa al recargar, así no cambia en medio de un trabajo.
 */
export default function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()
  if (!needRefresh) return null
  return (
    <div className="update-prompt" role="status">
      <span>Hay una versión nueva de la app.</span>
      <button type="button" className="btn primary" onClick={() => void updateServiceWorker(true)}>
        Recargar
      </button>
      <button type="button" className="btn" onClick={() => setNeedRefresh(false)}>
        Más tarde
      </button>
    </div>
  )
}
