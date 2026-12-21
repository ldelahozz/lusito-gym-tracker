import { useEffect, useMemo, useState } from 'react'
import { NotebookPen } from 'lucide-react'
import { newId } from '@/core/model/ids'
import { useData } from '@/core/sync/data-context'
import { findSessionNote } from '@/core/sync/selectors'

type Props = {
  sessionId: string
  exerciseId: string
}

/** Lo que anotaste la vez pasada, a la vista antes de empezar el ejercicio. */
export function PreviousNote({ sessionId, exerciseId }: Props) {
  const { state } = useData()

  const previousNote = useMemo(() => {
    const sessions = Object.values(state.sessions)
      .filter((session) => !session.deleted && session.id !== sessionId)
      .sort((a, b) => b.startedAt - a.startedAt)
    for (const session of sessions) {
      const found = findSessionNote(state, session.id, exerciseId)
      if (found?.text.trim()) return found.text.trim()
    }
    return null
  }, [state, sessionId, exerciseId])

  if (!previousNote) return null
  return (
    <div data-tone="orquidea" className="surface-tint flex gap-3 rounded-control px-3.5 py-3">
      <NotebookPen size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-tone" />
      <div className="min-w-0">
        <p className="text-sm font-semibold text-tone-hi">Tu nota de la vez pasada</p>
        <p className="note-text whitespace-pre-line break-words">{previousNote}</p>
      </div>
    </div>
  )
}

/** Nota de hoy: siempre lista para escribir, se guarda sola al salir del campo. */
export function NotesPanel({ sessionId, exerciseId }: Props) {
  const { state, save } = useData()
  const [text, setText] = useState('')
  const note = findSessionNote(state, sessionId, exerciseId)

  useEffect(() => {
    setText(note?.text ?? '')
  }, [note?.text, exerciseId])

  const commit = () => {
    const clean = text.trim()
    if (clean === (note?.text ?? '')) return
    if (note) {
      save('sessionNotes', { ...note, text: clean })
    } else if (clean) {
      save('sessionNotes', { id: newId(), sessionId, exerciseId, text: clean })
    }
  }

  return (
    <label data-tone="orquidea" className="flex flex-col gap-2">
      <span className="section-label flex items-center gap-2 px-1">
        <NotebookPen size={17} aria-hidden="true" className="text-tone" />
        Nota de hoy
      </span>
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={commit}
        rows={2}
        placeholder="Cómo se sintió, qué ajustar la próxima vez..."
        className="surface-well w-full resize-none rounded-control p-3.5 font-[380] leading-relaxed text-text placeholder:text-muted focus:border-tone-dim focus:outline-none [field-sizing:content]"
      />
    </label>
  )
}
