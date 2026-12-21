import type { LucideIcon } from 'lucide-react'
import type { RoutineTone } from '@/core/logic/tones'
import { cn } from './cn'

type Props = {
  icon: LucideIcon
  tone?: RoutineTone
  size?: 'md' | 'lg'
  className?: string
}

/** Icono sobre un cuadro de color: ayuda a ubicar cada cosa sin leer. */
export function IconTile({ icon: Icon, tone, size = 'md', className }: Props) {
  return (
    <span
      data-tone={tone}
      aria-hidden="true"
      className={cn(
        'grid place-items-center shrink-0 bg-tone-soft text-tone-hi',
        size === 'lg' ? 'size-16 rounded-[22px]' : 'size-11 rounded-control',
        className,
      )}
    >
      <Icon size={size === 'lg' ? 29 : 21} strokeWidth={1.9} />
    </span>
  )
}
