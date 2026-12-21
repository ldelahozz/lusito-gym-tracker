/**
 * El color de cada rutina, para reconocerla de un vistazo en toda la app.
 *
 * Se puede elegir a mano; si no, la app reparte colores distintos. El reparto
 * depende del id y no del orden de la lista: mover una rutina no le cambia el color.
 */

export const ROUTINE_TONES = ['azul', 'violeta', 'cielo', 'orquidea', 'indigo'] as const

export type RoutineTone = (typeof ROUTINE_TONES)[number]

export const TONE_LABELS: Record<RoutineTone, string> = {
  azul: 'Azul',
  violeta: 'Violeta',
  cielo: 'Cielo',
  orquidea: 'Orquídea',
  indigo: 'Índigo',
}

type ToneRoutine = { id: string; tone?: unknown; deleted?: boolean; archived?: boolean }

export function isTone(value: unknown): value is RoutineTone {
  return ROUTINE_TONES.some((tone) => tone === value)
}

/** El color menos usado; si hay empate, el primero de la lista. */
function leastUsed(used: Iterable<RoutineTone>): RoutineTone {
  const counts = new Map<RoutineTone, number>(ROUTINE_TONES.map((tone) => [tone, 0]))
  for (const tone of used) counts.set(tone, (counts.get(tone) ?? 0) + 1)
  return ROUTINE_TONES.reduce((best, tone) =>
    (counts.get(tone) ?? 0) < (counts.get(best) ?? 0) ? tone : best,
  )
}

/** Color de cada rutina, por id. Las activas eligen primero que las archivadas. */
export function routineTones(routines: readonly ToneRoutine[]): Record<string, RoutineTone> {
  const result: Record<string, RoutineTone> = {}
  const live = routines.filter((routine) => !routine.deleted)
  for (const routine of live) if (isTone(routine.tone)) result[routine.id] = routine.tone
  const automatic = live
    .filter((routine) => !isTone(routine.tone))
    .sort((a, b) => Number(a.archived ?? false) - Number(b.archived ?? false) || (a.id < b.id ? -1 : 1))
  for (const routine of automatic) result[routine.id] = leastUsed(Object.values(result))
  return result
}

/** Color para una rutina que se esta creando. */
export function nextTone(routines: readonly ToneRoutine[]): RoutineTone {
  return leastUsed(Object.values(routineTones(routines.filter((routine) => !routine.archived))))
}
