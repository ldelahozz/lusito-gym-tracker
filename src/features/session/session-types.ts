import type { SetLog, SetType } from '@/core/model/types'

export type SetValues = {
  weightKg: number
  reps: number
  rir: number
}

/** Lo que se esta anotando. El RIR es null hasta que la persona lo elige. */
export type SetDraft = Omit<SetValues, 'rir'> & { rir: number | null }

export type Row = {
  key: string
  type: SetType
  /** Numero visible para la persona (1, 2, 3...). */
  position: number
  /** Posicion interna dentro de su tipo (0, 1, 2...). */
  index: number
  log: SetLog | undefined
  /** La misma serie de la vez pasada, para comparar. */
  previous: SetValues | null
  /** Meta de esa serie segun la rutina ("6-8 · RIR 2"). */
  targetText: string | null
  defaults: SetDraft
}
