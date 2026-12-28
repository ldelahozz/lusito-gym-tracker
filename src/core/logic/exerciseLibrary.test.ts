import { describe, expect, it } from 'vitest'
import { ART_NAMES, EXERCISE_ART_KEYS, displayName, exerciseArt } from './exerciseArt'
import { filterLibrary, findByAnyName, libraryItems, mainGroupOf } from './exerciseLibrary'

const legPress = { id: '1', name: 'Leg Press' }
const mine = { id: '2', name: 'Peso muerto' }

describe('nombres en español', () => {
  it('cada dibujo tiene nombre, sin repetir, y el nombre encuentra su dibujo', () => {
    expect(Object.keys(ART_NAMES).sort()).toEqual([...EXERCISE_ART_KEYS].sort())
    expect(new Set(Object.values(ART_NAMES)).size).toBe(EXERCISE_ART_KEYS.length)
    for (const [art, name] of Object.entries(ART_NAMES)) expect(exerciseArt(name)).toBe(art)
  })
  it('traduce los conocidos y deja igual los demas', () => {
    expect(displayName(legPress)).toBe('Prensa')
    expect(displayName({ name: 'Perfect Squat' })).toBe('Sentadilla perfecta')
    expect(exerciseArt('Sentadilla perfecta')).toBe('sentadilla-maquina')
    expect(displayName(mine)).toBe('Peso muerto')
  })
  it('lo que renombraste a mano se respeta', () => {
    expect(displayName({ name: 'Leg Press', ownName: true })).toBe('Leg Press')
  })
})

describe('biblioteca', () => {
  it('no ofrece como nuevo un dibujo que ya usas', () => {
    const { mine: own, more } = libraryItems([legPress, mine])
    expect(own.map((item) => item.name)).toEqual(['Peso muerto', 'Prensa'])
    expect(own[1].original).toBe('Leg Press')
    expect(more.some((item) => item.art === 'prensa')).toBe(false)
    expect(more).toHaveLength(EXERCISE_ART_KEYS.length - 1)
  })
  it('si estaba archivado, ofrece ese mismo para no partir el historial', () => {
    const { mine: own, more } = libraryItems([{ ...legPress, archived: true }])
    expect(own).toEqual([])
    expect(more.find((item) => item.art === 'prensa')?.exercise?.id).toBe('1')
  })
  it('todos los dibujos caen en algun grupo', () => {
    expect(libraryItems([]).more.filter((item) => item.groups.length === 0)).toEqual([])
  })
  it('filtra por grupo y busca en español o en ingles', () => {
    const { mine: own, more } = libraryItems([legPress, mine])
    expect(filterLibrary(own, '', 'pierna').map((item) => item.name)).toEqual(['Prensa'])
    expect(filterLibrary(own, 'leg press', 'pecho').map((item) => item.name)).toEqual(['Prensa'])
    expect(filterLibrary(more, 'jalon cerrado', null).map((item) => item.art)).toEqual(['jalon-cerrado'])
  })
  it('encuentra el existente por cualquiera de sus nombres', () => {
    expect(findByAnyName([legPress], 'prensa')?.id).toBe('1')
    expect(findByAnyName([legPress], 'LEG press')?.id).toBe('1')
    expect(findByAnyName([legPress], ' ')).toBeUndefined()
    expect(mainGroupOf(legPress)).toBe('pierna')
    expect(mainGroupOf(mine)).toBeNull()
  })
})
