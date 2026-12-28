import { Minus, Plus } from 'lucide-react'
import { IconButton } from '@/core/ui/IconButton'

type Props = {
  count: number
  /** "serie de trabajo" o "calentamiento", para quien usa lector de pantalla. */
  name: string
  canRemove: boolean
  onAdd: () => void
  onRemove: () => void
}

/** Cuantas series haces hoy, con mas y menos. Solo cambia esta sesion, no la rutina. */
export function SetCounter({ count, name, canRemove, onAdd, onRemove }: Props) {
  return (
    <div role="group" aria-label={`Cuántas: ${name}`} className="flex items-center rounded-full surface-key">
      <IconButton icon={Minus} label={`Quitar ${name}`} disabled={!canRemove} onClick={onRemove} className="rounded-full text-accent-hi" />
      <span aria-live="polite" className="min-w-6 text-center font-display text-body font-bold tabular-nums">
        {count}
      </span>
      <IconButton icon={Plus} label={`Agregar ${name}`} onClick={onAdd} className="rounded-full text-accent-hi" />
    </div>
  )
}
