import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, Check, FileDown, PencilRuler, SkipForward } from 'lucide-react'
import { parseMeasure } from '../domain/units'
import type { DisplayUnit, Unit } from '../domain/units'

interface MeasureWalkPanelProps {
  /** Segmento que se está midiendo, o null si ya no queda ninguno sin medida. */
  segmentId: string | null
  /** Medida actual del segmento en mm, si tiene (al volver con "Anterior"). */
  current?: number
  progress: { measured: number; total: number }
  unit: DisplayUnit
  message: string | null
  isError: boolean
  canExport: boolean
  /** Medida ya validada como número; la app la aplica y avanza solo si calza. */
  onSave: (mm: number) => void
  onSkip: () => void
  onPrevious: () => void
  onDraw: () => void
  onExport: () => void
}

/** Panel del modo Medir: un campo grande, unidad y botones para recorrer los muros. */
export function MeasureWalkPanel(props: MeasureWalkPanelProps) {
  const { segmentId, progress } = props
  // La unidad elegida se mantiene al pasar de un muro al siguiente.
  const [unit, setUnit] = useState<Unit>(props.unit === 'cm' ? 'cm' : 'm')
  const done = segmentId === null

  return (
    <section className="panel props walk" aria-labelledby="walk-title">
      <h2 id="walk-title" className="panel-title">
        Medir muros{' '}
        <span className="walk-progress">
          {progress.measured} de {progress.total} medidas
        </span>
      </h2>
      {done ? (
        <div className="walk-done">
          <p>
            <Check aria-hidden="true" /> {progress.total ? 'Todas las medidas ingresadas.' : 'No hay muros que medir.'} Puedes
            volver a Dibujar o exportar el plano.
          </p>
          <div className="walk-actions">
            <button type="button" className="btn big" onClick={props.onDraw}>
              <PencilRuler aria-hidden="true" /> Volver a Dibujar
            </button>
            <button type="button" className="btn big primary" onClick={props.onExport} disabled={!props.canExport}>
              <FileDown aria-hidden="true" /> Exportar
            </button>
          </div>
        </div>
      ) : (
        <WalkForm
          key={segmentId}
          current={props.current}
          unit={unit}
          onUnitChange={setUnit}
          onSave={props.onSave}
          onSkip={props.onSkip}
          onPrevious={props.onPrevious}
        />
      )}
      <div role="status">
        {props.message && <div className={props.isError ? 'message negative' : 'message info'}>{props.message}</div>}
      </div>
    </section>
  )
}

interface WalkFormProps {
  current?: number
  unit: Unit
  onUnitChange: (unit: Unit) => void
  onSave: (mm: number) => void
  onSkip: () => void
  onPrevious: () => void
}

/** Formulario de un muro: se vuelve a montar para cada muro (campo vacío o con su medida, y con el foco). */
function WalkForm({ current, unit, onUnitChange, onSave, onSkip, onPrevious }: WalkFormProps) {
  const id = useId()
  const [text, setText] = useState(current === undefined ? '' : String(current / (unit === 'cm' ? 10 : 1000)).replace('.', ','))
  const [error, setError] = useState<string | null>(null)

  // Enter en el campo envía el formulario: guarda y avanza.
  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const result = parseMeasure(text, unit)
    if (!result.ok) return setError(result.error)
    setError(null)
    onSave(result.mm)
  }

  return (
    <form className="walk-form" onSubmit={handleSubmit}>
      <div className={error ? 'field error' : 'field'}>
        <label htmlFor={id}>Medida del muro resaltado</label>
        <div className="walk-input">
          <input
            id={id}
            type="text"
            inputMode="decimal"
            maxLength={12}
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-invalid={error !== null}
            aria-describedby={error ? `${id}-error` : undefined}
            className="text-input big"
          />
          <select
            className="native-select big"
            value={unit}
            onChange={(e) => onUnitChange(e.target.value === 'cm' ? 'cm' : 'm')}
            aria-label="Unidad"
          >
            <option value="m">m</option>
            <option value="cm">cm</option>
          </select>
        </div>
      </div>
      <div className="walk-actions">
        <button type="button" className="btn big" onClick={onPrevious}>
          <ArrowLeft aria-hidden="true" /> Anterior
        </button>
        <button type="button" className="btn big" onClick={onSkip}>
          <SkipForward aria-hidden="true" /> Saltar
        </button>
        <button type="submit" className="btn big primary">
          <Check aria-hidden="true" /> Guardar y siguiente
        </button>
      </div>
      {error && (
        <div id={`${id}-error`} className="field-error" role="alert">
          {error}
        </div>
      )}
    </form>
  )
}
