import { describe, expect, it } from 'vitest'
import { chartSentence, sessionOutcome } from './plainProgress'
import type { ProgressSession, ProgressSet } from './progress'

const session = (id: string, startedAt: number): ProgressSession => ({ id, routineId: 'r', startedAt, endedAt: startedAt + 1 })
const set = (sessionId: string, exerciseId: string, weightKg: number, reps: number): ProgressSet => ({
  id: `${sessionId}${exerciseId}${weightKg}${reps}`, sessionId, exerciseId, type: 'work', setIndex: 0, weightKg, reps, rir: 2,
})
const sessions = [session('a', 1), session('b', 2)]
const run = (sets: ProgressSet[]) => sessionOutcome({ sets, sessions, exerciseIds: ['x', 'y'], sessionId: 'b' })

describe('sessionOutcome', () => {
  it('dice en qué subiste y cuánto', () => {
    const result = run([set('a', 'x', 40, 8), set('b', 'x', 42.5, 6), set('a', 'y', 20, 8), set('b', 'y', 20, 9)])
    expect(result.headline).toBe('Subiste en 2 ejercicios')
    expect(result.improved.map((item) => item.text)).toEqual(['2.5 kg más', '1 repetición más'])
  })
  it('sin mejoras no lo presenta como falla', () => {
    expect(run([set('a', 'x', 40, 8), set('b', 'x', 40, 8)]).headline).toBe('Mantuviste tus pesos y repeticiones')
    expect(run([set('a', 'x', 40, 8), set('b', 'x', 35, 8)]).headline).toBe('Entrenamiento hecho')
    expect(run([set('b', 'x', 40, 8)]).headline).toBe('Ya tienes con qué comparar la próxima vez')
    expect(run([])).toEqual({ headline: 'Entrenamiento hecho', improved: [] })
  })
})

describe('chartSentence', () => {
  it('cuenta lo que subiste', () => {
    expect(chartSentence([27.5, 35, 40], 'kg')).toBe('Subiste 12.5 kg desde la primera vez: de 27.5 kg a 40 kg.')
    expect(chartSentence([14, 15], 'reps')).toBe('Subiste 1 repetición desde la primera vez: de 14 repeticiones a 15 repeticiones.')
  })
  it('recuerda tu mejor marca si no fue la última', () => {
    expect(chartSentence([30, 45, 40], 'kg')).toBe('Subiste 10 kg desde la primera vez: de 30 kg a 40 kg. Tu mejor marca es 45 kg.')
    expect(chartSentence([40, 35], 'kg')).toBe('La última vez fueron 35 kg. Tu mejor marca es 40 kg.')
  })
  it('el volumen aclara que es la suma, no el peso de la barra', () => {
    expect(chartSentence([280, 367.5], 'volume')).toBe(
      'La última vez moviste 368 kg en total, sumando todas las repeticiones: 88 kg más que la primera vez.',
    )
    expect(chartSentence([300, 280], 'volume')).toBe('La última vez moviste 280 kg en total, sumando todas las repeticiones.')
  })
  it('el 1RM va sin decimales, como en el resto de la pantalla', () => {
    expect(chartSentence([52, 71.5, 68.3], 'e1rm')).toBe(
      'Subiste 16 kg desde la primera vez: de 52 kg a 68 kg. Tu mejor marca es 72 kg.',
    )
  })
  it('igual, y con una sola vez', () => {
    expect(chartSentence([40, 40], 'kg')).toBe('Te mantienes en 40 kg, como la primera vez.')
    expect(chartSentence([40], 'kg')).toBeNull()
  })
})
