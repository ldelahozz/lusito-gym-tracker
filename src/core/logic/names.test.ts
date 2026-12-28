import { describe, expect, it } from 'vitest'
import {
  cleanExerciseName,
  normalizeExerciseName,
  planExerciseMerge,
} from './names'

describe('normalizeExerciseName', () => {
  it('ignora mayusculas, acentos y espacios de más', () => {
    expect(normalizeExerciseName('  Press   Bánca ')).toBe('press banca')
    expect(normalizeExerciseName('PRESS BANCA')).toBe('press banca')
    expect(normalizeExerciseName('press banca')).toBe('press banca')
  })

  it('trata la enie como letra propia', () => {
    expect(normalizeExerciseName('Peso Muerto')).toBe('peso muerto')
    expect(normalizeExerciseName('Extension de triceps')).toBe('extension de triceps')
    expect(normalizeExerciseName('Extensión de tríceps')).toBe('extension de triceps')
  })

  it('con texto vacío devuelve vacío', () => {
    expect(normalizeExerciseName('   ')).toBe('')
  })
})

describe('cleanExerciseName', () => {
  it('conserva acentos y mayusculas, pero quita espacios sobrantes', () => {
    expect(cleanExerciseName('  Press   Banca ')).toBe('Press Banca')
  })
})

describe('planExerciseMerge', () => {
  const base = {
    sourceId: 'viejo',
    targetId: 'bueno',
    routineExercises: [
      { id: 're1', exerciseId: 'viejo', routineId: 'rutinaA' },
      { id: 're2', exerciseId: 'bueno', routineId: 'rutinaB' },
    ],
    setLogs: [
      { id: 's1', exerciseId: 'viejo' },
      { id: 's2', exerciseId: 'bueno' },
      { id: 's3', exerciseId: 'viejo' },
    ],
    sessionNotes: [{ id: 'n1', exerciseId: 'viejo' }],
    personalRecords: [{ id: 'p1', exerciseId: 'viejo' }],
  }

  it('conserva todo el historial del ejercicio viejo', () => {
    const plan = planExerciseMerge(base)
    expect(plan.reassign.setLogs).toEqual(['s1', 's3'])
    expect(plan.reassign.sessionNotes).toEqual(['n1'])
    expect(plan.reassign.personalRecords).toEqual(['p1'])
    expect(plan.removeExerciseId).toBe('viejo')
  })

  it('mueve la entrada de rutina cuando el destino no estaba en esa rutina', () => {
    const plan = planExerciseMerge(base)
    expect(plan.reassign.routineExercises).toEqual(['re1'])
    expect(plan.dropRoutineExercises).toEqual([])
  })

  it('elimina la entrada duplicada si ambos estaban en la misma rutina', () => {
    const plan = planExerciseMerge({
      ...base,
      routineExercises: [
        { id: 're1', exerciseId: 'viejo', routineId: 'rutinaA' },
        { id: 're2', exerciseId: 'bueno', routineId: 'rutinaA' },
      ],
    })
    expect(plan.reassign.routineExercises).toEqual([])
    expect(plan.dropRoutineExercises).toEqual(['re1'])
  })

  it('no permite fusionar un ejercicio consigo mismo', () => {
    expect(() => planExerciseMerge({ ...base, targetId: 'viejo' })).toThrow()
  })
})
