/** El progreso dicho en palabras: el resumen al terminar y la frase sobre cada grafica. */
import { formatWeight } from './format'
import { exerciseHistory, previousOf, trendBetween, type ProgressSession, type ProgressSet } from './progress'

export type Improvement = { exerciseId: string; text: string }

export type SessionOutcome = {
  headline: string
  /** En que ejercicios subiste frente a la vez anterior, en el orden en que los hiciste. */
  improved: Improvement[]
}

const reps = (count: number) => `${count} ${count === 1 ? 'repetición' : 'repeticiones'}`

/** Que mejoro en esta sesion. Nunca dice que bajaste: eso se ve en Progreso. */
export function sessionOutcome(params: {
  sets: readonly ProgressSet[]
  /** Ya con esta sesion terminada. */
  sessions: readonly ProgressSession[]
  /** Ejercicios de la sesion, en orden. */
  exerciseIds: readonly string[]
  sessionId: string
}): SessionOutcome {
  const { sets, sessions, exerciseIds, sessionId } = params
  const improved: Improvement[] = []
  let same = 0
  let fresh = 0
  let total = 0

  for (const exerciseId of new Set(exerciseIds)) {
    const history = exerciseHistory({ sets, sessions, exerciseId })
    const current = history.find((item) => item.sessionId === sessionId)
    if (!current) continue
    total += 1
    const previous = previousOf(history, sessionId)
    const trend = trendBetween(current, previous)
    if (trend.kind === 'same') same += 1
    if (!previous) fresh += 1
    if (trend.kind !== 'up' || !previous) continue
    improved.push({
      exerciseId,
      text:
        trend.reason === 'weight'
          ? `${formatWeight(current.topWeight - previous.topWeight)} kg más`
          : `${reps(current.totalReps - previous.totalReps)} más`,
    })
  }

  const headline =
    improved.length > 0
      ? `Subiste en ${improved.length} ${improved.length === 1 ? 'ejercicio' : 'ejercicios'}`
      : total > 0 && fresh === total
        ? 'Ya tienes con qué comparar la próxima vez'
        : total > 0 && same + fresh === total
          ? 'Mantuviste tus pesos y repeticiones'
          : 'Entrenamiento hecho'
  return { headline, improved }
}

/** Lo que dice la grafica, en una frase. null si todavia no hay dos veces. */
export function chartSentence(values: readonly number[], unit: 'kg' | 'e1rm' | 'volume' | 'reps'): string | null {
  if (values.length < 2) return null
  // El 1RM y el volumen se muestran sin decimales en toda la pantalla.
  const round = (value: number) => (unit === 'kg' ? Math.round(value * 100) / 100 : Math.round(value))
  const say = (value: number) =>
    unit === 'reps' ? reps(Math.round(value)) : `${round(value).toLocaleString('es-MX')} kg`

  const first = round(values[0])
  const last = round(values[values.length - 1])
  const best = Math.max(...values.map(round))
  const bestText = best > last ? ` Tu mejor marca es ${say(best)}.` : ''

  // El volumen es peso por repeticiones: sin aclararlo parece el peso de la barra.
  if (unit === 'volume') {
    const start = `La última vez moviste ${say(last)} en total, sumando todas las repeticiones`
    return last > first ? `${start}: ${say(last - first)} más que la primera vez.` : `${start}.`
  }
  if (last > first) return `Subiste ${say(last - first)} desde la primera vez: de ${say(first)} a ${say(last)}.${bestText}`
  if (last === first) return `Te mantienes en ${say(last)}, como la primera vez.${bestText}`
  return `La última vez fueron ${say(last)}.${bestText}`
}
