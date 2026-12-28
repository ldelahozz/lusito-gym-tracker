import { describe, expect, it } from 'vitest'
import { nextExerciseIndex } from './sessionOrder'

describe('nextExerciseIndex', () => {
  it('sigue el de adelante', () => {
    expect(nextExerciseIndex(['pending', 'pending', 'pending'], 0)).toBe(1)
  })
  it('no vuelve a uno ya hecho ni a uno saltado', () => {
    expect(nextExerciseIndex(['partial', 'done', 'skipped', 'pending'], 0)).toBe(3)
  })
  it('al llegar al final, regresa al que quedo pendiente', () => {
    expect(nextExerciseIndex(['done', 'partial', 'partial'], 2)).toBe(1)
  })
  it('sin nada pendiente, no hay siguiente', () => {
    expect(nextExerciseIndex(['done', 'skipped', 'partial'], 2)).toBeNull()
  })
})
