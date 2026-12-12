// Controles compartidos sobre Ark UI (sin estilos propios: el aspecto sale de theme.css y styles.css).
import { useEffect, useMemo, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { Portal } from '@ark-ui/react/portal'
import { Select, createListCollection } from '@ark-ui/react/select'
import { Switch } from '@ark-ui/react/switch'
import { Tooltip } from '@ark-ui/react/tooltip'
import { Check, ChevronDown } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

/** Etiqueta flotante al pasar el puntero o enfocar con el teclado. El elemento hijo debe tener su propio nombre accesible. */
export function Hint({ label, children }: { label: string; children: ReactElement }) {
  return (
    <Tooltip.Root openDelay={400} closeDelay={0} positioning={{ placement: 'bottom' }}>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Portal>
        <Tooltip.Positioner>
          <Tooltip.Content className="tooltip">{label}</Tooltip.Content>
        </Tooltip.Positioner>
      </Portal>
    </Tooltip.Root>
  )
}

interface IconButtonProps {
  icon: LucideIcon
  label: string
  /** Nombre accesible y del tooltip, si debe decir más que `label`. */
  description?: string
  onClick?: () => void
  disabled?: boolean
  className?: string
  /** Contenido extra después del nombre (p. ej. "Próximamente"). */
  children?: ReactNode
}

/** Botón con ícono y nombre; en pantallas angostas solo se ve el ícono y el nombre queda en aria-label y en el tooltip. */
export function IconButton({ icon: Icon, label, description = label, onClick, disabled, className, children }: IconButtonProps) {
  return (
    <Hint label={description}>
      <button
        type="button"
        className={className ? `btn ${className}` : 'btn'}
        aria-label={description}
        onClick={onClick}
        disabled={disabled}
      >
        <Icon aria-hidden="true" /> <span className="btn-text">{label}</span>
        {children}
      </button>
    </Hint>
  )
}

interface BarSwitchProps {
  icon: LucideIcon
  label: string
  checked: boolean
  /** Tecla que lo alterna, si tiene. */
  shortcut?: string
  onChange: (checked: boolean) => void
}

/** Interruptor: el estado se ve por la posición de la perilla, no solo por el color. */
export function BarSwitch({ icon: Icon, label, checked, shortcut, onChange }: BarSwitchProps) {
  return (
    <Hint label={shortcut ? `${label} (${shortcut})` : label}>
      <Switch.Root className="switch" checked={checked} onCheckedChange={(d) => onChange(d.checked)}>
        <Switch.HiddenInput role="switch" aria-keyshortcuts={shortcut} />
        <Switch.Control className="switch-control">
          <Switch.Thumb className="switch-thumb" />
        </Switch.Control>
        <Icon aria-hidden="true" />
        <Switch.Label className="switch-label btn-text">{label}</Switch.Label>
      </Switch.Root>
    </Hint>
  )
}

export interface Option<T extends string> {
  value: T
  label: string
}

interface OptionSelectProps<T extends string> {
  label: string
  options: ReadonlyArray<Option<T>>
  value: T
  onChange: (value: T) => void
}

/** Lista desplegable de una opción. El nombre (`label`) queda para lectores de pantalla. */
export function OptionSelect<T extends string>({ label, options, value, onChange }: OptionSelectProps<T>) {
  const collection = useMemo(() => createListCollection({ items: [...options] }), [options])
  return (
    <Select.Root
      className="select"
      collection={collection}
      value={[value]}
      deselectable={false}
      positioning={{ sameWidth: true }}
      onValueChange={(d) => {
        const picked = options.find((o) => o.value === d.value[0])
        if (picked) onChange(picked.value)
      }}
    >
      <Select.Label className="sr-only">{label}</Select.Label>
      <Select.Control>
        <Select.Trigger className="btn select-trigger">
          <Select.ValueText />
          <Select.Indicator className="select-indicator">
            <ChevronDown aria-hidden="true" />
          </Select.Indicator>
        </Select.Trigger>
      </Select.Control>
      <Portal>
        <Select.Positioner>
          <Select.Content className="menu">
            {options.map((o) => (
              <Select.Item key={o.value} item={o} className="menu-item">
                <Select.ItemText>{o.label}</Select.ItemText>
                <Select.ItemIndicator>
                  <Check aria-hidden="true" />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Content>
        </Select.Positioner>
      </Portal>
      <Select.HiddenSelect />
    </Select.Root>
  )
}

/** true mientras la consulta de medios se cumpla (false si el entorno no la soporta, p. ej. en pruebas). */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => typeof window.matchMedia === 'function' && window.matchMedia(query).matches)
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const mql = window.matchMedia(query)
    const update = () => setMatches(mql.matches)
    update()
    mql.addEventListener('change', update)
    return () => mql.removeEventListener('change', update)
  }, [query])
  return matches
}
