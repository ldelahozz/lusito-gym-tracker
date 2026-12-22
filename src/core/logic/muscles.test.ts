import { describe, expect, it } from 'vitest'
import { EXERCISE_ART_KEYS } from './exerciseArt'
import { muscleText, musclesOf, weeklyMuscleSets } from './muscles'
import source from './exerciseArt.ts?raw'

const monday = new Date(2026, 11, 21, 10).getTime()
const DAY = 86_400_000
const session = (id: string, startedAt: number, endedAt: number | null = startedAt + 1) => ({ id, startedAt, endedAt })
const set = (sessionId: string, exerciseId: string, type: 'work' | 'warmup' = 'work') => ({ sessionId, exerciseId, type })
const exercises = {
  jalon: { id: 'jalon', name: 'Lat Pulldown' },
  curl: { id: 'curl', name: 'Hammer Curl' },
  raro: { id: 'raro', name: 'Algo raro' },
}

describe('musclesOf', () => {
  it('todos los ejercicios con dibujo tienen músculo', () => {
    const names = [...source.matchAll(/^ {2}'([^']+)': '/gm)].map((match) => match[1])
    expect(names.length).toBeGreaterThanOrEqual(EXERCISE_ART_KEYS.length)
    expect(names.filter((name) => !musclesOf({ name }))).toEqual([])
  })
  it('manda lo que eligió la persona, y sin dato no adivina', () => {
    expect(musclesOf({ name: 'Lat Pulldown', muscles: { main: ['pecho'], also: [] } })?.main).toEqual(['pecho'])
    expect(musclesOf({ name: 'Algo raro' })).toBeNull()
  })
  it('se lee en palabras', () => {
    expect(muscleText({ main: ['espalda'], also: ['biceps'] })).toBe('Espalda (ayuda: bíceps)')
  })
})

describe('weeklyMuscleSets', () => {
  it('cuenta una serie al principal y media al que ayuda, sin calentamientos', () => {
    const week = weeklyMuscleSets({
      sets: [set('a', 'jalon', 'warmup'), set('a', 'jalon'), set('a', 'jalon'), set('a', 'jalon'), set('a', 'curl'), set('a', 'raro')],
      sessions: [session('a', monday)],
      exercises,
      at: monday + DAY,
    })
    expect(week.sets).toEqual({ espalda: 3, biceps: 2.5 })
    expect(week.unknown).toEqual(['raro'])
  })
  it('solo esa semana, y solo sesiones terminadas', () => {
    const params = {
      sets: [set('antes', 'curl'), set('hoy', 'curl'), set('despues', 'curl'), set('abierta', 'curl')],
      sessions: [session('antes', monday - DAY), session('hoy', monday), session('despues', monday + 7 * DAY), session('abierta', monday, null)],
      exercises,
    }
    expect(weeklyMuscleSets({ ...params, at: monday }).sets).toEqual({ biceps: 1 })
    expect(weeklyMuscleSets({ ...params, at: monday - 7 * DAY }).sets).toEqual({ biceps: 1 })
  })
})
