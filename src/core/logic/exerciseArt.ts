import { normalizeExerciseName } from './names'

/**
 * Que dibujo le toca a cada ejercicio, por nombre.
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

export const EXERCISE_ART_KEYS = [...new Set(Object.values(ART_BY_NAME))]

/** Clave del dibujo de un ejercicio, o null si no tiene. */
export function exerciseArt(name: string): string | null {
  const key = normalizeExerciseName(name)
  return Object.hasOwn(ART_BY_NAME, key) ? ART_BY_NAME[key] : null
}
