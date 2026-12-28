import { useEffect, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { cn } from './cn'

type Props = {
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  suffix?: string
  /** Cuantos decimales mostrar (el peso usa 1, las repeticiones 0). */
  decimals?: number
  className?: string
  ariaLabel?: string
  /** Version mas baja, para pantallas de configuracion donde hay muchos campos. */
  compact?: boolean
  /** Numeros grandes, para leerlos de un vistazo mientras entrenas. */
  large?: boolean
  /** Sin caja alrededor y con botones redondos: solo el numero. */
  bare?: boolean
  /**
   * El valor cambia con cada tecla, sin esperar a salir del campo. Para numeros
   * que se guardan con un boton: asi nunca se guarda el anterior.
   */
  live?: boolean
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

/**
 * Control de numero con botones grandes de mas y menos.
 * Tambien se puede tocar el numero para escribirlo con el teclado.
 */
export function NumberField({
  value,
  onChange,
  min = 0,
  max = 999,
  step = 1,
  suffix,
  decimals = 0,
  className,
  ariaLabel,
  compact,
  large,
  bare,
  live,
}: Props) {
  const [text, setText] = useState(() => value.toFixed(decimals))
  const [editing, setEditing] = useState(false)
  /** Cada toque de + o - hace que el numero entre desde abajo o desde arriba. */
  const [tick, setTick] = useState({ count: 0, direction: 1 })

  useEffect(() => {
    if (!editing) setText(decimals > 0 ? String(round(value, decimals)) : String(value))
  }, [value, decimals, editing])

  const commit = (raw: string) => {
    // Campo vacio: se queda el numero que habia, no un cero.
    if (raw.trim() === '') {
      setText(String(round(value, decimals)))
      setEditing(false)
      return
    }
    const parsed = Number(raw.replace(',', '.'))
    if (Number.isFinite(parsed)) {
      onChange(round(Math.min(max, Math.max(min, parsed)), decimals))
    }
    setEditing(false)
  }

  const bump = (direction: 1 | -1) => {
    onChange(round(Math.min(max, Math.max(min, value + direction * step)), decimals))
    setTick((current) => ({ count: current.count + 1, direction }))
  }

  // Los botones se angostan un poco si falta espacio, pero el numero siempre se ve completo.
  const buttonClass = cn(
    'surface-key grid place-items-center text-muted hover:text-text',
    bare ? 'shrink-0 rounded-full' : 'shrink min-w-8 rounded-[10px]',
    'transition-transform duration-100 active:scale-90',
    'disabled:opacity-30 disabled:pointer-events-none',
    compact ? 'h-10 w-10' : bare ? 'size-15 [@media(max-height:720px)]:size-12 text-accent-hi' : large ? 'h-[66px] w-[70px] text-accent-hi' : 'h-11 w-11',
  )
  const iconSize = compact ? 15 : large ? 30 : 18

  return (
    <div
      className={cn(
        'flex items-center gap-1',
        !bare && 'surface-well rounded-control',
        !bare && (compact ? 'p-1' : 'p-1.5'),
        className,
      )}
    >
      <button
        type="button"
        onClick={() => bump(-1)}
        disabled={value <= min}
        aria-label="Restar"
        className={buttonClass}
      >
        <Minus size={iconSize} />
      </button>

      {/* Tocar cualquier parte del centro abre el teclado; numero y unidad van juntos al centro. */}
      <label className="flex-1 flex items-baseline justify-center gap-1 min-w-min cursor-text">
        <span
          key={tick.count}
          className={cn('inline-flex', tick.count > 0 && 'animate-num-tick')}
          style={{ '--dir': tick.direction } as React.CSSProperties}
        >
          <input
            value={text}
            aria-label={ariaLabel}
            inputMode="decimal"
            style={{ width: `${Math.max(text.length, 1) + 0.5}ch` }}
            onFocus={(event) => {
              setEditing(true)
              event.currentTarget.select()
            }}
            onChange={(event) => {
              const raw = event.target.value
              setText(raw)
              const parsed = Number(raw.replace(',', '.'))
              if (live && raw.trim() !== '' && Number.isFinite(parsed)) {
                onChange(round(Math.min(max, Math.max(min, parsed)), decimals))
              }
            }}
            onBlur={(event) => commit(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
            }}
            className={cn(
              'min-w-0 bg-transparent text-center tabular-nums outline-none',
              compact && 'text-body font-medium',
              !compact && !large && 'text-lg font-semibold',
              large && 'font-display leading-none font-bold tracking-tight',
              // Con numeros largos (102.5) cede la letra, no los botones.
              large && (bare ? 'text-[42px] [@media(max-height:720px)]:text-[34px]' : text.length > 4 ? 'text-[28px]' : 'text-[36px]'),
            )}
          />
        </span>
        {suffix && (
          <span className={cn('shrink-0 pr-1 text-muted', large ? 'text-base' : 'text-xs')}>
            {suffix}
          </span>
        )}
      </label>

      <button
        type="button"
        onClick={() => bump(1)}
        disabled={value >= max}
        aria-label="Sumar"
        className={buttonClass}
      >
        <Plus size={iconSize} />
      </button>
    </div>
  )
}
