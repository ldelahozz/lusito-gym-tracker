/**
 * Que musculos trabaja cada ejercicio y cuantas series lleva cada uno en la semana.
 *
 * El musculo principal cuenta una serie y los que ayudan media: es la cuenta que
 * mejor explico los resultados en Pelland y cols., 2026. Los calentamientos no cuentan.
 */
import { exerciseArt } from './exerciseArt'
import { startOfWeek } from './weekPlan'

export const MUSCLES = [
  'pecho', 'espalda', 'hombro', 'biceps', 'triceps', 'abdomen', 'gluteo', 'muslo', 'femoral', 'pantorrilla',
] as const

export type Muscle = (typeof MUSCLES)[number]

export const MUSCLE_LABELS: Record<Muscle, string> = {
  pecho: 'Pecho',
  espalda: 'Espalda',
  hombro: 'Hombros',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  abdomen: 'Abdomen',
  gluteo: 'Glúteos',
  muslo: 'Muslo de enfrente',
  femoral: 'Muslo de atrás',
  pantorrilla: 'Pantorrillas',
}

export type MuscleMap = {
  main: Muscle[]
  /** Los que ayudan: cuentan media serie. */
  also: Muscle[]
}

/** Clasificacion de los ejercicios conocidos, por la clave de su dibujo. */
const BY_ART: Record<string, MuscleMap> = {
  'curl-alternado': { main: ['biceps'], also: [] },
  'curl-martillo': { main: ['biceps'], also: [] },
  'curl-inclinado': { main: ['biceps'], also: [] },
  'curl-predicador': { main: ['biceps'], also: [] },
  'press-banca': { main: ['pecho'], also: ['triceps', 'hombro'] },
  'press-inclinado': { main: ['pecho'], also: ['triceps', 'hombro'] },
  aperturas: { main: ['pecho'], also: [] },
  'pec-deck': { main: ['pecho'], also: [] },
  jalon: { main: ['espalda'], also: ['biceps'] },
  'jalon-cerrado': { main: ['espalda'], also: ['biceps'] },
  'jalon-supino': { main: ['espalda'], also: ['biceps'] },
  'remo-maquina': { main: ['espalda'], also: ['biceps'] },
  'elevacion-y': { main: ['hombro'], also: ['espalda'] },
  'elevacion-lateral': { main: ['hombro'], also: [] },
  'pec-deck-invertido': { main: ['hombro'], also: ['espalda'] },
  'triceps-sobre-cabeza': { main: ['triceps'], also: [] },
  'triceps-maquina': { main: ['triceps'], also: [] },
  'triceps-polea': { main: ['triceps'], also: [] },
  'abdomen-maquina': { main: ['abdomen'], also: [] },
  'abduccion-cadera': { main: ['gluteo'], also: [] },
  'hip-thrust': { main: ['gluteo'], also: ['femoral'] },
  'extension-pierna': { main: ['muslo'], also: [] },
  prensa: { main: ['muslo'], also: ['gluteo'] },
  'sentadilla-maquina': { main: ['muslo'], also: ['gluteo'] },
  'zancada-smith': { main: ['muslo'], also: ['gluteo'] },
  'femoral-sentado': { main: ['femoral'], also: [] },
  'femoral-acostado': { main: ['femoral'], also: [] },
}

type MuscleExercise = { id: string; name: string; muscles?: MuscleMap | null }

/** Lo que eligio la persona; si no, lo conocido por el nombre; si no, null. */
export function musclesOf(exercise: Pick<MuscleExercise, 'name' | 'muscles'>): MuscleMap | null {
  if (exercise.muscles && exercise.muscles.main.length > 0) return exercise.muscles
  const art = exerciseArt(exercise.name)
  return art && Object.hasOwn(BY_ART, art) ? BY_ART[art] : null
}

/** "Espalda (ayuda: bíceps)" */
export function muscleText({ main, also }: MuscleMap): string {
  const names = main.map((muscle) => MUSCLE_LABELS[muscle]).join(', ')
  return also.length === 0 ? names : `${names} (ayuda: ${also.map((muscle) => MUSCLE_LABELS[muscle].toLowerCase()).join(', ')})`
}

export type MuscleWeek = {
  sets: Partial<Record<Muscle, number>>
  /** Ejercicios con series esa semana que no se sabe que trabajan. */
  unknown: string[]
}

/** Series de trabajo por musculo en la semana (lunes a domingo) en la que cae `at`. */
export function weeklyMuscleSets(params: {
  sets: readonly { sessionId: string; exerciseId: string; type: 'warmup' | 'work'; deleted?: boolean }[]
  sessions: readonly { id: string; startedAt: number; endedAt: number | null; deleted?: boolean }[]
  exercises: Readonly<Record<string, MuscleExercise | undefined>>
  at: number
}): MuscleWeek {
  const start = startOfWeek(params.at)
  // Con medio dia de sobra, el cambio de horario no mueve el limite.
  const end = startOfWeek(start + 7.5 * 86_400_000)
  const inWeek = new Set(
    params.sessions
      .filter((item) => !item.deleted && item.endedAt !== null && item.startedAt >= start && item.startedAt < end)
      .map((item) => item.id),
  )
  const totals: Partial<Record<Muscle, number>> = {}
  const unknown = new Set<string>()
  for (const set of params.sets) {
    if (set.deleted || set.type !== 'work' || !inWeek.has(set.sessionId)) continue
    const exercise = params.exercises[set.exerciseId]
    const map = exercise ? musclesOf(exercise) : null
    if (!map) {
      unknown.add(set.exerciseId)
      continue
    }
    for (const muscle of map.main) totals[muscle] = (totals[muscle] ?? 0) + 1
    for (const muscle of map.also) totals[muscle] = (totals[muscle] ?? 0) + 0.5
  }
  return { sets: totals, unknown: [...unknown] }
}
