import type { ReactNode } from 'react'
import { setCircleMeasure, setOpeningWidth, setText } from '../domain/figures'
import type { EditResult } from '../domain/figures'
import type { Plan } from '../domain/plan'
import type { Selection } from '../domain/selection'
import type { DisplayUnit } from '../domain/units'
import { MeasurePanel } from './MeasurePanel'
import { TextPanel } from './TextPanel'

interface PropertiesPanelProps {
  plan: Plan
  selectedId: string | null
  group: Selection
  unit: DisplayUnit
  /** Cuántas veces se pidió editar la medida desde el lienzo; si es > 0 el campo recibe el foco. */
  measureEdit: number
  message: string | null
  isError: boolean
  /** Medida de un segmento (pasa por la revisión de escala y conflictos). */
  onSegmentMeasure: (segmentId: string, mm: number | undefined) => void
  /** Resultado de editar un círculo, una puerta o ventana, o un texto. */
  onEdit: (result: EditResult) => void
  /** Barra de acciones rápidas del segmento elegido, si hay. */
  actions?: ReactNode
}

/** Panel de propiedades: el formulario del elemento elegido, el resumen de la selección múltiple y los mensajes. */
export function PropertiesPanel(props: PropertiesPanelProps) {
  const { plan, selectedId, group, unit, measureEdit, onEdit } = props
  const segment = plan.segments.find((s) => s.id === selectedId)
  const circle = plan.circles.find((c) => c.id === selectedId)
  const opening = plan.openings.find((o) => o.id === selectedId)
  const text = plan.texts.find((t) => t.id === selectedId)
  // Ids que ya no existen (por deshacer o borrar) no se cuentan.
  const groupPoints = group.pointIds.filter((id) => plan.points.some((p) => p.id === id)).length
  const groupSegments = group.segmentIds.filter((id) => plan.segments.some((s) => s.id === id)).length
  const nothingSelected = !segment && !circle && !opening && !text && groupPoints <= 1

  return (
    <section className="panel props" aria-labelledby="props-title">
      <h2 id="props-title" className="panel-title">
        Propiedades
      </h2>
      {props.actions}
      {groupPoints > 1 && (
        <p className="hint">
          {groupPoints} vértices y {groupSegments} {groupSegments === 1 ? 'línea seleccionada' : 'líneas seleccionadas'}. Arrastra
          una para mover todo junto.
        </p>
      )}
      {nothingSelected && <p className="hint">Selecciona una línea, círculo, puerta, ventana o texto para editarlo.</p>}
      {segment && (
        <MeasurePanel
          key={`${segment.id}:${measureEdit}`}
          current={segment.measure}
          unit={unit}
          autoFocus={measureEdit > 0}
          onSave={(mm) => props.onSegmentMeasure(segment.id, mm)}
        />
      )}
      {circle && (
        <MeasurePanel
          key={circle.id}
          label="Radio"
          current={circle.measure}
          unit={unit}
          onSave={(mm) => onEdit(setCircleMeasure(plan, circle.id, mm))}
        />
      )}
      {opening && (
        <MeasurePanel
          key={opening.id}
          label="Ancho"
          removable={false}
          current={opening.width}
          unit={unit}
          onSave={(mm) => onEdit(setOpeningWidth(plan, opening.id, mm))}
        />
      )}
      {text && <TextPanel key={text.id} current={text.text} onSave={(value) => onEdit(setText(plan, text.id, value))} />}
      <div role="status">
        {props.message && <div className={props.isError ? 'message negative' : 'message info'}>{props.message}</div>}
      </div>
    </section>
  )
}
