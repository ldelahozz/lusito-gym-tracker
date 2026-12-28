import { describe, expect, it } from 'vitest'
import { lastPendingSlot, nextRowKey, renumberSets, shiftAfterRemoval, slotsOf, switchSetType, visibleRowKey, type IndexedSet, openKeyAfterRemoval } from './setRows'

const s = (id: string, type: IndexedSet['type'], setIndex: number): IndexedSet => ({
  id,
  type,
  setIndex,
})

describe('renumberSets', () => {
  it('no cambia nada si ya esta seguido', () => {
    const sets = [s('a', 'work', 0), s('b', 'work', 1), s('c', 'warmup', 0)]
    expect(renumberSets(sets)).toEqual([])
  })

  it('cierra el hueco al borrar una serie del medio', () => {
    const sets = [s('a', 'work', 0), s('c', 'work', 2)]
    expect(renumberSets(sets)).toEqual([s('c', 'work', 1)])
  })

  it('numera cada tipo por separado', () => {
    const sets = [s('w1', 'warmup', 3), s('t1', 'work', 5)]
    expect(renumberSets(sets)).toEqual([s('w1', 'warmup', 0), s('t1', 'work', 0)])
  })

  it('con una lista vacía no hay nada que renumerar', () => {
    expect(renumberSets([])).toEqual([])
  })
})

describe('switchSetType', () => {
  it('pasa un calentamiento a trabajo, al final del grupo', () => {
    const sets = [s('w1', 'warmup', 0), s('w2', 'warmup', 1), s('t1', 'work', 0)]
    const result = switchSetType(sets, 'w1')
    const moved = result.find((set) => set.id === 'w1')
    expect(moved).toEqual(s('w1', 'work', 1))
  })

  it('renumera el grupo del que salio', () => {
    const sets = [s('w1', 'warmup', 0), s('w2', 'warmup', 1)]
    const result = switchSetType(sets, 'w1')
    expect(result.find((set) => set.id === 'w2')).toEqual(s('w2', 'warmup', 0))
  })

  it('pasa una serie de trabajo a calentamiento', () => {
    const sets = [s('t1', 'work', 0), s('t2', 'work', 1)]
    const result = switchSetType(sets, 't2')
    expect(result.find((set) => set.id === 't2')).toEqual(s('t2', 'warmup', 0))
  })

  it('si la serie no existe, no hace nada', () => {
    expect(switchSetType([s('a', 'work', 0)], 'inexistente')).toEqual([])
  })
})

describe('slotsOf', () => {
  const ids = (slots: Array<IndexedSet | null>) => slots.map((slot) => slot?.id ?? null)

  it('muestra las series planeadas cuando aun no registras nada', () => {
    expect(ids(slotsOf([], 3))).toEqual([null, null, null])
  })

  it('una serie registrada nunca desaparece, aunque haya menos planeadas', () => {
    expect(ids(slotsOf([s('a', 'work', 0), s('c', 'work', 2)], 2))).toEqual(['a', null, 'c'])
  })

  it('dos series con la misma posicion se ven las dos', () => {
    expect(ids(slotsOf([s('a', 'work', 0), s('b', 'work', 0)], 2))).toEqual(['a', 'b'])
  })
})

describe('quitar una fila', () => {
  const slots = slotsOf([s('a', 'work', 0), s('c', 'work', 2)], 3)

  it('quita la ultima sin registrar y recorre las de despues', () => {
    const at = lastPendingSlot(slots)
    expect(at).toBe(1)
    expect(shiftAfterRemoval(slots, at)).toEqual([s('c', 'work', 1)])
  })

  it('con todas registradas no hay nada que quitar', () => {
    expect(lastPendingSlot([s('a', 'work', 0)])).toBe(-1)
  })
})

describe('nextRowKey', () => {
  const row = (key: string, done: boolean) => ({ key, type: key.startsWith('w:') ? 'warmup' as const : 'work' as const, done })

  it('empieza por el calentamiento', () => {
    expect(nextRowKey([row('w:0', false), row('t:0', false)])).toBe('w:0')
  })

  it('si te saltaste el calentamiento, sigue la segunda serie de trabajo', () => {
    expect(nextRowKey([row('w:0', false), row('t:0', true), row('t:1', false)])).toBe('t:1')
  })

  it('con el trabajo terminado no vuelve a pedir calentamientos', () => {
    expect(nextRowKey([row('w:0', false), row('t:0', true)])).toBeNull()
  })
})

describe('visibleRowKey', () => {
  it('sin descanso abre la serie que sigue', () => {
    expect(visibleRowKey({ openKey: null, firstIncomplete: 'work:1', resting: false })).toBe('work:1')
  })

  it('descansando no abre ninguna, para que nada tape el boton de guardar', () => {
    expect(visibleRowKey({ openKey: null, firstIncomplete: 'work:1', resting: true })).toBeNull()
  })

  it('la que tocaste se abre siempre', () => {
    expect(visibleRowKey({ openKey: 'work:0', firstIncomplete: 'work:1', resting: true })).toBe('work:0')
  })
})

describe('openKeyAfterRemoval', () => {
  it('quitar la ultima no mueve la que tienes abierta', () => {
    expect(openKeyAfterRemoval('work:0', 'work', 2, [false, false, false])).toBe('work:0')
  })
  it('se recorre si la quitada iba antes', () => {
    expect(openKeyAfterRemoval('work:2', 'work', 1, [true, false, false])).toBe('work:1')
  })
  it('si era la abierta, abre otra pendiente en vez de volver al calentamiento', () => {
    expect(openKeyAfterRemoval('work:2', 'work', 2, [false, true, false])).toBe('work:0')
    expect(openKeyAfterRemoval('work:1', 'work', 1, [true, false])).toBeNull()
  })
  it('quitar un calentamiento no cierra la serie de trabajo', () => {
    expect(openKeyAfterRemoval('work:0', 'warmup', 1, [false, false])).toBe('work:0')
    expect(openKeyAfterRemoval(null, 'work', 1, [false, false])).toBeNull()
  })
})
