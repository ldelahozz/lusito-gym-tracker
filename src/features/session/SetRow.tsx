import { useState } from 'react'
import { Check, Trash, Trophy } from 'lucide-react'
import { Button } from '@/core/ui/Button'
import { InfoTip } from '@/core/ui/InfoTip'
import { NumberField } from '@/core/ui/NumberField'
import { cn } from '@/core/ui/cn'
import { formatSetLine, formatSigned, formatWeight } from '@/core/logic/format'
import { RIR_VALUES, type SetType } from '@/core/model/types'

export type SetValues = {
  weightKg: number
  reps: number
  rir: number
}

/** Lo que se esta anotando. El RIR es null hasta que la persona lo elige. */
export type SetDraft = Omit<SetValues, 'rir'> & { rir: number | null }

type Props = {
  /** Numero que ve la persona: 1, 2, 3... dentro de su tipo. */
  position: number
  type: SetType
  logged: boolean
  open: boolean
  draft: SetDraft
  /** La misma serie de la vez pasada, si existe. */
  previous: SetValues | null
  /** Meta de la rutina para esta serie ("6-8 · RIR 2"). */
  targetText: string | null
  weightStep: number
  isRecord?: boolean
  onOpen: () => void
  onChange: (draft: SetDraft) => void
  onComplete: () => void
  onDelete: () => void
  /** Quitar esta serie sin registrar. Sin esto no se puede (es la unica). */
  onRemove?: () => void
}

/** "+2.5 kg", "+1 rep", "Igual": lo que cambio frente a la vez pasada. */
function deltaOf(draft: SetDraft, previous: SetValues | null): { text: string; up: boolean } | null {
  if (!previous) return null
  const weight = Math.round((draft.weightKg - previous.weightKg) * 100) / 100
  if (weight !== 0) return { text: `${formatSigned(weight)} kg`, up: weight > 0 }
  const reps = draft.reps - previous.reps
  if (reps !== 0) {
    return { text: `${formatSigned(reps)} ${Math.abs(reps) === 1 ? 'rep' : 'reps'}`, up: reps > 0 }
  }
  return { text: 'Igual', up: false }
}

const RIR_COLORS = ['#d495fa', '#bb93fd', '#a099ff', '#869fff', '#6fb0ff', '#62cdff'] as const

/** El RIR en palabras, para no tener que recordar que significa cada numero. */
function rirText(rir: number): string {
  if (rir === 0) return 'Ninguna, llegaste al límite'
  if (rir === 1) return 'Te quedaba 1 repetición'
  return `Te quedaban ${rir} repeticiones`
}

export function SetRow({
  position,
  type,
  logged,
  open,
  draft,
  previous,
  targetText,
  weightStep,
  isRecord,
  onOpen,
  onChange,
  onComplete,
  onDelete,
  onRemove,
}: Props) {
  const isWork = type === 'work'
  /** Falta decir cuantas mas podias: no se rellena solo, porque casi nadie corrige lo ya marcado. */
  const missingRir = isWork && draft.rir === null
  /** Tocaste guardar sin elegirlo: se señala donde falta. */
  const [asked, setAsked] = useState(false)

  if (!open) {
    const delta = logged ? deltaOf(draft, previous) : null
    return (
      <button
        type="button"
        data-tone={isRecord ? 'violeta' : isWork ? 'azul' : 'cielo'}
        onClick={onOpen}
        className={cn(
          // Hechas: renglon delgado y tranquilo. Pendientes: apenas un contorno.
          'w-full flex items-center gap-3 px-3 rounded-control text-left',
          'transition-[background-color,transform] duration-150 active:scale-[0.99]',
          logged ? 'min-h-13 py-1.5 surface-tint' : 'min-h-14 py-2 border border-line',
        )}
      >
        <span
          className={cn(
            'grid place-items-center size-8 shrink-0 rounded-full text-sm font-bold tabular-nums',
            logged ? 'surface-tone animate-pop' : 'surface-well text-muted',
          )}
        >
          {logged ? <Check size={15} strokeWidth={2.6} /> : position}
        </span>

        <span className="flex-1 min-w-0">
          <span className={cn('block text-body tabular-nums truncate', logged ? 'text-text font-semibold' : 'text-soft')}>
            {formatWeight(draft.weightKg)} kg &times; {draft.reps}
            {isWork && logged ? ` · RIR ${draft.rir}` : ''}
          </span>
          {!logged && targetText && (
            <span className="block text-sm text-muted truncate">Meta {targetText}</span>
          )}
        </span>

        {isRecord ? (
          <span className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-violet bg-violet-soft border border-violet-dim px-2 py-1 rounded-full">
            <Trophy size={13} />
            Récord
          </span>
        ) : (
          delta && (
            <span
              className={cn(
                'shrink-0 text-xs tabular-nums px-2 py-1 rounded-full whitespace-nowrap',
                delta.up ? 'bg-accent-soft text-accent-hi' : 'text-muted',
              )}
            >
              {delta.text}
            </span>
          )
        )}
      </button>
    )
  }

  return (
    <div
      data-tone={isWork ? 'azul' : 'cielo'}
      className="surface-active flex flex-col gap-3 p-4 rounded-card animate-rise"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <p className="font-display text-lg font-bold">
            {isWork ? 'Serie' : 'Calentamiento'} {position}
          </p>
          {targetText && (
            <span className="shrink-0 text-sm font-semibold text-tone-hi bg-tone-soft px-3 py-1 rounded-full">
              Meta {targetText}
            </span>
          )}
        </div>
        <p className="mt-0.5 text-sm text-soft tabular-nums">
          {previous ? `Vez pasada: ${formatSetLine(previous)}` : 'Primera vez con esta serie'}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <span className="font-semibold">¿Cuánto peso?</span>
        <NumberField
          large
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
        <span className="mt-1 font-semibold">¿Cuántas repeticiones hiciste?</span>
        <NumberField
          large
          live
          value={draft.reps}
          onChange={(reps) => onChange({ ...draft, reps })}
          min={0}
          max={100}
          ariaLabel="Repeticiones"
        />
      </div>

      {isWork && (
        <div className="flex flex-col gap-2" role="radiogroup" aria-label="RIR: repeticiones en reserva">
          <p className="flex items-center gap-2 font-semibold">
            ¿Cuántas más podías hacer?
            <InfoTip topic="rir" />
          </p>
          <div className={cn('flex gap-1.5 rounded-[15px]', missingRir && asked && 'ring-2 ring-tone ring-offset-4 ring-offset-[#182042]')}>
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
                    'flex-1 h-14 rounded-[13px] text-lg tabular-nums transition-[transform,background-color] duration-150 active:scale-95',
                    selected ? 'font-extrabold text-ink' : 'surface-well font-medium',
                  )}
                  // La escala va de orquidea (al limite) a cielo (facil): se lee sin contar.
                  style={selected ? { backgroundColor: RIR_COLORS[value] } : { color: RIR_COLORS[value] }}
                >
                  {value}
                </button>
              )
            })}
          </div>
          <p className={cn('text-sm', missingRir && asked ? 'font-semibold text-text' : 'text-soft')} aria-live="polite">
            {draft.rir === null ? 'Toca un número. 0 es que ya no salía otra.' : `${rirText(draft.rir)} (RIR ${draft.rir})`}
          </p>
        </div>
      )}

      {/* El boton dice justo lo que se va a anotar: se revisa sin buscar arriba. */}
      <Button
        variant={missingRir ? 'secondary' : 'primary'}
        size="xl"
        block
        onClick={missingRir ? () => setAsked(true) : onComplete}
        className="h-auto min-h-16 px-3 py-2"
      >
        {missingRir ? (
          <span>Falta: ¿cuántas más?</span>
        ) : (
          <>
            <Check size={23} strokeWidth={2.8} className="shrink-0" />
            <span className="tabular-nums">
              {logged ? 'Corregir a' : 'Guardar'} {formatWeight(draft.weightKg)} kg &times; {draft.reps}
            </span>
          </>
        )}
      </Button>

      {(logged || onRemove) && (
        <button
          type="button"
          onClick={logged ? onDelete : onRemove}
          className="-my-1 inline-flex h-11 items-center gap-1.5 self-center px-3 text-sm text-soft"
        >
          <Trash size={15} />
          {logged ? 'Borrar esta serie' : 'Hoy no hago esta serie'}
        </button>
      )}
    </div>
  )
}
