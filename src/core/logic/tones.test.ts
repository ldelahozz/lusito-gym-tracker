import { describe, expect, it } from 'vitest'
import { ROUTINE_TONES, nextTone, routineTones } from './tones'

describe('routineTones', () => {
  it('reparte colores distintos mientras alcancen', () => {
    const tones = routineTones(['a', 'b', 'c', 'd', 'e'].map((id) => ({ id })))
    expect(new Set(Object.values(tones)).size).toBe(ROUTINE_TONES.length)
  })

  it('no cambia al reordenar la lista', () => {
    const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
    expect(routineTones([...list].reverse())).toEqual(routineTones(list))
  })

  it('respeta el color elegido y no lo repite en las demas', () => {
    const tones = routineTones([{ id: 'a' }, { id: 'b', tone: 'azul' }])
    expect(tones.b).toBe('azul')
    expect(tones.a).not.toBe('azul')
  })

  it('ignora colores desconocidos y rutinas borradas', () => {
    const tones = routineTones([{ id: 'a', tone: 'rojo' }, { id: 'b', deleted: true, tone: 'azul' }])
    expect(tones).toEqual({ a: 'azul' })
  })
})

describe('nextTone', () => {
  it('da el primer color libre', () => {
    expect(nextTone([])).toBe('azul')
    expect(nextTone([{ id: 'a', tone: 'azul' }])).toBe('violeta')
  })

  it('no cuenta las archivadas', () => {
    expect(nextTone([{ id: 'a', tone: 'azul', archived: true }])).toBe('azul')
  })
})
