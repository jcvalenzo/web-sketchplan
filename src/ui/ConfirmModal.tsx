import { useRef } from 'react'
import { Dialog } from '@ark-ui/react/dialog'
import { Portal } from '@ark-ui/react/portal'

interface ConfirmModalProps {
  title: string
  message: string
  confirmLabel: string
  /** Texto de "Cancelar", si debe decir otra cosa. */
  cancelLabel?: string
  /** 'danger' (rojo) para acciones que borran; 'primary' para las demás. */
  tone?: 'danger' | 'primary'
  onConfirm: () => void
  onCancel: () => void
}

/**
 * Diálogo de confirmación (Ark UI): atrapa el foco, Escape o tocar fuera cancelan, y al cerrar el foco
 * vuelve a donde estaba. El foco empieza en "Cancelar".
 */
export function ConfirmModal(props: ConfirmModalProps) {
  const { title, message, confirmLabel, cancelLabel = 'Cancelar', tone = 'danger', onConfirm, onCancel } = props
  const cancelRef = useRef<HTMLButtonElement>(null)
  return (
    <Dialog.Root open onOpenChange={(d) => !d.open && onCancel()} initialFocusEl={() => cancelRef.current}>
      <Portal>
        <Dialog.Backdrop className="dialog-backdrop" />
        <Dialog.Positioner className="dialog-positioner">
          <Dialog.Content className="dialog">
            <Dialog.Title className="dialog-title">{title}</Dialog.Title>
            <Dialog.Description>{message}</Dialog.Description>
            <div className="dialog-actions">
              <button ref={cancelRef} type="button" className="btn" onClick={onCancel}>
                {cancelLabel}
              </button>
              <button type="button" className={`btn ${tone}`} onClick={onConfirm}>
                {confirmLabel}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}
