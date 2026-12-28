/** A que ejercicio ir al terminar uno, durante la sesion. */

export type ExerciseStatus = 'done' | 'partial' | 'skipped' | 'pending'

/**
 * El siguiente ejercicio con series por hacer: primero los de adelante y, si ya
 * no hay, el primero que quedo atras. null si no falta ninguno.
 */
export function nextExerciseIndex(statuses: readonly ExerciseStatus[], current: number): number | null {
  const open = (status: ExerciseStatus, index: number) =>
    index !== current && (status === 'pending' || status === 'partial')
  const ahead = statuses.findIndex((status, index) => index > current && open(status, index))
  if (ahead >= 0) return ahead
  const behind = statuses.findIndex(open)
  return behind >= 0 ? behind : null
}
