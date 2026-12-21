import { describe, expect, it } from 'vitest'
import { setDoubt } from './setCheck'

const last = { weightKg: 47.5, reps: 8 }

describe('setDoubt', () => {
  it('no interrumpe el progreso normal', () => {
    expect(setDoubt({ weightKg: 50, reps: 6 }, last)).toBeNull()
    expect(setDoubt({ weightKg: 60, reps: 8 }, last)).toBeNull()
    expect(setDoubt({ weightKg: 47.5, reps: 14 }, last)).toBeNull()
  })

  it('pregunta si el peso trae un cero de mas o de menos', () => {
    expect(setDoubt({ weightKg: 475, reps: 8 }, last)).toContain('475 kg')
    expect(setDoubt({ weightKg: 4.75, reps: 8 }, last)).toContain('47.5 kg')
  })

  it('con pesos chicos tolera saltos de una mancuerna a otra', () => {
    expect(setDoubt({ weightKg: 12.5, reps: 10 }, { weightKg: 7.5, reps: 10 })).toBeNull()
  })

  it('pregunta si las repeticiones son cero o demasiadas', () => {
    expect(setDoubt({ weightKg: 47.5, reps: 0 }, null)).toContain('0 repeticiones')
    expect(setDoubt({ weightKg: 47.5, reps: 80 }, last)).toContain('80 repeticiones')
  })

  it('sin referencia no opina del peso', () => {
    expect(setDoubt({ weightKg: 300, reps: 5 }, null)).toBeNull()
  })
})
