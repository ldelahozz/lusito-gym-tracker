import { useEffect, useRef } from 'react'
import { InfoTip } from '@/core/ui/InfoTip'
import { NumberField } from '@/core/ui/NumberField'
import { cn } from '@/core/ui/cn'
import { formatSetLine } from '@/core/logic/format'
import { RIR_VALUES } from '@/core/model/types'
import type { Row, SetDraft } from './session-types'

/** De orquidea (al limite) a cielo (facil): se lee sin contar. */
const RIR_COLORS = ['#d495fa', '#bb93fd', '#a099ff', '#869fff', '#6fb0ff', '#62cdff'] as const

/** El RIR en palabras, para no tener que recordar que significa cada numero. */
function rirText(rir: number): string {
  if (rir === 0) return 'Ninguna, llegaste al límite'
  if (rir === 1) return 'Te quedaba 1 repetición'
  return `Te quedaban ${rir} repeticiones`
}

type Props = {
  row: Row
  draft: SetDraft
  weightStep: number
  /** Tocaste guardar sin decir cuantas mas podias: se señala. */
  asked: boolean
  onChange: (draft: SetDraft) => void
  onDelete: () => void
  onSkipWarmup: () => void
}

/** Una sola serie: peso, repeticiones y cuantas mas podias. El boton de guardar va fijo abajo. */
export function SetEditor({ row, draft, weightStep, asked, onChange, onDelete, onSkipWarmup }: Props) {
  const work = row.type === 'work'
  const missing = work && draft.rir === null
  const effort = useRef<HTMLDivElement>(null)
  // En pantallas chicas o con letra grande, la pregunta puede quedar fuera de la vista.
  useEffect(() => {
    if (asked) effort.current?.scrollIntoView({ block: 'center' })
  }, [asked])
  const link = 'self-center h-11 px-3 text-sm text-soft underline underline-offset-4 decoration-line'

  return (
    <div data-tone={work ? 'azul' : 'cielo'} className="flex flex-col gap-1.5">
      <p className="text-sm text-muted tabular-nums">
        {row.previous ? `Vez pasada: ${formatSetLine(row.previous)}` : 'Primera vez con esta serie'}
      </p>
      <NumberField
        large
        bare
        live
        value={draft.weightKg}
        onChange={(weightKg) => onChange({ ...draft, weightKg })}
        min={0}
        max={500}
        step={weightStep}
        decimals={2}
        suffix="kg"
        ariaLabel="Peso en kilos"
      />
      <NumberField
        large
        bare
        live
        value={draft.reps}
        onChange={(reps) => onChange({ ...draft, reps })}
        min={0}
        max={100}
        suffix="reps"
        ariaLabel="Repeticiones"
      />

      {work && (
        <div ref={effort} role="radiogroup" aria-label="RIR: repeticiones en reserva" className="mt-1">
          <p className="flex items-center gap-2 text-body font-semibold">
            ¿Cuántas más podías hacer?
            <InfoTip topic="rir" />
          </p>
          <div className="-mx-1 mt-1.5 flex justify-between">
            {RIR_VALUES.map((value) => {
              const selected = draft.rir === value
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={`RIR ${value}`}
                  onClick={() => onChange({ ...draft, rir: value })}
                  className={cn(
                    'grid size-12 [@media(max-height:720px)]:size-11 place-items-center rounded-full text-lg tabular-nums transition-transform duration-100 active:scale-90',
                    selected ? 'font-extrabold text-ink' : 'bg-surface font-medium',
                    missing && asked && 'ring-2 ring-tone',
                  )}
                  style={selected ? { backgroundColor: RIR_COLORS[value] } : { color: RIR_COLORS[value] }}
                >
                  {value}
                </button>
              )
            })}
          </div>
          <p className={cn('mt-1.5 text-sm', missing && asked ? 'font-semibold text-text' : 'text-muted')} aria-live="polite">
            {draft.rir === null ? 'Toca un número. 0 es que ya no salía otra.' : rirText(draft.rir)}
          </p>
        </div>
      )}

      {row.log ? (
        <button type="button" onClick={onDelete} className={link}>
          Borrar esta serie
        </button>
      ) : (
        !work && (
          <button type="button" onClick={onSkipWarmup} className={link}>
            Saltar calentamiento
          </button>
        )
      )}
    </div>
  )
}
