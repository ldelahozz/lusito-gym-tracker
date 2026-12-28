import { useMemo } from 'react'
import { useData } from '@/core/sync/data-context'
import { findSessionNote } from '@/core/sync/selectors'

/** La nota de hoy y la ultima de antes, para un ejercicio. null si no hay. */
export function useSessionNote(sessionId: string, exerciseId: string) {
  const { state } = useData()
  return useMemo(() => {
    const textIn = (id: string) => findSessionNote(state, id, exerciseId)?.text.trim() || null
    const before = Object.values(state.sessions)
      .filter((session) => !session.deleted && session.id !== sessionId)
      .sort((a, b) => b.startedAt - a.startedAt)
    let previous: string | null = null
    for (const session of before) {
      previous = textIn(session.id)
      if (previous) break
    }
    return { today: textIn(sessionId), previous }
  }, [state, sessionId, exerciseId])
}
