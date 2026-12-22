/**
 * Meta de la semana y bienvenida al volver.
 *
 * La meta son dias de entreno, no dias fijos: cuenta cualquiera, y puede ser
 * menor que lo planeado para tener margen. A proposito no hay rachas ni se dice
 * cuantos dias faltaste: ver una racha rota desanima (Silverman y Barasch,
 * 2023) y las metas con margen se cumplen mas (Sharif y Shu, 2019).
 */

/** Dias sin entrenar a partir de los cuales se da la bienvenida. */
export const COMEBACK_DAYS = 10

/** La meta que elegiste; si no hay, los dias que tienen rutina. */
export function effectiveGoal(chosen: number | null | undefined, plannedDays: number): number {
  if (typeof chosen !== 'number' || !Number.isFinite(chosen)) return plannedDays
  return Math.min(7, Math.max(1, Math.round(chosen)))
}

const days = (count: number) => `${count} ${count === 1 ? 'día' : 'días'}`

/** Como va la semana, en una frase que nunca regaña. null si no hay meta. */
export function weekMessage(params: {
  done: number
  goal: number
  /** 0 es lunes. */
  todayIndex: number
  trainedToday: boolean
}): string | null {
  const { done, goal, todayIndex, trainedToday } = params
  if (goal <= 0) return null
  if (done > goal) return `Meta cumplida, y ${days(done - goal)} extra.`
  if (done === goal) return 'Meta cumplida. Lo que venga es extra.'

  const missing = goal - done
  const left = 7 - todayIndex - (trainedToday ? 1 : 0)
  if (missing <= left) {
    return `Te ${missing === 1 ? 'falta' : 'faltan'} ${days(missing)}. ${left === 1 ? 'Queda' : 'Quedan'} ${left} en la semana.`
  }
  // Ya no alcanza: se cuenta lo hecho, no lo que falto.
  return done > 0 ? `Llevas ${days(done)} esta semana. Cada uno suma.` : 'Un entreno esta semana ya suma.'
}

/** true si vuelves despues de una pausa larga. Nunca en tu primera vez. */
export function isComeback(lastAt: number | null, now: number): boolean {
  if (lastAt === null) return false
  return now - lastAt >= COMEBACK_DAYS * 86_400_000
}
