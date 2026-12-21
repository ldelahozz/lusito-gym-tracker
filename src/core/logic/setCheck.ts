/**
 * Revision de una serie antes de guardarla: detecta los errores de dedo mas
 * comunes (un cero de mas, repeticiones en cero) para preguntar antes de anotar.
 *
 * Solo pregunta cuando el numero se sale mucho de lo normal: subir poco a poco
 * nunca interrumpe.
 */
import { formatWeight } from './format'

type SetValues = { weightKg: number; reps: number }

/** Cambio de peso que ya no parece progreso, sino un error: mas de 30% y de 7.5 kg. */
const WEIGHT_RATIO = 0.3
const WEIGHT_MIN_KG = 7.5
const REPS_RATIO = 2
const REPS_MIN = 8

/** Devuelve la duda en palabras simples, o null si la serie se ve normal. */
export function setDoubt(set: SetValues, reference: SetValues | null): string | null {
  if (set.reps === 0) return 'Pusiste 0 repeticiones.'
  if (!reference) return null

  const diff = Math.abs(set.weightKg - reference.weightKg)
  if (diff > WEIGHT_MIN_KG && diff > reference.weightKg * WEIGHT_RATIO) {
    return `Pusiste ${formatWeight(set.weightKg)} kg y lo normal para ti es cerca de ${formatWeight(reference.weightKg)} kg.`
  }
  if (set.reps - reference.reps >= REPS_MIN && set.reps >= reference.reps * REPS_RATIO) {
    return `Pusiste ${set.reps} repeticiones y lo normal para ti es cerca de ${reference.reps}.`
  }
  return null
}
