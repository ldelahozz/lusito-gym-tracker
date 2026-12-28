import { useState } from 'react'
import { ArrowLeftRight, Check, Flag, MoreHorizontal, NotebookPen, PanelBottom, Plus, Repeat, SkipForward, Undo2 } from 'lucide-react'
import { useChrome } from '@/app/chrome-context'
import { ActionSheet } from '@/core/ui/ActionSheet'
import { Button } from '@/core/ui/Button'
import { ConfirmDialog } from '@/core/ui/ConfirmDialog'
import { IconButton } from '@/core/ui/IconButton'
import { InfoTip } from '@/core/ui/InfoTip'
import { Modal } from '@/core/ui/Modal'
import { cn } from '@/core/ui/cn'
import { canFloat } from '@/core/floatingTimer'
import { formatDate, formatDateTime, formatWeight } from '@/core/logic/format'
import type { Session } from '@/core/model/types'
import { ExercisePicker } from '@/features/routines/ExercisePicker'
import { ExerciseGuideButton } from './ExerciseGuideButton'
import { ExerciseListSheet } from './ExerciseListSheet'
import { NotesPanel, PreviousNote } from './NotesPanel'
import { useSessionNote } from './useSessionNote'
import { RestPanel } from './RestPanel'
import { SessionHeader } from './SessionHeader'
import { SetChips } from './SetChips'
import { SetEditor } from './SetEditor'
import { UndoStrip } from './UndoStrip'
import type { ActiveSessionState } from './session-state'
import { useActiveSession, type SessionSummary } from './useActiveSession'
import { useSwipe } from './useSwipe'

/** Una linea de contexto, la mas importante: menos texto a la vez. */
function Hint({ flow }: { flow: ActiveSessionState }) {
  if (flow.isSkipped) return null
  const line = 'flex items-center gap-2 text-sm text-soft'
  if (flow.workDone === 0 && flow.suggestion?.kind === 'increase') {
    return (
      <div className="flex items-center gap-2">
        <p className="flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold text-accent-hi">
          Hoy sube {formatWeight(flow.suggestion.increment)} kg
          <InfoTip topic="suggestion" />
        </p>
        {flow.suggestionApplied ? (
          <span className="flex h-11 items-center gap-1 text-sm text-accent-hi">
            <Check size={15} />
            Aplicado
          </span>
        ) : (
          <Button size="sm" onClick={flow.applySuggestion}>
            Aplicar
          </Button>
        )}
      </div>
    )
  }
  if (flow.swappedFromName) {
    return (
      <p className={line}>
        <ArrowLeftRight size={15} className="shrink-0 text-muted" />
        Solo hoy, en lugar de {flow.swappedFromName}
      </p>
    )
  }
  if (flow.lastSkip && flow.workDone === 0) {
    return (
      <p className={line}>
        <SkipForward size={15} className="shrink-0 text-muted" />
        La vez pasada ({formatDate(flow.lastSkip.startedAt)}) te lo saltaste
      </p>
    )
  }
  // Es un consejo del peso de trabajo: en el calentamiento confundiria.
  if (flow.suggestionNote && flow.workDone === 0 && flow.visibleRow?.type === 'work') {
    return (
      <p className={line}>
        <span>{flow.suggestionNote}</span>
        <InfoTip topic="suggestion" />
      </p>
    )
  }
  return null
}

/** El boton de abajo: siempre la accion que toca, siempre en el mismo lugar. */
function MainAction({ flow, onAsk }: { flow: ActiveSessionState; onAsk: () => void }) {
  const row = flow.visibleRow
  if (flow.showRest) {
    return (
      <Button size="xl" block onClick={flow.skipRest}>
        Saltar descanso
      </Button>
    )
  }
  if (flow.link && !flow.isSkipped && row) {
    const draft = flow.draftOf(row)
    if (row.type === 'work' && draft.rir === null) {
      return (
        <Button size="xl" block onClick={onAsk}>
          Falta: ¿cuántas más?
        </Button>
      )
    }
    return (
      // Dice justo lo que se va a anotar: se revisa sin buscar arriba.
      <Button variant="solid" size="xl" block className="tabular-nums" onClick={() => flow.tryCompleteRow(row)}>
        {row.log ? 'Corregir a' : 'Guardar'} {formatWeight(draft.weightKg)} kg &times; {draft.reps}
      </Button>
    )
  }
  if (flow.nextName) {
    return (
      <Button variant="solid" size="xl" block onClick={flow.goNext}>
        <span className="truncate">Sigue: {flow.nextName}</span>
      </Button>
    )
  }
  return (
    <Button variant="solid" size="xl" block onClick={() => flow.setConfirmFinish(true)}>
      <Flag size={19} />
      Finalizar sesión
    </Button>
  )
}

/** Entrenar: un ejercicio, una serie y un boton. La logica vive en useActiveSession. */
export function ActiveSession({
  session,
  onFinished,
  onDiscard,
}: {
  session: Session
  onFinished: (summary: SessionSummary) => void
  /** Terminar sin ninguna serie anotada: la sesion no se guarda. */
  onDiscard: (session: Session) => void
}) {
  const flow = useActiveSession({ session, onFinished, onDiscard })
  const { hideNav, setHideNav } = useChrome()
  const { ref: swipeRef, handlers } = useSwipe(flow.exerciseIndex, flow.links.length, flow.goToExercise)
  const [menuOpen, setMenuOpen] = useState(false)
  const [listOpen, setListOpen] = useState(false)
  const [notesOpen, setNotesOpen] = useState(false)
  /** Serie en la que se toco guardar sin decir cuantas mas podia. */
  const [askedFor, setAskedFor] = useState<string | null>(null)
  const { today: todayNote, previous: previousNote } = useSessionNote(session.id, flow.exerciseId)

  const { link, rows, visibleRow, activeRow } = flow
  const rowId = visibleRow ? `${flow.exerciseId}:${visibleRow.key}` : null
  const rowsOf = (type: 'warmup' | 'work') => rows.filter((row) => row.type === type)
  const warmups = rowsOf('warmup')
  const works = rowsOf('work')
  // Ya trabajando, un calentamiento sin hacer solo estorba. Se puede agregar desde el menu.
  const showWarmups = flow.workDone === 0 || warmups.some((row) => row.log)
  const doneWork = works.filter((row) => row.log)

  const headline = !visibleRow
    ? `${flow.workDone} de ${works.length} series`
    : visibleRow.type === 'warmup'
      ? `Calentamiento ${visibleRow.position} de ${warmups.length}, opcional`
      : `Serie ${visibleRow.position} de ${works.length}`
  const target = visibleRow ? visibleRow.targetText : (works[0]?.targetText ?? null)

  /** Lo que se usa de vez en cuando vive en un menu, para dejar limpia la pantalla. */
  const menuActions = [
    ...(flow.canSwapNow
      ? flow.swappedFromName
        ? [{ icon: Undo2, label: 'Volver al ejercicio original', onSelect: () => flow.swapExercise(null) }]
        : [{ icon: ArrowLeftRight, label: 'Cambiar ejercicio solo por hoy', onSelect: () => flow.setSwapping(true) }]
      : []),
    ...(flow.workDone === 0 && !flow.isSkipped
      ? [{ icon: SkipForward, label: 'Saltar este ejercicio', onSelect: flow.skipExercise }]
      : []),
    ...(showWarmups
      ? []
      : [
          {
            icon: Plus,
            label: 'Hacer un calentamiento',
            onSelect: () => {
              if (!warmups.some((row) => !row.log)) flow.addSet('warmup')
              flow.openRow(warmups.find((row) => !row.log)?.key ?? `warmup:${warmups.length}`)
            },
          },
        ]),
    ...(activeRow
      ? [
          {
            icon: Repeat,
            label:
              activeRow.type === 'work'
                ? `Pasar la serie ${activeRow.position} a calentamiento`
                : `Pasar el calentamiento ${activeRow.position} a serie de trabajo`,
            onSelect: () => flow.switchType(activeRow),
          },
        ]
      : []),
    {
      icon: PanelBottom,
      label: hideNav ? 'Mostrar el menú de abajo' : 'Ocultar el menú de abajo',
      onSelect: () => setHideNav(!hideNav),
    },
    { icon: Flag, label: 'Finalizar sesión', onSelect: () => flow.setConfirmFinish(true) },
  ]

  return (
    <div
      className={cn(
        'flex flex-col bg-canvas',
        // Justo el alto de la pantalla: el dibujo se encoge antes que obligar a desplazarse.
        hideNav
          ? 'min-h-[calc(100dvh/var(--page-zoom,1))]'
          : 'min-h-[calc(100dvh/var(--page-zoom,1)-5rem-env(safe-area-inset-bottom))] md:min-h-[calc(100dvh/var(--page-zoom,1))]',
      )}
    >
      <SessionHeader flow={flow} onOpenList={() => setListOpen(true)} />

      <div ref={swipeRef} {...handlers} className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4">
        {!link ? (
          <p className="py-16 text-center text-muted">Esta rutina no tiene ejercicios.</p>
        ) : (
          <div
            key={flow.exerciseId}
            className="flex flex-1 flex-col gap-2 animate-slide-in"
            style={{ '--dir': flow.slideDir } as React.CSSProperties}
          >
            <ExerciseGuideButton exerciseId={flow.exerciseId} exerciseName={flow.exerciseName} />

            <div className="flex items-start gap-1">
              <div className="min-w-0 flex-1">
                <h1 className="text-[26px] font-bold leading-tight tracking-tight text-balance break-words line-clamp-2">
                  {flow.exerciseName}
                </h1>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-soft tabular-nums">
                  {headline}
                  {target && <span className="text-accent-hi">Meta {target}</span>}
                  {target && visibleRow && <InfoTip topic="repRange" />}
                </p>
              </div>
              <IconButton
                icon={NotebookPen}
                label={todayNote ? 'Ver tu nota de hoy' : 'Escribir una nota'}
                className={todayNote ? 'text-orchid' : undefined}
                onClick={() => {
                  flow.cancelAdvance()
                  setNotesOpen(true)
                }}
              />
              <IconButton
                icon={MoreHorizontal}
                label="Opciones del ejercicio"
                size={22}
                className="-mr-2"
                onClick={() => setMenuOpen(true)}
              />
            </div>

            {previousNote && flow.workDone === 0 && (
              <button
                type="button"
                onClick={() => setNotesOpen(true)}
                aria-label={`Tu nota de la vez pasada: ${previousNote}`}
                className="min-h-8 truncate text-left text-sm text-orchid"
              >
                Tu nota: {previousNote}
              </button>
            )}
            {/* Recien guardada una serie, lo que importa es poder deshacerla. */}
            {(!flow.savedText || flow.suggestion?.kind === 'increase') && <Hint flow={flow} />}

            {!flow.isSkipped && (
              <div>
                {showWarmups && (
                  <SetChips
                    type="warmup"
                    rows={warmups}
                    currentKey={activeRow?.key ?? null}
                    recordSetIds={flow.recordSetIds}
                    canRemove={flow.canRemove('warmup')}
                    onOpen={flow.openRow}
                    onAdd={() => flow.addSet('warmup')}
                    onRemove={() => flow.removeSet('warmup')}
                  />
                )}
                <SetChips
                  type="work"
                  rows={works}
                  currentKey={activeRow?.key ?? null}
                  recordSetIds={flow.recordSetIds}
                  canRemove={flow.canRemove('work')}
                  onOpen={flow.openRow}
                  onAdd={() => flow.addSet('work')}
                  onRemove={() => flow.removeSet('work')}
                />
              </div>
            )}

            {flow.savedText && <UndoStrip text={flow.savedText} onUndo={flow.undoSaved} />}

            {flow.isSkipped ? (
              <div className="flex flex-col items-center gap-2 py-8 text-center">
                <p className="text-body text-soft">Saltaste este ejercicio</p>
                <Button onClick={flow.unskipExercise}>
                  <Undo2 size={17} />
                  Hacerlo
                </Button>
              </div>
            ) : flow.restTimer && flow.showRest ? (
              <RestPanel
                timer={flow.restTimer}
                now={flow.now}
                nextUp={flow.nextUp}
                onAdjust={flow.adjustRestBy}
                onFloat={canFloat() ? flow.openFloat : undefined}
              />
            ) : visibleRow ? (
              <SetEditor
                key={rowId}
                row={visibleRow}
                draft={flow.draftOf(visibleRow)}
                weightStep={flow.weightStep}
                asked={askedFor === rowId}
                onChange={(draft) => flow.setDraftOf(visibleRow, draft)}
                onDelete={() => flow.deleteRow(visibleRow)}
                onSkipWarmup={flow.skipWarmup}
              />
            ) : (
              <div className="py-4 text-center">
                <p className="font-display text-lg font-bold">Ejercicio terminado</p>
                <p className="mt-1 text-sm text-soft tabular-nums">
                  {doneWork.map((row) => row.log && `${formatWeight(row.log.weightKg)} kg × ${row.log.reps}`).join(', ')}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      <footer
        className={cn(
          'sticky z-10 bg-canvas',
          hideNav ? 'bottom-0 pb-safe' : 'bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-0',
        )}
      >
        <div className="mx-auto max-w-xl px-4 pb-4 pt-2 [@media(max-height:720px)]:pb-2">
          <MainAction flow={flow} onAsk={() => setAskedFor(rowId)} />
        </div>
      </footer>

      <ActionSheet open={menuOpen} title={flow.exerciseName} onClose={() => setMenuOpen(false)} actions={menuActions} />

      <Modal open={notesOpen} onClose={() => setNotesOpen(false)} title="Notas" description={flow.exerciseName}>
        <PreviousNote text={previousNote} />
        <NotesPanel sessionId={session.id} exerciseId={flow.exerciseId} />
        <Button variant="solid" size="lg" onClick={() => setNotesOpen(false)}>
          Listo
        </Button>
      </Modal>

      <ExerciseListSheet
        open={listOpen}
        title={flow.routineName}
        items={flow.segments}
        onClose={() => setListOpen(false)}
        onPick={(index) => {
          setListOpen(false)
          flow.goToExercise(index)
        }}
        onFinish={() => {
          setListOpen(false)
          flow.setConfirmFinish(true)
        }}
      />

      <Modal
        open={flow.swapping}
        onClose={() => flow.setSwapping(false)}
        title="Cambiar solo por hoy"
        description={`¿Qué harás en lugar de ${flow.exerciseName}? Se queda con sus series, rangos y descansos. Tu rutina no cambia.`}
      >
        <ExercisePicker onPick={(exerciseId, name) => flow.swapExercise(exerciseId, name)} placeholder="Busca o escribe el ejercicio" />
      </Modal>

      <ConfirmDialog
        open={flow.doubtText !== null}
        title="¿Está bien este número?"
        description={flow.doubtText ?? undefined}
        cancelLabel="Corregir"
        confirmLabel="Sí, guardar"
        onCancel={flow.cancelDoubt}
        onConfirm={flow.confirmDoubt}
      />

      <ConfirmDialog
        open={flow.confirmFinish}
        title={flow.nothingLogged ? 'No anotaste ninguna serie' : 'Finalizar sesión'}
        description={
          flow.nothingLogged
            ? 'Si la descartas, no se guarda y no cuenta como día entrenado.'
            : flow.pendingWorkSets > 0
              ? `Quedan ${flow.pendingWorkSets} series sin registrar. Puedes terminar igual: se guarda lo que sí hiciste, y los ejercicios sin ninguna serie quedan como saltados.`
              : 'Se guarda la duración y todo lo registrado.'
        }
        cancelLabel={flow.nothingLogged ? 'Seguir aquí' : 'Cancelar'}
        confirmLabel={flow.nothingLogged ? 'Descartar' : 'Finalizar'}
        onCancel={() => flow.setConfirmFinish(false)}
        onConfirm={flow.nothingLogged ? flow.discardSession : () => flow.finishSession()}
      />

      <Modal
        open={flow.forgotten}
        onClose={flow.continueSession}
        title="¿Sigues entrenando?"
        description={
          flow.nothingLogged
            ? `Dejaste abierta esta sesión de ${flow.routineName} (${formatDateTime(session.startedAt)}) sin anotar series.`
            : `Dejaste abierta tu sesión de ${flow.routineName}. Tu última serie fue el ${formatDateTime(flow.lastSet)}. Si la terminas, se guarda con esa hora.`
        }
      >
        <div className="flex flex-col gap-2">
          <Button variant="solid" size="lg" onClick={flow.nothingLogged ? flow.discardSession : () => flow.finishSession(flow.lastSet)}>
            {flow.nothingLogged ? 'Descartarla' : 'Terminarla'}
          </Button>
          <Button size="lg" onClick={flow.continueSession}>
            Seguir entrenando
          </Button>
        </div>
      </Modal>
    </div>
  )
}
