import { useEffect, useMemo, useRef, useState } from 'react'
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

/** Pausa al escribir tras la que la nota se guarda. */
const SAVE_AFTER_MS = 700

/** Nota de hoy: se guarda sola mientras escribes, y tambien si cambias de ejercicio a medias. */
export function NotesPanel({ sessionId, exerciseId, onFocus }: Props & { onFocus?: () => void }) {
  const { state, save } = useData()
  const [text, setText] = useState('')
  const note = findSessionNote(state, sessionId, exerciseId)

  useEffect(() => {
    const saved = note?.text ?? ''
    // Lo que se acaba de guardar es lo que estas escribiendo: no se toca el campo.
    setText((current) => (current.trim() === saved ? current : saved))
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

  // Siempre la version mas reciente, para guardar desde el reloj o al salir.
  const latest = useRef(commit)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => {
    latest.current = commit
  })
  useEffect(() => {
    // Al deslizar a otro ejercicio el campo desaparece sin avisar: se guarda aqui.
    const flush = () => {
      window.clearTimeout(timer.current)
      latest.current()
    }
    document.addEventListener('visibilitychange', flush)
    return () => {
      document.removeEventListener('visibilitychange', flush)
      flush()
    }
  }, [])

  return (
    <label data-tone="orquidea" className="flex flex-col gap-2">
      <span className="section-label flex items-center gap-2 px-1">
        <NotebookPen size={17} aria-hidden="true" className="text-tone" />
        Nota de hoy
      </span>
      <textarea
        value={text}
        onFocus={onFocus}
        onChange={(event) => {
          setText(event.target.value)
          window.clearTimeout(timer.current)
          timer.current = window.setTimeout(() => latest.current(), SAVE_AFTER_MS)
        }}
        onBlur={commit}
        rows={2}
        placeholder="Cómo se sintió, qué ajustar la próxima vez..."
        className="surface-well w-full resize-none rounded-control p-3.5 leading-relaxed text-text placeholder:text-muted focus:border-tone-dim focus:outline-none [field-sizing:content]"
      />
    </label>
  )
}
