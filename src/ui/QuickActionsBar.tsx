import { Lock, LockOpen, MoveHorizontal, MoveVertical, Scissors, Spline, Trash2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { isLocked } from '../domain/plan'
import type { Segment } from '../domain/plan'
import { ALL_QUICK_ACTIONS, QUICK_ACTION_KEYS } from '../domain/segmentActions'
import type { QuickAction } from '../domain/segmentActions'

interface QuickActionsBarProps {
  segment: Segment
  onAction: (action: QuickAction) => void
}

/** Barra de acciones del segmento seleccionado (modo Dibujar): botones táctiles con ícono, nombre y atajo. */
export function QuickActionsBar({ segment, onAction }: QuickActionsBarProps) {
  const locked = isLocked(segment)
  const info: Record<QuickAction, { icon: LucideIcon; label: string; disabled?: boolean; note?: string }> = {
    horizontal: { icon: MoveHorizontal, label: 'Hacer horizontal' },
    vertical: { icon: MoveVertical, label: 'Hacer vertical' },
    split: { icon: Scissors, label: 'Dividir' },
    curve: { icon: Spline, label: 'Curvar', disabled: true, note: 'próximamente' },
    lock: locked
      ? { icon: Lock, label: 'Desbloquear medida' }
      : {
          icon: LockOpen,
          label: 'Bloquear medida',
          disabled: segment.measure === undefined,
          note: segment.measure === undefined ? 'sin medida' : undefined,
        },
    delete: { icon: Trash2, label: 'Eliminar' },
  }
  return (
    <div className="quick-actions" role="toolbar" aria-label="Acciones del segmento">
      {ALL_QUICK_ACTIONS.map((id) => {
        const { icon: Icon, label, disabled, note } = info[id]
        const key = QUICK_ACTION_KEYS[id]
        return (
          <button
            key={id}
            type="button"
            className={id === 'delete' ? 'btn quick delete' : 'btn quick'}
            disabled={disabled}
            aria-keyshortcuts={key ? key.replace('Supr', 'Delete') : undefined}
            title={key ? `${label} (${key})` : note ? `${label} (${note})` : label}
            onClick={() => onAction(id)}
          >
            <Icon aria-hidden="true" />
            <span>{label}</span>
            {note ? <span className="soon">{note}</span> : key && <kbd>{key}</kbd>}
          </button>
        )
      })}
    </div>
  )
}
