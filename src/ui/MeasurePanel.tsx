import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { parseMeasure } from '../domain/units'
import type { DisplayUnit, Unit } from '../domain/units'

interface MeasurePanelProps {
  /** Medida actual en mm, si tiene. */
  current?: number
  /** Unidad elegida para el plano; define la unidad inicial del campo. */
  unit: DisplayUnit
  /** Nombre del campo: "Medida", "Radio" o "Ancho". */
  label?: string
  /** Si se puede quitar la medida (el ancho de una puerta o ventana no). */
  removable?: boolean
  /** Poner el foco en el campo al aparecer (cuando se pidió editar la medida). */
  autoFocus?: boolean
  onSave: (mm: number | undefined) => void
}

export function MeasurePanel({ current, unit: planUnit, label = 'Medida', removable = true, autoFocus = false, onSave }: MeasurePanelProps) {
  const id = useId()
  const [unit, setUnit] = useState<Unit>(planUnit === 'cm' ? 'cm' : 'm')
  const [text, setText] = useState(current === undefined ? '' : String(current / (unit === 'cm' ? 10 : 1000)).replace('.', ','))
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const result = parseMeasure(text, unit)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setError(null)
    onSave(result.mm)
  }

  return (
    <form className="ui form prop-form" onSubmit={handleSubmit}>
      <div className={error ? 'field error' : 'field'}>
        <label htmlFor={id}>{label}</label>
        <div className="ui input">
          <input
            id={id}
            type="text"
            inputMode="decimal"
            maxLength={12}
            autoFocus={autoFocus}
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-invalid={error !== null}
            aria-describedby={error ? `${id}-error` : undefined}
          />
        </div>
      </div>
      <select className="ui compact selection dropdown" value={unit} onChange={(e) => setUnit(e.target.value === 'cm' ? 'cm' : 'm')} aria-label="Unidad">
        <option value="m">m</option>
        <option value="cm">cm</option>
      </select>
      <button type="submit" className="ui primary button">
        Guardar
      </button>
      {removable && current !== undefined && (
        <button type="button" className="ui basic button" onClick={() => onSave(undefined)}>
          Quitar medida
        </button>
      )}
      {error && (
        <div id={`${id}-error`} className="ui basic red label" role="alert">
          {error}
        </div>
      )}
    </form>
  )
}
