import { Check, Flag, SkipForward } from 'lucide-react'
import { Button } from '@/core/ui/Button'
import { Modal } from '@/core/ui/Modal'
import { cn } from '@/core/ui/cn'

export type ExerciseStatus = 'done' | 'partial' | 'skipped' | 'pending'

type Item = {
  id: string
  name: string
  /** Series de trabajo hechas y planeadas. */
  done: number
  total: number
  status: ExerciseStatus
  current: boolean
}

type Props = {
  open: boolean
  title: string
  items: Item[]
  onClose: () => void
  onPick: (index: number) => void
  onFinish: () => void
}

/** Toda la sesion de un vistazo: que ya hiciste, que falta, y saltar a cualquiera. */
export function ExerciseListSheet({ open, title, items, onClose, onPick, onFinish }: Props) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description="Toca un ejercicio para ir a él."
      footer={
        <Button block onClick={onFinish}>
          <Flag size={18} />
          Finalizar sesión
        </Button>
      }
    >
      <ol className="flex flex-col gap-1.5">
        {items.map((item, index) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onPick(index)}
              aria-current={item.current ? 'step' : undefined}
              className={cn(
                'flex w-full items-center gap-3 min-h-14 rounded-control px-3 py-2 text-left',
                'border transition-transform duration-150 active:scale-[0.98]',
                item.current ? 'border-accent-dim bg-accent-soft' : 'border-transparent hover:bg-accent/8',
              )}
            >
              <span
                className={cn(
                  'grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold tabular-nums',
                  item.status === 'done' ? 'surface-tone' : 'surface-well text-muted',
                  item.status === 'partial' && 'border-accent-dim text-accent-hi',
                )}
              >
                {item.status === 'done' ? (
                  <Check size={16} strokeWidth={2.6} />
                ) : item.status === 'skipped' ? (
                  <SkipForward size={14} />
                ) : (
                  index + 1
                )}
              </span>
              <span
                className={cn(
                  'min-w-0 flex-1 text-body',
                  item.current ? 'font-semibold text-text' : item.status === 'pending' ? 'text-text' : 'text-soft',
                )}
              >
                {item.name}
              </span>
              <span className="shrink-0 text-sm text-muted tabular-nums">
                {item.status === 'skipped' ? 'Saltado' : `${item.done}/${item.total}`}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </Modal>
  )
}
