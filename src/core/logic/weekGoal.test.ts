import { describe, expect, it } from 'vitest'
import { effectiveGoal, isComeback, weekMessage } from './weekGoal'

describe('effectiveGoal', () => {
  it('sin meta elegida usa los días planeados', () => {
    expect(effectiveGoal(null, 4)).toBe(4)
    expect(effectiveGoal(undefined, 4)).toBe(4)
  })
  it('la elegida manda, entre 1 y 7', () => {
    expect(effectiveGoal(3, 5)).toBe(3)
    expect(effectiveGoal(0, 5)).toBe(1)
    expect(effectiveGoal(12, 5)).toBe(7)
  })
})

describe('weekMessage', () => {
  const base = { done: 1, goal: 3, todayIndex: 2, trainedToday: false }
  it('dice cuánto falta y cuánto queda, contando hoy', () => {
    expect(weekMessage(base)).toBe('Te faltan 2 días. Quedan 5 en la semana.')
    expect(weekMessage({ ...base, done: 2, todayIndex: 6 })).toBe('Te falta 1 día. Queda 1 en la semana.')
  })
  it('si ya entrenaste hoy, hoy no cuenta como día disponible', () => {
    expect(weekMessage({ ...base, trainedToday: true })).toBe('Te faltan 2 días. Quedan 4 en la semana.')
  })
  it('cuando ya no alcanza, no regaña', () => {
    expect(weekMessage({ ...base, todayIndex: 6 })).toBe('Llevas 1 día esta semana. Cada uno suma.')
    expect(weekMessage({ ...base, done: 0, todayIndex: 6 })).toBe('Un entreno esta semana ya suma.')
  })
  it('meta cumplida y extra', () => {
    expect(weekMessage({ ...base, done: 3 })).toBe('Meta cumplida. Lo que venga es extra.')
    expect(weekMessage({ ...base, done: 4 })).toBe('Meta cumplida, y 1 día extra.')
  })
  it('sin meta no dice nada', () => {
    expect(weekMessage({ ...base, goal: 0 })).toBeNull()
  })
})

describe('isComeback', () => {
  const now = 100 * 86_400_000
  it('solo tras una pausa larga, y nunca la primera vez', () => {
    expect(isComeback(null, now)).toBe(false)
    expect(isComeback(now - 9 * 86_400_000, now)).toBe(false)
    expect(isComeback(now - 10 * 86_400_000, now)).toBe(true)
  })
})
