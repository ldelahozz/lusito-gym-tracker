import { useMemo } from 'react'
import { routineTones, type RoutineTone } from '@/core/logic/tones'
import { useData } from '@/core/sync/data-context'

/** Devuelve una funcion que dice el color de una rutina. Azul si ya no existe. */
export function useRoutineTones(): (routineId: string | null | undefined) => RoutineTone {
  const { state } = useData()
  const tones = useMemo(() => routineTones(Object.values(state.routines)), [state.routines])
  return (routineId) => (routineId ? tones[routineId] : undefined) ?? 'azul'
}
