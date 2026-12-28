/** Lo que se ofrece al elegir un ejercicio: los tuyos y los dibujados que aun no usas. */
import { ART_NAMES, displayName, exerciseArt } from './exerciseArt'
import { musclesOf, type Muscle, type MuscleMap } from './muscles'
import { normalizeExerciseName } from './names'

export const MUSCLE_GROUPS = [
  { id: 'pierna', label: 'Pierna', muscles: ['muslo', 'femoral', 'pantorrilla'] },
  { id: 'gluteo', label: 'Glúteo', muscles: ['gluteo'] },
  { id: 'espalda', label: 'Espalda', muscles: ['espalda'] },
  { id: 'pecho', label: 'Pecho', muscles: ['pecho'] },
  { id: 'hombro', label: 'Hombro', muscles: ['hombro'] },
  { id: 'brazo', label: 'Brazo', muscles: ['biceps', 'triceps'] },
  { id: 'abdomen', label: 'Abdomen', muscles: ['abdomen'] },
] as const satisfies readonly { id: string; label: string; muscles: readonly Muscle[] }[]

export type MuscleGroupId = (typeof MUSCLE_GROUPS)[number]['id']

type LibraryExercise = {
  id: string
  name: string
  ownName?: boolean
  archived?: boolean
  muscles?: MuscleMap
}

export type LibraryItem<T extends LibraryExercise = LibraryExercise> = {
  key: string
  name: string
  /** El nombre guardado, si es distinto del que se muestra ("Leg Press"). */
  original: string | null
  art: string | null
  groups: MuscleGroupId[]
  /** null: todavia no esta en tu catalogo, se crea al elegirlo. */
  exercise: T | null
}

function groupsOf(exercise: Pick<LibraryExercise, 'name' | 'muscles'>): MuscleGroupId[] {
  const main: readonly Muscle[] = musclesOf(exercise)?.main ?? []
  return MUSCLE_GROUPS.filter((group) => group.muscles.some((muscle) => main.includes(muscle))).map((group) => group.id)
}

/** El grupo principal de un ejercicio, para abrir la lista ya filtrada. */
export function mainGroupOf(exercise: Pick<LibraryExercise, 'name' | 'muscles'> | undefined): MuscleGroupId | null {
  return exercise ? (groupsOf(exercise)[0] ?? null) : null
}

/**
 * Recibe el catalogo completo, con archivados: un dibujo cuyo ejercicio ya existe no se
 * ofrece como nuevo (saldrian dos historiales); si estaba archivado, se recupera ese.
 */
export function libraryItems<T extends LibraryExercise>(exercises: readonly T[]): { mine: LibraryItem<T>[]; more: LibraryItem<T>[] } {
  const itemOf = (exercise: T): LibraryItem<T> => {
    const name = displayName(exercise)
    return {
      key: exercise.id,
      name,
      original: normalizeExerciseName(name) === normalizeExerciseName(exercise.name) ? null : exercise.name,
      art: exerciseArt(exercise.name),
      groups: groupsOf(exercise),
      exercise,
    }
  }
  const byName = (a: LibraryItem<T>, b: LibraryItem<T>) => a.name.localeCompare(b.name, 'es')
  const mine = exercises.filter((exercise) => !exercise.archived).map(itemOf)
  const taken = new Set(mine.map((item) => item.art))
  const more: LibraryItem<T>[] = []
  for (const [art, name] of Object.entries(ART_NAMES)) {
    if (taken.has(art)) continue
    const archived = exercises.find((exercise) => exercise.archived && exerciseArt(exercise.name) === art)
    more.push(archived ? itemOf(archived) : { key: art, name, original: null, art, groups: groupsOf({ name }), exercise: null })
  }
  return { mine: mine.sort(byName), more: more.sort(byName) }
}

/** Buscando, se mira en todo (tambien por el nombre en ingles); sin buscar, manda el grupo. */
export function filterLibrary<I extends LibraryItem>(items: readonly I[], query: string, group: MuscleGroupId | null): I[] {
  const text = normalizeExerciseName(query)
  if (!text) return items.filter((item) => group === null || item.groups.includes(group))
  const words = text.split(' ')
  return items.filter((item) => {
    const haystack = normalizeExerciseName(`${item.name} ${item.original ?? ''}`)
    return words.every((word) => haystack.includes(word))
  })
}

/** Un ejercicio que ya existe con ese nombre, sea el guardado o el que se muestra. */
export function findByAnyName<T extends LibraryExercise>(exercises: readonly T[], rawName: string): T | undefined {
  const name = normalizeExerciseName(rawName)
  if (!name) return undefined
  const matches = exercises.filter(
    (exercise) => normalizeExerciseName(exercise.name) === name || normalizeExerciseName(displayName(exercise)) === name,
  )
  return matches.find((exercise) => !exercise.archived) ?? matches[0]
}
