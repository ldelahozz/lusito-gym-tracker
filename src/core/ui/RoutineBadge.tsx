import type { RoutineTone } from '@/core/logic/tones'
import { cn } from './cn'

/** Insignia de una rutina: su inicial sobre su color. */
export function RoutineBadge({ name, tone, className }: { name: string; tone: RoutineTone; className?: string }) {
  return (
    <span
      data-tone={tone}
      aria-hidden="true"
      className={cn(
        'bg-tone text-ink font-display grid place-items-center size-11 shrink-0 rounded-control text-lg font-extrabold',
        className,
      )}
    >
      {(name.trim()[0] ?? '?').toUpperCase()}
    </span>
  )
}
