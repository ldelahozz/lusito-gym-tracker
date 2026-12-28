import { Dumbbell } from 'lucide-react'
import { exerciseArt } from '@/core/logic/exerciseArt'
import { ExerciseArt } from './ExerciseArt'
import { cn } from './cn'

/** Dibujo chico de un ejercicio en una lista; si no tiene, una mancuerna. */
export function ExerciseThumb({ name, className = 'size-16' }: { name: string; className?: string }) {
  const art = exerciseArt(name)
  return art ? (
    <ExerciseArt art={art} pose={0} lazy className={cn(className, 'shrink-0')} />
  ) : (
    <span aria-hidden="true" className={cn(className, 'grid shrink-0 place-items-center rounded-control bg-surface text-muted')}>
      <Dumbbell size={22} strokeWidth={1.6} />
    </span>
  )
}
