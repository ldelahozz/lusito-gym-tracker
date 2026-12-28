/** Metas de las series de una rutina: casi siempre es la misma para todas. */
import type { PlannedSet } from '@/core/model/types'

export function sameTarget(sets: readonly PlannedSet[]): boolean {
  const first = sets[0]
  return sets.every((set) => set.repsMin === first.repsMin && set.repsMax === first.repsMax && set.rir === first.rir)
}

/** Cambia cuantas series hay: las nuevas copian la ultima. Siempre queda al menos una. */
export function resizeSets(sets: readonly PlannedSet[], count: number, fallback: PlannedSet): PlannedSet[] {
  const last = sets[sets.length - 1] ?? fallback
  return Array.from({ length: Math.max(1, count) }, (_, index) => ({ ...(sets[index] ?? last) }))
}

/** Cambia una meta. El minimo nunca pasa del maximo: el otro extremo se acomoda solo. */
export function changeTarget(set: PlannedSet, change: Partial<PlannedSet>): PlannedSet {
  const next = { ...set, ...change }
  if (change.repsMin !== undefined) next.repsMax = Math.max(next.repsMin, next.repsMax)
  else if (change.repsMax !== undefined) next.repsMin = Math.min(next.repsMin, next.repsMax)
  return next
}
