import { PictureInPicture2 } from 'lucide-react'
import { Button } from '@/core/ui/Button'
import { formatDuration } from '@/core/logic/format'
import { REST_ADJUST_SECONDS, remainingMs, restProgress, type RestTimer } from '@/core/logic/restTimer'

type Props = {
  timer: RestTimer
  now: number
  /** Lo que sigue: "Serie 3 · 82.5 kg × 6" o el siguiente ejercicio. */
  nextUp: string
  onAdjust: (deltaSeconds: number) => void
  /** Abre el temporizador flotante; sin esto (dispositivo sin soporte) no hay boton. */
  onFloat?: () => void
}

/**
 * El descanso ocupa el lugar de la serie: nada flota encima ni tapa botones.
 * Se calcula con la hora de fin, asi que sigue correcto tras bloquear el celular.
 */
export function RestPanel({ timer, now, nextUp, onAdjust, onFloat }: Props) {
  return (
    <div role="timer" aria-live="off" className="flex flex-col items-center gap-3 py-2 text-center">
      <p className="text-body text-soft">Descansa</p>
      <p className="font-display text-[68px] font-bold leading-none tracking-tight tabular-nums">
        {formatDuration(remainingMs(timer, now))}
      </p>
      <div aria-hidden="true" className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-1000 ease-linear"
          style={{ width: `${(1 - restProgress(timer, now)) * 100}%` }}
        />
      </div>
      <p className="text-body">
        <span className="text-muted">Sigue: </span>
        {nextUp}
      </p>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => onAdjust(-REST_ADJUST_SECONDS)}>
          −{REST_ADJUST_SECONDS} s
        </Button>
        <Button size="sm" onClick={() => onAdjust(REST_ADJUST_SECONDS)}>
          +{REST_ADJUST_SECONDS} s
        </Button>
        {onFloat && (
          <Button size="sm" onClick={onFloat} aria-label="Temporizador flotante: sigue viéndolo en otras apps">
            <PictureInPicture2 size={16} />
            Flotante
          </Button>
        )}
      </div>
    </div>
  )
}
