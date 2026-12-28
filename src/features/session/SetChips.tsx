import { Check, Minus, Plus, Trophy } from 'lucide-react'
import { cn } from '@/core/ui/cn'
import { IconButton } from '@/core/ui/IconButton'
import type { SetType } from '@/core/model/types'
import type { Row } from './session-types'

type Props = {
  type: SetType
  rows: Row[]
  /** La que toca ahora (o la que abriste). */
  currentKey: string | null
  recordSetIds: ReadonlySet<string>
  canRemove: boolean
  onOpen: (key: string) => void
  onAdd: () => void
  onRemove: () => void
}

/**
 * Las series como circulos: con palomita las hechas (se tocan para corregir) y con
 * numero las que faltan. Al lado, menos y mas: agregar o quitar es un toque y solo
 * cambia la sesion de hoy.
 */
export function SetChips({ type, rows, currentKey, recordSetIds, canRemove, onOpen, onAdd, onRemove }: Props) {
  const work = type === 'work'
  const name = work ? 'serie de trabajo' : 'calentamiento'
  return (
    <div
      role="group"
      aria-label={work ? 'Series de trabajo' : 'Calentamientos'}
      data-tone={work ? 'azul' : 'cielo'}
      className="flex items-center"
    >
      <span className={cn('shrink-0 text-sm', work ? 'mr-2 text-text' : 'mr-1 text-soft')}>
        {work ? 'Series' : 'Calentamiento'}
      </span>
      <div className="flex min-w-0 flex-1 flex-wrap">
        {rows.map((row) => {
          const record = Boolean(row.log && recordSetIds.has(row.log.id))
          const current = row.key === currentKey
          return (
            <button
              key={row.key}
              type="button"
              onClick={() => onOpen(row.key)}
              aria-current={current ? 'step' : undefined}
              aria-label={`${work ? 'Serie' : 'Calentamiento'} ${row.position}${
                row.log ? `, hecha: ${row.log.weightKg} kg por ${row.log.reps}${record ? ', récord' : ''}. Corregir` : ''
              }`}
              className="grid size-11 place-items-center transition-transform duration-100 active:scale-90"
            >
              <span
                data-tone={record ? 'violeta' : undefined}
                className={cn(
                  'grid size-9 place-items-center rounded-full text-sm font-bold tabular-nums',
                  row.log ? 'bg-tone text-ink' : 'bg-surface text-soft',
                  current && 'ring-2 ring-tone ring-offset-2 ring-offset-canvas',
                )}
              >
                {record ? <Trophy size={16} strokeWidth={2.4} /> : row.log ? <Check size={16} strokeWidth={3} /> : row.position}
              </span>
            </button>
          )
        })}
      </div>
      <IconButton icon={Minus} label={`Quitar ${name}`} disabled={!canRemove} onClick={onRemove} />
      <IconButton icon={Plus} label={`Agregar ${name}`} onClick={onAdd} className="-mr-2" />
    </div>
  )
}
