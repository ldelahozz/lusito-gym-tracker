/**
 * Orden de las series dentro de un ejercicio.
 *
 * Las series se numeran 0, 1, 2... dentro de su tipo (calentamiento por un lado,
 * trabajo por otro). Si borras una del medio o cambias una de tipo, hay que
 * renumerar para que no queden huecos: de eso se encarga esto.
 */

export type SetType = 'warmup' | 'work'

export type IndexedSet = {
  id: string
  type: SetType
  setIndex: number
}

/**
 * Devuelve SOLO las series cuya posicion cambia para dejar la numeracion
 * seguida dentro de cada tipo. Si ya estaba bien, devuelve una lista vacia.
 */
export function renumberSets<T extends IndexedSet>(sets: readonly T[]): T[] {
  const changed: T[] = []

  for (const type of ['warmup', 'work'] as const) {
    const ofType = sets
      .filter((set) => set.type === type)
      .sort((a, b) => a.setIndex - b.setIndex || a.id.localeCompare(b.id))

    ofType.forEach((set, position) => {
      if (set.setIndex !== position) changed.push({ ...set, setIndex: position })
    })
  }

  return changed
}

/**
 * Cambia una serie de calentamiento a trabajo (o al reves), dejandola al final
 * de su nuevo grupo, y renumera lo que haga falta.
 * Devuelve todas las series que hay que guardar.
 */
export function switchSetType<T extends IndexedSet>(sets: readonly T[], setId: string): T[] {
  const target = sets.find((set) => set.id === setId)
  if (!target) return []

  const newType: SetType = target.type === 'warmup' ? 'work' : 'warmup'
  const lastIndexOfNewType = sets
    .filter((set) => set.type === newType && set.id !== setId)
    .reduce((max, set) => Math.max(max, set.setIndex), -1)

  const moved = { ...target, type: newType, setIndex: lastIndexOfNewType + 1 }
  const rest = sets.filter((set) => set.id !== setId)
  const renumbered = renumberSets([...rest, moved])

  // El movido siempre se guarda; los demas solo si cambiaron de posicion.
  const others = renumbered.filter((set) => set.id !== setId)
  const movedFinal = renumbered.find((set) => set.id === setId) ?? moved
  return [movedFinal, ...others]
}

/**
 * Las filas de un tipo: cada serie registrada en su lugar y null donde falta.
 * Ninguna serie registrada se queda sin fila: si dos traen la misma posicion
 * (paso en dos dispositivos), la segunda va al siguiente lugar libre.
 */
export function slotsOf<T extends IndexedSet>(logs: readonly T[], planned: number): Array<T | null> {
  const slots: Array<T | null> = Array.from({ length: Math.max(0, planned) }, () => null)
  for (const log of [...logs].sort((a, b) => a.setIndex - b.setIndex || a.id.localeCompare(b.id))) {
    let at = Math.max(0, log.setIndex)
    while (slots[at]) at += 1
    while (slots.length <= at) slots.push(null)
    slots[at] = log
  }
  return slots
}

/** Lugar que se quita con el boton de menos: el ultimo sin registrar, o -1 si no hay. */
export function lastPendingSlot(slots: ReadonlyArray<IndexedSet | null>): number {
  for (let index = slots.length - 1; index >= 0; index -= 1) if (!slots[index]) return index
  return -1
}

/** Series que se recorren un lugar al quitar una fila vacia. Solo devuelve las que cambian. */
export function shiftAfterRemoval<T extends IndexedSet>(slots: ReadonlyArray<T | null>, removed: number): T[] {
  const changed: T[] = []
  slots.forEach((log, index) => {
    if (log && index > removed) changed.push({ ...log, setIndex: index - 1 })
  })
  return changed
}

/**
 * La serie que sigue. Con una serie de trabajo hecha, los calentamientos que
 * falten ya no se piden: te los saltaste, y no hay que volver atras.
 */
export function nextRowKey(rows: ReadonlyArray<{ key: string; type: SetType; done: boolean }>): string | null {
  const working = rows.some((row) => row.type === 'work' && row.done)
  return rows.find((row) => !row.done && (row.type === 'work' || !working))?.key ?? null
}

/**
 * Que serie se muestra abierta. La que tocaste manda; si no, la que sigue,
 * salvo que estes descansando.
 */
export function visibleRowKey(params: {
  openKey: string | null
  firstIncomplete: string | null
  resting: boolean
}): string | null {
  return params.openKey ?? (params.resting ? null : params.firstIncomplete)
}

/**
 * Que serie queda abierta al quitar otra. Si era posterior, se recorre con las demas;
 * si era la misma, se abre otra pendiente de su tipo. Asi, quitar una serie de trabajo
 * no te regresa al calentamiento que decidiste saltar.
 */
export function openKeyAfterRemoval(
  openKey: string | null,
  type: SetType,
  removed: number,
  done: readonly boolean[],
): string | null {
  if (!openKey?.startsWith(`${type}:`)) return openKey
  const open = Number(openKey.slice(type.length + 1))
  if (open < removed) return openKey
  if (open > removed) return `${type}:${open - 1}`
  const left = done.filter((_, index) => index !== removed)
  const ahead = left.findIndex((isDone, index) => index >= removed && !isDone)
  const next = ahead >= 0 ? ahead : left.indexOf(false)
  return next >= 0 ? `${type}:${next}` : null
}
