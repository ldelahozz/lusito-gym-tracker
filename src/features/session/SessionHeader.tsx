import { ChevronDown, Pause, Play, Timer } from 'lucide-react'
import { SyncIndicator } from '@/app/SyncIndicator'
import { cn } from '@/core/ui/cn'
import { formatDuration } from '@/core/logic/format'
import { remainingMs } from '@/core/logic/restTimer'
import type { ActiveSessionState } from './session-state'

/** Arriba: en que ejercicio vas, el tiempo, y una rayita por ejercicio. */
export function SessionHeader({ flow, onOpenList }: { flow: ActiveSessionState; onOpenList: () => void }) {
  const { segments, restTimer, resting, showRest, paused, now } = flow
  return (
    <header className="sticky top-0 z-20 bg-canvas pt-safe">
      <div className="mx-auto flex h-13 max-w-xl items-center gap-2 px-4">
        <button
          type="button"
          onClick={onOpenList}
          aria-label="Ver todos los ejercicios de hoy"
          className="flex h-11 min-w-0 flex-1 items-center gap-1.5 text-left active:opacity-70"
        >
          <span className="truncate text-sm text-soft">
            <span className="font-semibold text-text">{flow.routineName}</span>
            {segments.length > 0 && `, ${flow.exerciseIndex + 1} de ${segments.length}`}
          </span>
          <ChevronDown size={16} className="shrink-0 text-muted" />
        </button>

        {/* Si abriste una serie en pleno descanso, el tiempo que falta se ve aqui. */}
        {restTimer && !showRest ? (
          <button
            type="button"
            onClick={() => resting && flow.backToRest()}
            aria-label={
              resting
                ? `Descanso: quedan ${formatDuration(remainingMs(restTimer, now))}. Volver al descanso`
                : 'Descanso terminado'
            }
            className="flex h-11 items-center gap-1.5 px-2 text-body font-semibold tabular-nums text-accent-hi"
          >
            <Timer size={16} />
            {resting ? formatDuration(remainingMs(restTimer, now)) : '¡A la siguiente!'}
          </button>
        ) : (
          <button
            type="button"
            onClick={flow.togglePause}
            aria-label={paused ? 'Reanudar cronómetro' : 'Pausar cronómetro'}
            className={cn(
              'flex h-11 items-center gap-1.5 px-2 text-sm tabular-nums',
              paused ? 'font-semibold text-accent-hi' : 'text-soft',
            )}
          >
            {paused ? <Play size={14} /> : <Pause size={14} className="text-muted" />}
            {formatDuration(flow.elapsed)}
          </button>
        )}
        <SyncIndicator />
      </div>

      {segments.length > 1 && (
        <div className="mx-auto flex max-w-xl gap-1.5 px-4" aria-label="Avance de la sesión">
          {segments.map((segment, index) => (
            <button
              key={segment.id}
              type="button"
              onClick={() => flow.goToExercise(index)}
              aria-label={`Ir a ${segment.name}`}
              aria-current={segment.current ? 'step' : undefined}
              className="flex h-6 flex-1 items-center"
            >
              <span
                className={cn(
                  'w-full rounded-full transition-[background-color,height] duration-300',
                  segment.current ? 'h-1.5' : 'h-1',
                  segment.status === 'done'
                    ? 'bg-accent'
                    : segment.status === 'skipped'
                      ? 'bg-muted/40'
                      : segment.current
                        ? 'bg-accent-hi/60'
                        : segment.status === 'partial'
                          ? 'bg-accent/45'
                          : 'bg-elevated',
                )}
              />
            </button>
          ))}
        </div>
      )}
    </header>
  )
}
