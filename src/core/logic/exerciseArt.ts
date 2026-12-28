import { normalizeExerciseName } from './names'

/**
 * Que dibujo y que nombre en español le toca a cada ejercicio conocido.
 * Cada dibujo son dos posturas: public/ejercicios/<clave>-0.webp y <clave>-1.webp.
 * Si el nombre no esta en la lista no se muestra dibujo: es mejor nada que uno equivocado.
 */
const ART_BY_NAME: Record<string, string> = {
  'alternating db curl': 'curl-alternado',
  'bench press': 'press-banca',
  'close grip lat pulldown': 'jalon-cerrado',
  'db flys': 'aperturas',
  'db incline bench press': 'press-inclinado',
  'db y-raises': 'elevacion-y',
  'femoral curl': 'femoral-sentado',
  'hammer curl': 'curl-martillo',
  'hip abduction': 'abduccion-cadera',
  'incline bicep curl': 'curl-inclinado',
  'lat pulldown': 'jalon',
  'leg extension': 'extension-pierna',
  'leg press': 'prensa',
  'lying femoral curl': 'femoral-acostado',
  'machine abs': 'abdomen-maquina',
  'machine hip thrust': 'hip-thrust',
  'machine perfect squat': 'sentadilla-maquina',
  'machine preacher curl': 'curl-predicador',
  'machine row': 'remo-maquina',
  'machine supine lat pulldown': 'jalon-supino',
  'overhead tricep extension': 'triceps-sobre-cabeza',
  'pec deck': 'pec-deck',
  'perfect squat': 'sentadilla-maquina',
  'reverse peck deck': 'pec-deck-invertido',
  'seated machine delt flys': 'elevacion-lateral',
  'seated tricep ext. machine': 'triceps-maquina',
  'smith machine lunges': 'zancada-smith',
  'triceps pressdown': 'triceps-polea',
}

/** Nombre en español de cada dibujo: es el que se ve en toda la app. */
export const ART_NAMES: Record<string, string> = {
  'abdomen-maquina': 'Abdomen en máquina',
  'abduccion-cadera': 'Abducción de cadera',
  aperturas: 'Aperturas con mancuernas',
  'curl-alternado': 'Curl alternado',
  'curl-inclinado': 'Curl inclinado',
  'curl-martillo': 'Curl martillo',
  'curl-predicador': 'Curl predicador en máquina',
  'elevacion-lateral': 'Elevación lateral en máquina',
  'elevacion-y': 'Elevaciones en Y',
  'extension-pierna': 'Extensión de pierna',
  'femoral-acostado': 'Femoral acostado',
  'femoral-sentado': 'Femoral sentado',
  'hip-thrust': 'Hip thrust en máquina',
  jalon: 'Jalón al pecho',
  'jalon-cerrado': 'Jalón con agarre cerrado',
  'jalon-supino': 'Jalón supino en máquina',
  'pec-deck': 'Pec deck',
  'pec-deck-invertido': 'Pec deck invertido',
  prensa: 'Prensa',
  'press-banca': 'Press de banca',
  'press-inclinado': 'Press inclinado con mancuernas',
  'remo-maquina': 'Remo en máquina',
  'sentadilla-maquina': 'Sentadilla en máquina',
  'triceps-maquina': 'Tríceps en máquina',
  'triceps-polea': 'Tríceps en polea',
  'triceps-sobre-cabeza': 'Tríceps sobre la cabeza',
  'zancada-smith': 'Zancada en Smith',
}

/** Dos ejercicios con el mismo dibujo: cada uno con su nombre, para no confundirlos. */
const SPECIAL_NAMES: Record<string, string> = { 'perfect squat': 'Sentadilla perfecta' }

export const EXERCISE_ART_KEYS = [...new Set(Object.values(ART_BY_NAME))]

const ART_BY_ANY_NAME: Record<string, string> = {
  ...ART_BY_NAME,
  ...Object.fromEntries(Object.entries(ART_NAMES).map(([art, name]) => [normalizeExerciseName(name), art])),
  ...Object.fromEntries(
    Object.entries(SPECIAL_NAMES).map(([english, name]) => [normalizeExerciseName(name), ART_BY_NAME[english]]),
  ),
}

/** Todos los nombres que la app reconoce, en ingles y en español. */
export const KNOWN_NAMES = Object.keys(ART_BY_ANY_NAME)

/** Clave del dibujo de un ejercicio, o null si no tiene. */
export function exerciseArt(name: string): string | null {
  const key = normalizeExerciseName(name)
  return Object.hasOwn(ART_BY_ANY_NAME, key) ? ART_BY_ANY_NAME[key] : null
}

/**
 * Como se muestra un ejercicio. Lo guardado no se toca: los conocidos en ingles se ven
 * en español, y lo que la persona renombro a mano (`ownName`) se respeta tal cual.
 */
export function displayName(exercise: { name: string; ownName?: boolean }): string {
  if (exercise.ownName) return exercise.name
  const key = normalizeExerciseName(exercise.name)
  if (Object.hasOwn(SPECIAL_NAMES, key)) return SPECIAL_NAMES[key]
  return Object.hasOwn(ART_BY_NAME, key) ? ART_NAMES[ART_BY_NAME[key]] : exercise.name
}
