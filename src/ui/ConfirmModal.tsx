import type { KeyboardEvent } from 'react'

interface ConfirmModalProps {
  title: string
  message: string
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
}

/** Modal de confirmación (estilo Fomantic, sin su JavaScript). Escape cancela; el foco empieza en "Cancelar". */
export function ConfirmModal({ title, message, confirmLabel, onConfirm, onCancel }: ConfirmModalProps) {
  function handleKey(e: KeyboardEvent) {
    if (e.key === 'Escape') onCancel()
  }

  return (
    <div className="ui page dimmer modals visible active" onKeyDown={handleKey}>
      <div className="ui tiny modal visible active" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-describedby="modal-message">
        <h2 className="header" id="modal-title">
          {title}
        </h2>
        <div className="content">
          <p id="modal-message">{message}</p>
        </div>
        <div className="actions">
          <button type="button" className="ui button" onClick={onCancel} autoFocus>
            Cancelar
          </button>
          <button type="button" className="ui negative button" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
