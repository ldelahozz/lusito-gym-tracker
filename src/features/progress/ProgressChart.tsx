import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

/** Colores de la paleta de la app: nada claro, un solo acento. */
const ACCENT = '#5b9bff'
const LINE = '#2a3459'
const MUTED = '#96a3c6'
const CANVAS = '#0b0f1e'

export type ChartPoint = {
  key: string
  /** Fecha corta que va en el eje: "15 sep". */
  label: string
  value: number
}

function TooltipBox({
  active,
  payload,
  label,
  format,
  title,
}: {
  active?: boolean
  // Recharts entrega estos datos sin un tipo estrecho; aqui se validan a mano.
  payload?: ReadonlyArray<{ value?: unknown }>
  label?: unknown
  format: (value: number) => string
  title: string
}) {
  if (!active || !payload || payload.length === 0) return null
  const raw = payload[0]?.value
  const value = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(value)) return null

  return (
    <div className="rounded-control surface-sheet px-3 py-2">
      <p className="text-xs text-muted">{String(label ?? '')}</p>
      <p className="text-sm">
        <span className="text-muted">{title}: </span>
        <span className="font-semibold tabular-nums">{format(value)}</span>
      </p>
    </div>
  )
}

/** Una linea con un punto por sesion. */
export function ProgressChart({
  title,
  points,
  format,
}: {
  title: string
  points: ChartPoint[]
  format: (value: number) => string
}) {
  if (points.length < 2) {
    return (
      <div className="h-[210px] grid place-items-center text-center px-6">
        <p className="text-sm text-muted">
          La gráfica aparece a partir de la segunda vez que hagas este ejercicio.
        </p>
      </div>
    )
  }

  const axis = {
    stroke: MUTED,
    tick: { fill: MUTED, fontSize: 12 },
    tickLine: false,
    axisLine: false,
  } as const

  return (
    <div className="h-[210px] -ml-2">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="progress-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={ACCENT} stopOpacity={0.4} />
              <stop offset="100%" stopColor={ACCENT} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={LINE} vertical={false} />
          <XAxis dataKey="label" {...axis} minTickGap={20} />
          {/* Marcas enteras en el eje (60, 61, 62); el globo sigue mostrando el valor exacto. */}
          <YAxis
            {...axis}
            width={44}
            tickFormatter={format}
            domain={['auto', 'auto']}
            allowDecimals={false}
          />
          <Tooltip
            cursor={{ stroke: LINE }}
            content={(props) => <TooltipBox {...props} format={format} title={title} />}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke={ACCENT}
            strokeWidth={2.5}
            fill="url(#progress-area)"
            fillOpacity={1}
            dot={points.length > 12 ? false : { r: 3, fill: ACCENT, fillOpacity: 1, strokeWidth: 0 }}
            // El aro del punto activo va del color del fondo: nada blanco en pantalla.
            activeDot={{ r: 5, fill: ACCENT, stroke: CANVAS, strokeWidth: 2 }}
            // Sin animacion de entrada: con ella la linea a veces no se dibuja.
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
