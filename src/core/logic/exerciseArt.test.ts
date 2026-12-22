import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { EXERCISE_ART_KEYS, exerciseArt } from './exerciseArt'

describe('exerciseArt', () => {
  it('encuentra el dibujo sin importar mayusculas ni espacios', () => {
    expect(exerciseArt('Lat Pulldown')).toBe('jalon')
    expect(exerciseArt('  lat   PULLDOWN ')).toBe('jalon')
  })

  it('no inventa: un ejercicio sin dibujo devuelve null', () => {
    expect(exerciseArt('Lat Pulldown con banda')).toBeNull()
    expect(exerciseArt('')).toBeNull()
    expect(exerciseArt('constructor')).toBeNull()
  })

  it('cada dibujo tiene sus dos posturas guardadas', () => {
    const missing = EXERCISE_ART_KEYS.flatMap((key) => [`${key}-0`, `${key}-1`]).filter(
      (file) => !existsSync(`public/ejercicios/${file}.webp`),
    )
    expect(missing).toEqual([])
  })
})
