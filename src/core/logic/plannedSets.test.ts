import { describe, expect, it } from 'vitest'
import { changeTarget, resizeSets, sameTarget } from './plannedSets'

const set = (repsMin: number, repsMax: number, rir = 2) => ({ repsMin, repsMax, rir })

describe('metas de las series', () => {
  it('reconoce cuando todas tienen la misma meta', () => {
    expect(sameTarget([set(8, 10), set(8, 10)])).toBe(true)
    expect(sameTarget([set(8, 10), set(8, 10, 1)])).toBe(false)
    expect(sameTarget([set(8, 10), set(6, 10)])).toBe(false)
  })
  it('agregar copia la ultima y quitar respeta las demas', () => {
    expect(resizeSets([set(8, 10), set(6, 8)], 3, set(8, 8))).toEqual([set(8, 10), set(6, 8), set(6, 8)])
    expect(resizeSets([set(8, 10), set(6, 8)], 1, set(8, 8))).toEqual([set(8, 10)])
    expect(resizeSets([set(8, 10)], 0, set(8, 8))).toHaveLength(1)
  })
  it('el minimo nunca pasa del maximo', () => {
    expect(changeTarget(set(8, 10), { repsMin: 12 })).toEqual(set(12, 12))
    expect(changeTarget(set(8, 10), { repsMax: 6 })).toEqual(set(6, 6))
    expect(changeTarget(set(8, 10), { rir: 0 })).toEqual(set(8, 10, 0))
  })
})
