import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeftRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Flag,
  ListChecks,
  MoreHorizontal,
  PanelBottom,
  Pause,
  Play,
  Repeat,
  SkipForward,
  Timer,
  TrendingUp,
  Undo2,
} from 'lucide-react'
import { ActionSheet } from '@/core/ui/ActionSheet'
import { Button } from '@/core/ui/Button'
import { ConfirmDialog } from '@/core/ui/ConfirmDialog'
import { Modal } from '@/core/ui/Modal'
import { IconButton } from '@/core/ui/IconButton'
import { InfoTip } from '@/core/ui/InfoTip'
import { cn } from '@/core/ui/cn'
import { useToast } from '@/core/ui/toast-context'
import { setTraining } from '@/core/appUpdate'
import { useChrome } from '@/app/chrome-context'
import { SyncIndicator } from '@/app/SyncIndicator'
import { unlockAudio, notifyRestFinished, restFinishedFeedback, tapFeedback, vibrate } from '@/core/feedback'
import { formatDate, formatDateTime, formatDuration, formatRepRange, formatWeight } from '@/core/logic/format'
import { equivalentPreviousSet, prefillFor, previousSessionSets } from '@/core/logic/prefill'
import {
  adjustRest,
  isFinished,
  remainingMs,
  startRest,
  type RestTimer,
} from '@/core/logic/restTimer'
import { canFloat, closeFloating, isFloating, openFloating } from '@/core/floatingTimer'
import { detectRecords, recordMessage, topRecord, type PrSet } from '@/core/logic/prs'
import { setDoubt } from '@/core/logic/setCheck'
import {
  lastPendingSlot,
  nextRowKey,
  shiftAfterRemoval,
  slotsOf,
  switchSetType,
  visibleRowKey,
} from '@/core/logic/setRows'
import { sessionOutcome, type SessionOutcome } from '@/core/logic/plainProgress'
import { sessionsWithSets } from '@/core/logic/progress'
import { finalSkipped, setSkipped, skippedLastTime, skippedOf } from '@/core/logic/skips'
import { canSwap, effectiveLinks, setSwap, swapsOf } from '@/core/logic/swaps'
import { suggestProgression } from '@/core/logic/suggest'
import {
  continueForgotten,
  endSession,
  isForgotten,
  isPaused,
  lastSetAt,
  pauseSession,
  resumeSession,
  sessionElapsedMs,
} from '@/core/logic/sessionDuration'
import { newId } from '@/core/model/ids'
import type { Session, SetLog, SetType } from '@/core/model/types'
import { useData } from '@/core/sync/data-context'
import { exerciseName, listRoutineExercises } from '@/core/sync/selectors'
import { useRoutineTones } from '@/core/useRoutineTones'
import { useNow } from '@/core/useNow'
import { useWakeLock } from '@/core/useWakeLock'
import { ExercisePicker } from '@/features/routines/ExercisePicker'
import { ExerciseListSheet, type ExerciseStatus } from './ExerciseListSheet'
import { NotesPanel, PreviousNote } from './NotesPanel'
import { RestBar } from './RestBar'
import { SetCounter } from './SetCounter'
import { UndoStrip } from './UndoStrip'
import { ExerciseGuideButton } from './ExerciseGuideButton'
import { SetRow, type SetDraft, type SetValues } from './SetRow'
import { clearSessionState, loadRestTimer, loadSessionPlan, saveRestTimer, saveSessionPlan } from './session-storage'

type Row = {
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

/** Dos toques mas seguidos que esto son un doble toque, no dos series. */
const DOUBLE_TAP_MS = 1000

/** Cuanto se queda el aviso "¡A la siguiente!" al terminar el descanso. */
const REST_DONE_LINGER_MS = 4000

export type SessionSummary = {
  routineName: string
  durationMs: number
  sets: number
  outcome: SessionOutcome
  records: number
  skipped: number
}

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
  const { state, settings, save, saveMany, remove } = useData()
  const { showToast } = useToast()
  const toneOf = useRoutineTones()
  const { setHideHeader, hideNav, setHideNav } = useChrome()
  const now = useNow(true)
  useWakeLock(true)

  // Una version nueva de la app espera a que termines.
  useEffect(() => {
    setTraining(true)
    return () => setTraining(false)
  }, [])

  // Modo enfoque: sin cabecera general ni barra de abajo mientras entrenas.
  useEffect(() => {
    setHideHeader(true)
    setHideNav(true)
    return () => {
      setHideHeader(false)
      setHideNav(false)
    }
  }, [setHideHeader, setHideNav])

  const routine = state.routines[session.routineId]
  // Con los cambios de hoy ya aplicados: si cambiaste un ejercicio, aqui ya es el nuevo.
  const links = useMemo(
    () => effectiveLinks(listRoutineExercises(state, session.routineId), session),
    [state, session],
  )

  const [plan, setPlan] = useState(() => loadSessionPlan(session.id))
  const [restTimer, setRestTimer] = useState<RestTimer | null>(() => loadRestTimer())
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, SetDraft>>({})
  const [confirmFinish, setConfirmFinish] = useState(false)
  const [swapping, setSwapping] = useState(false)
  /** Serie con un numero raro, en espera de que confirmes. */
  const [doubtFor, setDoubtFor] = useState<{ row: Row; text: string } | null>(null)
  const lastSavedAt = useRef(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const [listOpen, setListOpen] = useState(false)
  const alertedFor = useRef<number | null>(null)
  /** Salto automatico al siguiente ejercicio, pendiente de dispararse. */
  const advanceTimer = useRef<number | undefined>(undefined)
  /** Serie que arranco el descanso en curso: si se deshace, el descanso tambien. */
  const restStartedBy = useRef<string | null>(null)
  /** Ultima serie anotada: se puede deshacer hasta que guardes la siguiente. */
  const [lastSavedId, setLastSavedId] = useState<string | null>(null)
  /** Hacia que lado entra el ejercicio nuevo: 1 desde la derecha, -1 desde la izquierda. */
  const [slideDir, setSlideDir] = useState(1)
  /** Contenido que se mueve con el dedo al deslizar entre ejercicios. */
  const swipeRef = useRef<HTMLDivElement>(null)

  useEffect(() => () => window.clearTimeout(advanceTimer.current), [])

  /** Cualquier cosa que hagas a mano cancela el salto automatico. */
  const cancelAdvance = () => window.clearTimeout(advanceTimer.current)

  useEffect(() => saveSessionPlan(plan), [plan])
  useEffect(() => saveRestTimer(restTimer), [restTimer])

  const exerciseIndex = Math.min(plan.exerciseIndex, Math.max(0, links.length - 1))
  const link = links[exerciseIndex]
  const currentExerciseId = link?.exerciseId ?? ''
  const currentName = currentExerciseId ? exerciseName(state, currentExerciseId) : ''

  const allSets = useMemo(
    () => Object.values(state.setLogs).filter((log) => !log.deleted),
    [state.setLogs],
  )
  const sessionSets = useMemo(
    () => allSets.filter((log) => log.sessionId === session.id),
    [allSets, session.id],
  )
  const currentSets = useMemo(
    () => sessionSets.filter((log) => log.exerciseId === currentExerciseId),
    [sessionSets, currentExerciseId],
  )
  const previousSets = useMemo(() => {
    if (!currentExerciseId) return []
    return previousSessionSets(allSets, Object.values(state.sessions), currentExerciseId, session.id)
  }, [allSets, state.sessions, currentExerciseId, session.id])

  const planned = plan.rows[currentExerciseId] ?? {
    warmup: link?.warmupSets ?? 0,
    work: link?.workSets.length ?? 0,
  }

  const rows = useMemo<Row[]>(() => {
    if (!link) return []
    const build = (type: SetType): Row[] => {
      const slots = slotsOf(
        currentSets.filter((log) => log.type === type),
        type === 'warmup' ? planned.warmup : planned.work,
      )
      return slots.map((slot, index) => {
        const log = slot ?? undefined
        const previous = equivalentPreviousSet(previousSets, type, index)
        const target = type === 'work' ? (link.workSets[index] ?? null) : null
        return {
          key: `${type}:${index}`,
          type,
          position: index + 1,
          index,
          log,
          previous: previous
            ? { weightKg: previous.weightKg, reps: previous.reps, rir: previous.rir }
            : null,
          targetText: target ? `${formatRepRange(target.repsMin, target.repsMax)} · RIR ${target.rir}` : null,
          defaults: log
            ? { weightKg: log.weightKg, reps: log.reps, rir: log.rir }
            : {
                ...prefillFor({
                  previousSets,
                  currentSets,
                  type,
                  setIndex: index,
                  // Sin historial se arranca en el extremo bajo del rango.
                  planned: target ? { reps: target.repsMin, rir: target.rir } : null,
                }),
                // El esfuerzo de hoy se pregunta siempre: nunca llega ya marcado.
                rir: null,
              },
        }
      })
    }
    return [...build('warmup'), ...build('work')]
  }, [link, currentSets, previousSets, planned.warmup, planned.work])

  /** Series que rompieron algun record: la insignia se mantiene aunque cierres la app. */
  const recordSetIds = useMemo(() => {
    const ids = new Set<string>()
    for (const record of Object.values(state.personalRecords)) {
      if (!record.deleted) ids.add(record.setLogId)
    }
    return ids
  }, [state.personalRecords])

  const firstIncomplete = nextRowKey(rows.map((row) => ({ key: row.key, type: row.type, done: Boolean(row.log) })))
  const activeKey = openKey ?? firstIncomplete
  /**
   * Mientras descansas, el registro de la serie que sigue queda cerrado: asi la
   * barra del descanso nunca tapa el boton de guardar. Se abre solo al terminar,
   * o si lo tocas antes (y entonces el tiempo pasa a la cabecera).
   */
  const resting = restTimer !== null && !isFinished(restTimer, now)
  const visibleKey = visibleRowKey({ openKey, firstIncomplete, resting })
  const showRestBar = resting && openKey === null

  /**
   * La serie abierta siempre a la vista: al terminar una serie la pantalla baja
   * sola a la siguiente, sin quedar tapada por el descanso. Al cambiar de
   * ejercicio, vuelve arriba.
   */
  const hasLogged = currentSets.length > 0
  const lastScroll = useRef<{ exercise: string; key: string | null; open: boolean } | null>(null)
  useEffect(() => {
    const previous = lastScroll.current
    const open = visibleKey !== null
    lastScroll.current = { exercise: currentExerciseId, key: activeKey, open }
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    if (previous && previous.exercise !== currentExerciseId) {
      window.scrollTo({ top: 0, behavior })
      return
    }
    if (!activeKey || (previous?.key === activeKey && previous.open === open)) return
    // Recien abierto y sin series hechas: desde arriba, que se vean el nombre, el dibujo
    // y tu nota (si no, se queda a la altura en que estaba la lista de rutinas).
    if (!previous && !hasLogged) {
      window.scrollTo(0, 0)
      return
    }
    // Un instante despues: la serie recien abierta todavia se esta acomodando.
    const timer = window.setTimeout(() => {
      document.querySelector(`[data-set-key="${activeKey}"]`)?.scrollIntoView({ behavior, block: 'nearest' })
    }, 60)
    return () => window.clearTimeout(timer)
  }, [activeKey, visibleKey, currentExerciseId, hasLogged])
  const workDone = currentSets.filter((log) => log.type === 'work').length

  /** Ejercicios que marcaste como saltados en esta sesion. */
  const skipped = useMemo(() => skippedOf(session), [session])
  const isSkipped = skipped.includes(currentExerciseId) && workDone === 0
  /** Si la vez pasada de esta rutina te saltaste este ejercicio, para avisarte. */
  const lastSkip = useMemo(
    () =>
      currentExerciseId
        ? skippedLastTime({
            sessions: sessionsWithSets(Object.values(state.sessions), allSets),
            routineId: session.routineId,
            exerciseId: currentExerciseId,
            currentSessionId: session.id,
          })
        : null,
    [state.sessions, allSets, session.routineId, session.id, currentExerciseId],
  )

  const draftOf = (row: Row): SetDraft => drafts[`${currentExerciseId}:${row.key}`] ?? row.defaults

  const setDraftOf = (row: Row, draft: SetDraft) => {
    setDrafts((current) => ({ ...current, [`${currentExerciseId}:${row.key}`]: draft }))
  }

  /**
   * Al terminar el descanso, la cabecera dice "¡A la siguiente!" unos segundos y se
   * quita sola: no hace falta tocar "Listo". Si volviste a la app mucho despues,
   * ya no aparece.
   */
  useEffect(() => {
    if (!restTimer) return
    const endAt = restTimer.endAt
    const wait = Math.max(0, endAt + REST_DONE_LINGER_MS - Date.now())
    const timer = window.setTimeout(() => {
      setRestTimer((current) => (current && current.endAt === endAt ? null : current))
    }, wait)
    return () => window.clearTimeout(timer)
  }, [restTimer])

  /** Avisos cuando termina el descanso: vibracion, pitido y notificacion. */
  useEffect(() => {
    if (!restTimer || !isFinished(restTimer, now)) return
    if (alertedFor.current === restTimer.endAt) return
    alertedFor.current = restTimer.endAt
    restFinishedFeedback(settings.sound, settings.vibration)
    void notifyRestFinished(exerciseName(state, restTimer.exerciseId))
  }, [restTimer, now, settings.sound, settings.vibration, state])

  const goToExercise = useCallback(
    (index: number) => {
      // Si te mueves tu, manda lo que tu hiciste.
      window.clearTimeout(advanceTimer.current)
      if (index < 0 || index >= links.length) return
      setSlideDir(index >= exerciseIndex ? 1 : -1)
      setPlan((current) => ({ ...current, exerciseIndex: index }))
      setOpenKey(null)
    },
    [links.length, exerciseIndex],
  )

  /**
   * Deslizar entre ejercicios: el contenido sigue al dedo y, si lo sueltas lejos,
   * pasa al siguiente. Se mueve directo en la pantalla, sin recalcular todo.
   */
  const touchStart = useRef<{ x: number; y: number; axis: 'x' | 'y' | null } | null>(null)
  const setSwipeOffset = (offset: number, animate: boolean) => {
    const element = swipeRef.current
    if (!element) return
    element.style.transition = animate ? 'transform 220ms cubic-bezier(0.22, 0.61, 0.36, 1)' : 'none'
    element.style.transform = offset === 0 ? '' : `translate3d(${offset}px, 0, 0)`
  }
  const onTouchStart = (event: React.TouchEvent) => {
    const touch = event.touches[0]
    touchStart.current = { x: touch.clientX, y: touch.clientY, axis: null }
  }
  const onTouchMove = (event: React.TouchEvent) => {
    const start = touchStart.current
    if (!start) return
    const touch = event.touches[0]
    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    if (start.axis === null && Math.max(Math.abs(dx), Math.abs(dy)) > 10) {
      start.axis = Math.abs(dx) > Math.abs(dy) * 1.5 ? 'x' : 'y'
    }
    if (start.axis !== 'x') return
    // En el primer o ultimo ejercicio se resiste: no hay a donde ir.
    const blocked = (dx > 0 && exerciseIndex === 0) || (dx < 0 && exerciseIndex === links.length - 1)
    setSwipeOffset(dx * (blocked ? 0.15 : 0.45), false)
  }
  const onTouchEnd = (event: React.TouchEvent) => {
    const start = touchStart.current
    touchStart.current = null
    setSwipeOffset(0, true)
    if (!start || start.axis !== 'x') return
    const dx = event.changedTouches[0].clientX - start.x
    if (Math.abs(dx) < 70) return
    setSwipeOffset(0, false)
    goToExercise(exerciseIndex + (dx < 0 ? 1 : -1))
  }

  /** Borra los records que apuntaban a una serie que se corrigio o se borro. */
  const clearRecordsOf = (setLogId: string) => {
    for (const record of Object.values(state.personalRecords)) {
      if (!record.deleted && record.setLogId === setLogId) remove('personalRecords', record)
    }
  }

  /** Revisa si la serie recien guardada rompio algun record y lo anota. */
  const checkRecords = (log: PrSet) => {
    if (log.type !== 'work') return
    clearRecordsOf(log.id)

    const hits = detectRecords(log, allSets)
    if (hits.length === 0) return

    for (const hit of hits) {
      save('personalRecords', {
        id: newId(),
        exerciseId: hit.exerciseId,
        kind: hit.kind,
        value: hit.value,
        setLogId: hit.setLogId,
        achievedAt: hit.achievedAt,
      })
    }

    const top = topRecord(hits)
    if (!top) return
    vibrate(settings.vibration, [20, 60, 30])
    showToast(recordMessage(top, currentName), 'record')
  }

  /**
   * Antes de anotar: un doble toque no registra dos series, y un numero muy
   * fuera de lo normal se pregunta primero.
   */
  const justSaved = () => Date.now() - lastSavedAt.current < DOUBLE_TAP_MS
  const tryCompleteRow = (row: Row) => {
    if (justSaved()) return
    unlockAudio()
    const draft = draftOf(row)
    const earlier = currentSets
      .filter((log) => log.type === row.type && log.id !== row.log?.id)
      .sort((a, b) => b.completedAt - a.completedAt)[0]
    const text = setDoubt(draft, row.previous ?? earlier ?? null)
    if (text) setDoubtFor({ row, text })
    else completeRow(row)
  }

  const completeRow = (row: Row) => {
    lastSavedAt.current = Date.now()
    tapFeedback(settings.vibration)
    const draft = draftOf(row)
    const rir = row.type === 'work' ? draft.rir : 0
    if (rir === null) return

    if (row.log) {
      const updated = { ...row.log, weightKg: draft.weightKg, reps: draft.reps, rir }
      save('setLogs', updated)
      checkRecords(updated)
    } else {
      const created = {
        id: newId(),
        sessionId: session.id,
        exerciseId: currentExerciseId,
        setIndex: row.index,
        type: row.type,
        weightKg: draft.weightKg,
        reps: draft.reps,
        rir,
        completedAt: Date.now(),
      }
      save('setLogs', created)
      setLastSavedId(created.id)
      checkRecords(created)
      if (row.type === 'work' && skipped.includes(currentExerciseId)) {
        save('sessions', { ...session, skippedExerciseIds: setSkipped(skipped, currentExerciseId, false) })
      }
      // Calentamientos y series de trabajo arrancan su descanso. Con 0:00 en la rutina, no hay descanso.
      const restSeconds = row.type === 'warmup' ? link?.warmupRestSeconds : link?.restSeconds
      if (link && restSeconds && restSeconds > 0) {
        alertedFor.current = null
        restStartedBy.current = created.id
        setRestTimer(startRest(currentExerciseId, restSeconds, Date.now()))
      }
      // Con la ultima serie de trabajo hecha, el ejercicio se da por terminado.
      // Los calentamientos que queden sin marcar no lo impiden.
      const pendingWork = rows.some(
        (item) => item.type === 'work' && !item.log && item.key !== row.key,
      )
      if (row.type === 'work' && !pendingWork) {
        const next = links[exerciseIndex + 1]
        window.clearTimeout(advanceTimer.current)
        // Un momento para ver la serie marcada antes de cambiar de pantalla.
        advanceTimer.current = window.setTimeout(() => {
          if (next) {
            goToExercise(exerciseIndex + 1)
            showToast(`Siguiente: ${exerciseName(state, next.exerciseId)}`)
          } else {
            showToast('Terminaste el último ejercicio')
          }
        }, 1100)
      }
    }

    setDrafts((current) => {
      const next = { ...current }
      // Con el peso sugerido ya aplicado, un cambio de peso tambien pasa a las que siguen.
      const planned = row.type === 'work' && !row.log ? suggestedFor(row.index) : undefined
      const change = planned ? draft.weightKg - planned.weightKg : 0
      if (change !== 0) {
        for (const later of rows) {
          const key = `${currentExerciseId}:${later.key}`
          if (later.type !== 'work' || later.log || later.index <= row.index || !next[key]) continue
          if (next[key].weightKg !== suggestedFor(later.index)?.weightKg) continue
          next[key] = { ...next[key], weightKg: Math.max(0, Math.round((next[key].weightKg + change) * 100) / 100) }
        }
      }
      delete next[`${currentExerciseId}:${row.key}`]
      return next
    })
    setOpenKey(null)
  }

  /**
   * Deshace una serie recien registrada: la quita, borra sus records, detiene el
   * descanso que arranco y deja la serie abierta con lo que habias puesto.
   */
  const undoLog = (logId: string) => {
    const log = state.setLogs[logId]
    if (!log || log.deleted) return
    cancelAdvance()
    // Las demas no se mueven: su lugar queda libre para corregirla.
    remove('setLogs', log)
    clearRecordsOf(log.id)
    if (restStartedBy.current === log.id) {
      restStartedBy.current = null
      setRestTimer(null)
    }
    const index = links.findIndex((item) => item.exerciseId === log.exerciseId)
    if (index >= 0 && index !== exerciseIndex) goToExercise(index)
    const key = `${log.type}:${log.setIndex}`
    setDrafts((current) => ({
      ...current,
      [`${log.exerciseId}:${key}`]: { weightKg: log.weightKg, reps: log.reps, rir: log.rir },
    }))
    setOpenKey(key)
  }

  const deleteRow = (row: Row) => {
    if (!row.log) return
    cancelAdvance()
    remove('setLogs', row.log)
    clearRecordsOf(row.log.id)
    setOpenKey(null)
    // Borrar tambien se deshace: vuelve la misma serie a su lugar, o al siguiente libre.
    const deleted = row.log
    showToast('Serie borrada', 'info', {
      label: 'Deshacer',
      onAction: () => {
        const restored = { ...deleted, deleted: false }
        save('setLogs', restored)
        checkRecords(restored)
      },
    })
  }

  const switchType = (row: Row) => {
    const other: SetType = row.type === 'warmup' ? 'work' : 'warmup'
    if (row.log) {
      const changes = switchSetType(currentSets, row.log.id)
      saveMany(changes.map((doc) => ({ collection: 'setLogs' as const, doc })))
      // Se fue de este grupo: que no quede una fila vacia en su lugar.
      const minimum = row.type === 'work' ? 1 : 0
      setPlan((current) => ({
        ...current,
        rows: {
          ...current.rows,
          [currentExerciseId]: { ...planned, [row.type]: Math.max(minimum, planned[row.type] - 1) },
        },
      }))
    } else {
      setPlan((current) => ({
        ...current,
        rows: {
          ...current.rows,
          [currentExerciseId]: {
            ...planned,
            [row.type]: Math.max(0, planned[row.type] - 1),
            [other]: planned[other] + 1,
          },
        },
      }))
    }
    setOpenKey(null)
  }

  const slotsFor = (type: SetType) => rows.filter((row) => row.type === type).map((row) => row.log ?? null)
  const setRowCount = (type: SetType, count: number) =>
    setPlan((current) => ({
      ...current,
      rows: { ...current.rows, [currentExerciseId]: { ...planned, [type]: count } },
    }))

  const addSet = (type: SetType) => {
    cancelAdvance()
    tapFeedback(settings.vibration)
    setRowCount(type, slotsFor(type).length + 1)
  }

  /** Se quita cualquier serie sin registrar, pero siempre queda al menos una de trabajo. */
  const canRemove = (type: SetType) => {
    const slots = slotsFor(type)
    return lastPendingSlot(slots) >= 0 && slots.length > (type === 'work' ? 1 : 0)
  }

  /** Quita una serie sin registrar: la indicada o, sin indicar, la ultima. */
  const removeSet = (type: SetType, index = lastPendingSlot(slotsFor(type))) => {
    const slots = slotsFor(type)
    if (!canRemove(type) || index < 0 || slots[index]) return
    cancelAdvance()
    tapFeedback(settings.vibration)
    const changes = shiftAfterRemoval(slots, index)
    if (changes.length > 0) saveMany(changes.map((doc) => ({ collection: 'setLogs' as const, doc })))
    setRowCount(type, slots.length - 1)
    // Lo que habias puesto en las de despues se recorre con ellas.
    setDrafts((current) => {
      const next = { ...current }
      const key = (at: number) => `${currentExerciseId}:${type}:${at}`
      for (let at = index; at < slots.length; at += 1) {
        if (current[key(at + 1)]) next[key(at)] = current[key(at + 1)]
        else delete next[key(at)]
      }
      return next
    })
    setOpenKey(null)
  }

  const skipExercise = () => {
    cancelAdvance()
    tapFeedback(settings.vibration)
    save('sessions', { ...session, skippedExerciseIds: setSkipped(skipped, currentExerciseId, true) })
    const next = links[exerciseIndex + 1]
    if (next) {
      goToExercise(exerciseIndex + 1)
      showToast(`Saltaste ${currentName}. Siguiente: ${exerciseName(state, next.exerciseId)}`)
    } else {
      showToast(`Saltaste ${currentName}`)
    }
  }

  /** Cambia el ejercicio actual solo por hoy (o vuelve al original, con null). */
  const swapExercise = (exerciseId: string | null, pickedName?: string) => {
    if (!link) return
    const target = exerciseId ?? link.swappedFrom ?? link.exerciseId
    const check = canSwap({
      links,
      currentLinkId: link.id,
      newExerciseId: target,
      loggedSets: currentSets.length,
    })
    if (!check.ok) {
      showToast(
        check.reason === 'has-sets'
          ? 'Ya registraste series de este ejercicio: bórralas antes de cambiarlo'
          : 'Ese ejercicio ya está en la sesión de hoy',
      )
      return
    }
    const original = link.swappedFrom ?? link.exerciseId
    save('sessions', {
      ...session,
      exerciseSwaps: setSwap(swapsOf(session), { id: link.id, exerciseId: original }, exerciseId),
    })
    setSwapping(false)
    setOpenKey(null)
    showToast(
      exerciseId === null || exerciseId === original
        ? `De vuelta a ${exerciseName(state, original)}`
        : `Hoy haces ${pickedName ?? exerciseName(state, exerciseId)} en lugar de ${exerciseName(state, original)}`,
    )
  }

  const unskipExercise = () => {
    save('sessions', { ...session, skippedExerciseIds: setSkipped(skipped, currentExerciseId, false) })
  }

  const togglePause = () => {
    const updated = isPaused(session)
      ? resumeSession(session, Date.now())
      : pauseSession(session, Date.now())
    save('sessions', updated)
  }

  /** Series de trabajo de cada ejercicio, contando las que agregaste o quitaste hoy. */
  const workCounts = useMemo(
    () =>
      links.map((item) => {
        const logs = sessionSets.filter((log) => log.exerciseId === item.exerciseId && log.type === 'work')
        const count = plan.rows[item.exerciseId]?.work ?? item.workSets.length
        return { done: logs.length, total: slotsOf(logs, count).length }
      }),
    [links, sessionSets, plan.rows],
  )
  const pendingWorkSets = links.reduce(
    (total, item, index) =>
      skipped.includes(item.exerciseId) ? total : total + workCounts[index].total - workCounts[index].done,
    0,
  )

  /** Cuantos records se rompieron en esta sesion. */
  const sessionRecords = useMemo(() => {
    const ids = new Set(sessionSets.map((log) => log.id))
    return Object.values(state.personalRecords).filter(
      (record) => !record.deleted && ids.has(record.setLogId),
    ).length
  }, [sessionSets, state.personalRecords])

  /** Sin ninguna serie no hay entrenamiento que guardar. */
  const nothingLogged = sessionSets.length === 0

  const discardSession = () => {
    setRestTimer(null)
    clearSessionState()
    setConfirmFinish(false)
    onDiscard(session)
  }

  /** Con una sesion olvidada, la hora de fin es la de la ultima serie. */
  const finishSession = (endAt = Date.now()) => {
    const skippedFinal = finalSkipped({
      planned: links.map((item) => item.exerciseId),
      marked: skipped,
      sets: sessionSets,
      sessionId: session.id,
    })
    const ended = { ...endSession(session, endAt), skippedExerciseIds: skippedFinal }
    save('sessions', ended)
    const workSets = sessionSets.filter((log) => log.type === 'work')
    setRestTimer(null)
    clearSessionState()
    setConfirmFinish(false)
    // El resumen lo muestra la pantalla de arriba, porque esta se desmonta al terminar.
    onFinished({
      routineName: routine?.name ?? 'Entrenamiento',
      durationMs: sessionElapsedMs(ended, Date.now()),
      sets: workSets.length,
      outcome: sessionOutcome({
        sets: allSets,
        sessions: Object.values({ ...state.sessions, [ended.id]: ended }),
        exerciseIds: links.map((item) => item.exerciseId),
        sessionId: session.id,
      }),
      records: sessionRecords,
      skipped: skippedFinal.length,
    })
  }

  /** Quedo abierta de otro momento: se pregunta antes de seguir contando. */
  const lastSet = lastSetAt(session, sessionSets)
  const lastActivity = Math.max(lastSet, session.updatedAt)
  const forgotten = isForgotten(session, lastActivity, now)

  const elapsed = sessionElapsedMs(session, now)
  const paused = isPaused(session)

  /** Una rayita por ejercicio: hecho, a medias, saltado o pendiente. */
  const segments = links.map((item, index) => {
    const { done: logged, total: target } = workCounts[index]
    const status: ExerciseStatus =
      skipped.includes(item.exerciseId) && logged === 0
        ? 'skipped'
        : target > 0 && logged >= target
          ? 'done'
          : logged > 0
            ? 'partial'
            : 'pending'
    return {
      id: item.id,
      exerciseId: item.exerciseId,
      name: exerciseName(state, item.exerciseId),
      done: logged,
      total: target,
      status,
      current: index === exerciseIndex,
    }
  })

  const firstTarget = link?.workSets[0]
  const sameTarget =
    firstTarget &&
    link.workSets.every(
      (set) =>
        set.repsMin === firstTarget.repsMin &&
        set.repsMax === firstTarget.repsMax &&
        set.rir === firstTarget.rir,
    )
  const headTarget = !link
    ? ''
    : sameTarget && firstTarget
      ? `${workCounts[exerciseIndex].total} × ${formatRepRange(firstTarget.repsMin, firstTarget.repsMax)} · RIR ${firstTarget.rir}`
      : `${workCounts[exerciseIndex].total} series`

  /**
   * Temporizador flotante: lee siempre lo mas reciente, porque sigue dibujando
   * aunque estes en otra app.
   */
  const restTimerRef = useRef(restTimer)
  const nextUpRef = useRef('')
  const readFloating = useCallback(() => {
    const timer = restTimerRef.current
    if (!timer) return null
    return {
      remainingMs: remainingMs(timer, Date.now()),
      totalMs: timer.totalSeconds * 1000,
      nextUp: nextUpRef.current,
    }
  }, [])
  const openFloat = () => {
    void openFloating(readFloating).then((opened) => {
      if (!opened) showToast('Tu celular no permitió abrir el temporizador flotante')
    })
  }

  /** Sugerencia de peso para hoy, segun la vez pasada (doble progresion). */
  const suggestion = useMemo(() => {
    if (!settings.progressionHints || !link) return null
    return suggestProgression({
      previous: previousSets.filter((set) => set.type === 'work'),
      targets: link.workSets,
      weightStep: settings.weightStep,
    })
  }, [settings.progressionHints, settings.weightStep, link, previousSets])

  const pendingWorkRows = rows.filter((row) => row.type === 'work' && !row.log)
  const suggestedFor = (index: number) =>
    suggestion?.kind === 'increase' ? suggestion.sets[Math.min(index, suggestion.sets.length - 1)] : undefined
  const suggestionApplied =
    suggestion?.kind === 'increase' &&
    pendingWorkRows.every((row) => draftOf(row).weightKg === suggestedFor(row.index)?.weightKg)

  /** Pone el peso sugerido (y el minimo del rango) en las series de trabajo que faltan. */
  const applySuggestion = () => {
    if (suggestion?.kind !== 'increase') return
    tapFeedback(settings.vibration)
    setDrafts((current) => {
      const next = { ...current }
      for (const row of pendingWorkRows) {
        const proposal = suggestedFor(row.index)
        const chosen = draftOf(row).rir
        if (proposal) next[`${currentExerciseId}:${row.key}`] = { ...proposal, rir: chosen }
      }
      return next
    })
    showToast(`Listo: ${formatWeight(suggestion.sets[0].weightKg)} kg en tus series de trabajo`)
  }

  const suggestionNote =
    suggestion?.kind === 'more-reps'
      ? 'Mismo peso que la vez pasada: busca una repetición más.'
      : suggestion?.kind === 'too-hard'
        ? `Mismo peso: llegaste al tope, pero con RIR ${suggestion.rir} en lugar de ${suggestion.target}.`
        : suggestion?.kind === 'below-range'
          ? `Mismo peso: la vez pasada quedaste abajo de ${suggestion.repsMin} reps en alguna serie.`
          : null

  /** Lo que sigue, para ir preparando la barra mientras descansas. */
  const nextRow = rows.find((row) => row.key === firstIncomplete)
  const nextLink = links[exerciseIndex + 1]
  const nextUp = nextRow
    ? `${nextRow.type === 'warmup' ? 'Calentamiento' : 'Serie'} ${nextRow.position} · ${formatWeight(draftOf(nextRow).weightKg)} kg × ${draftOf(nextRow).reps}`
    : nextLink
      ? exerciseName(state, nextLink.exerciseId)
      : 'Terminaste los ejercicios'

  useEffect(() => {
    restTimerRef.current = restTimer
    nextUpRef.current = nextUp
  })

  // Sin descanso (terminado, saltado o al salir de la sesion), la ventanita se cierra.
  useEffect(() => {
    if (!restTimer) closeFloating()
  }, [restTimer])
  useEffect(() => () => closeFloating(), [])

  // Al volver a la app ya ves la barra del descanso: la ventanita sobra.
  useEffect(() => {
    let wasHidden = false
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') wasHidden = true
      else if (wasHidden && isFloating()) closeFloating()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  /** La serie que se puede deshacer, si sigue existiendo. */
  const savedLog = lastSavedId ? state.setLogs[lastSavedId] : undefined
  const canUndo = savedLog !== undefined && !savedLog.deleted
  const savedText = canUndo
    ? `Guardaste ${formatWeight(savedLog.weightKg)} kg × ${savedLog.reps}`
    : null
  const undoSaved = () => {
    // El dedo sigue donde estaba "Guardar": un doble toque no debe deshacer.
    if (canUndo && !justSaved()) undoLog(savedLog.id)
  }
  const undoStrip = savedText !== null && !showRestBar && (
    <UndoStrip text={savedText} onUndo={undoSaved} className="surface-card pl-3.5" />
  )

  const doneSets = segments.reduce((total, segment) => total + segment.done, 0)
  const totalSets = segments.reduce(
    (total, segment) => total + (segment.status === 'skipped' ? 0 : segment.total),
    0,
  )

  /** Lo que se usa de vez en cuando vive en un menu, para dejar limpia la pantalla. */
  const activeRow = rows.find((row) => row.key === activeKey)
  const menuActions = [
    ...(workDone === 0 && currentSets.length === 0
      ? link?.swappedFrom
        ? [{ icon: Undo2, label: 'Volver al ejercicio original', onSelect: () => swapExercise(null) }]
        : [{ icon: ArrowLeftRight, label: 'Cambiar ejercicio solo por hoy', onSelect: () => setSwapping(true) }]
      : []),
    ...(workDone === 0 && !isSkipped
      ? [{ icon: SkipForward, label: 'Saltar este ejercicio', onSelect: skipExercise }]
      : []),
    ...(activeRow
      ? [
          {
            icon: Repeat,
            label:
              activeRow.type === 'work'
                ? `Pasar la serie ${activeRow.position} a calentamiento`
                : `Pasar el calentamiento ${activeRow.position} a serie de trabajo`,
            onSelect: () => switchType(activeRow),
          },
        ]
      : []),
    {
      icon: PanelBottom,
      label: hideNav ? 'Mostrar el menú de abajo' : 'Ocultar el menú de abajo',
      onSelect: () => setHideNav(!hideNav),
    },
    { icon: Flag, label: 'Finalizar sesión', onSelect: () => setConfirmFinish(true) },
  ]

  return (
    <div className="min-h-full flex flex-col">
      <header className="sticky top-0 z-20 surface-glass border-b border-line/60 pt-safe">
        <div className="mx-auto max-w-3xl flex items-center gap-2 h-14 px-3">
          <button
            type="button"
            onClick={() => setListOpen(true)}
            aria-label="Ver todos los ejercicios de hoy"
            className="-ml-1 flex min-w-0 flex-1 items-center gap-2.5 rounded-control p-1 text-left transition-opacity duration-150 active:opacity-70"
          >
            <span data-tone={toneOf(session.routineId)} className="surface-tone grid size-10 shrink-0 place-items-center rounded-[13px]">
              <ListChecks size={20} strokeWidth={2.1} />
            </span>
            <span className="min-w-0">
              <span className="block font-display text-body font-bold truncate">
                {routine?.name ?? 'Entrenamiento'}
              </span>
              <span className="block text-xs text-soft tabular-nums truncate">
                {links.length > 0 ? `${doneSets} de ${totalSets} series` : 'Sin ejercicios'}
              </span>
            </span>
          </button>

          {/* Con el registro abierto en pleno descanso, el tiempo se ve aqui y no tapa nada. */}
          {restTimer && !showRestBar ? (
            <button
              type="button"
              onClick={() => resting && setOpenKey(null)}
              aria-label={resting ? `Descanso: quedan ${formatDuration(remainingMs(restTimer, now))}. Volver al descanso` : 'Descanso terminado'}
              className={cn(
                'flex items-center gap-2 h-11 px-3.5 rounded-full bg-accent-soft text-accent-hi transition-transform duration-100 active:scale-95',
                !resting && 'animate-glow',
              )}
            >
              <Timer size={17} />
              <span className="text-body font-semibold tabular-nums">
                {resting ? formatDuration(remainingMs(restTimer, now)) : '¡A la siguiente!'}
              </span>
            </button>
          ) : (
          <button
            type="button"
            onClick={togglePause}
            className={cn(
              'flex items-center gap-2 h-11 px-3.5 rounded-full surface-key transition-transform duration-100 active:scale-95',
              paused && 'bg-accent-soft',
            )}
            aria-label={paused ? 'Reanudar cronómetro' : 'Pausar cronómetro'}
          >
            {paused ? <Play size={15} className="text-accent-hi" /> : <Pause size={15} className="text-muted" />}
            <span className={cn('text-body font-semibold tabular-nums', paused && 'text-accent-hi')}>
              {formatDuration(elapsed)}
            </span>
          </button>
          )}

          <SyncIndicator />
        </div>

        {links.length > 1 && (
          <div className="mx-auto max-w-3xl flex gap-1 px-3 pb-2" aria-label="Avance de la sesión">
            {segments.map((segment, index) => (
              <button
                key={segment.id}
                type="button"
                onClick={() => goToExercise(index)}
                aria-label={`Ir a ${exerciseName(state, segment.exerciseId)}`}
                aria-current={segment.current ? 'step' : undefined}
                className="flex-1 h-7 flex items-center"
              >
                <span
                  className={cn(
                    'h-2 w-full rounded-full transition-[background-color,box-shadow] duration-300',
                    segment.status === 'done' &&
                      'bg-gradient-to-r from-accent to-violet shadow-[0_0_8px_-1px_rgb(91_155_255/0.8)]',
                    segment.status === 'partial' && 'bg-accent/45',
                    segment.status === 'skipped' &&
                      'bg-[repeating-linear-gradient(-45deg,#48558a_0_3px,#1c2444_3px_6px)]',
                    segment.status === 'pending' && 'bg-[#26305a]',
                    segment.current && 'ring-2 ring-accent/70 ring-offset-2 ring-offset-canvas',
                  )}
                />
              </button>
            ))}
          </div>
        )}
      </header>

      <div
        className={cn(
          'flex-1 mx-auto w-full max-w-3xl px-3 pt-4 flex flex-col gap-5',
          showRestBar ? 'pb-72' : 'pb-16',
        )}
        ref={swipeRef}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
      >
        {!link ? (
          <div className="flex flex-col items-center gap-4 py-16 text-center">
            <p className="text-muted">Esta rutina no tiene ejercicios.</p>
            <Button variant="primary" onClick={() => setConfirmFinish(true)}>
              Terminar sesión
            </Button>
          </div>
        ) : (
          <div
            key={currentExerciseId}
            className="flex flex-col gap-5 animate-slide-in"
            style={{ '--dir': slideDir } as React.CSSProperties}
          >
            <div className="flex items-start gap-3 pl-1">
              <ExerciseGuideButton exerciseId={currentExerciseId} exerciseName={currentName} />
              <div className="flex-1 min-w-0">
                <h1 className="text-title font-bold tracking-tight text-shine text-balance break-words line-clamp-3">
                  {currentName}
                </h1>
                <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="flex items-center gap-2 font-semibold text-accent-hi">
                    Meta {headTarget}
                    <InfoTip topic="repRange" />
                  </span>
                  <span className="text-muted tabular-nums">
                    {workDone} de {slotsFor('work').length} hechas
                  </span>
                </p>
              </div>
              <IconButton
                icon={MoreHorizontal}
                label="Opciones del ejercicio"
                size={22}
                className="surface-key text-text"
                onClick={() => setMenuOpen(true)}
              />
            </div>

            {isSkipped && (
              <div className="flex items-center gap-3 pl-3.5 pr-1.5 py-1.5 rounded-control surface-card">
                <SkipForward size={17} className="text-muted shrink-0" />
                <p className="flex-1 min-w-0 text-sm">Saltaste este ejercicio</p>
                <Button size="sm" variant="ghost" onClick={unskipExercise}>
                  <Undo2 size={16} />
                  Deshacer
                </Button>
              </div>
            )}

            {!isSkipped && link.swappedFrom && (
              <p className="flex items-center gap-2 px-1 -mt-2 text-sm text-muted">
                <ArrowLeftRight size={15} className="shrink-0" />
                Solo hoy, en lugar de {exerciseName(state, link.swappedFrom)}
              </p>
            )}
            {!isSkipped && lastSkip && (
              <p className="flex items-center gap-2 px-1 -mt-2 text-sm text-muted">
                <SkipForward size={15} className="shrink-0" />
                La vez pasada ({formatDate(lastSkip.startedAt)}) te lo saltaste
              </p>
            )}

            <PreviousNote sessionId={session.id} exerciseId={currentExerciseId} />

            {!isSkipped && workDone === 0 && suggestion?.kind === 'increase' && (
              <div className="flex items-center gap-3 p-3 pl-3.5 rounded-card surface-tint">
                <div className="flex-1 min-w-0">
                  <p className="text-body font-semibold flex items-center gap-2">
                    <TrendingUp size={19} className="shrink-0 text-accent-hi" />
                    Sube {formatWeight(suggestion.increment)} kg hoy
                    <InfoTip topic="suggestion" />
                  </p>
                  <p className="text-sm text-soft">La vez pasada llegaste al tope del rango en todas las series.</p>
                </div>
                {suggestionApplied ? (
                  <span className="flex items-center gap-1 text-xs font-semibold text-accent-hi shrink-0">
                    <Check size={15} />
                    Aplicado
                  </span>
                ) : (
                  <Button size="sm" variant="primary" className="shrink-0" onClick={applySuggestion}>
                    Aplicar
                  </Button>
                )}
              </div>
            )}

            {!isSkipped && workDone === 0 && suggestionNote && (
              <p className="flex items-center gap-2 px-1 -mt-1 text-sm text-soft">
                <span>{suggestionNote}</span>
                <InfoTip topic="suggestion" />
              </p>
            )}

            {(['warmup', 'work'] as const).map((type) => {
              const typeRows = rows.filter((row) => row.type === type)
              return (
                <section
                  key={type}
                  data-tone={type === 'warmup' ? 'cielo' : 'azul'}
                  className="flex flex-col gap-2"
                >
                  {/* Agregar o quitar series se hace aqui mismo, sin menus. */}
                  <div className="flex items-center justify-between gap-2 px-1">
                    <h2 className="section-label flex items-center gap-2">
                      <span aria-hidden="true" className="h-4 w-1 rounded-full bg-tone" />
                      {type === 'warmup' ? 'Calentamiento' : 'Series de trabajo'}
                    </h2>
                    <SetCounter
                      count={typeRows.length}
                      name={type === 'warmup' ? 'calentamiento' : 'serie de trabajo'}
                      canRemove={canRemove(type)}
                      onAdd={() => addSet(type)}
                      onRemove={() => removeSet(type)}
                    />
                  </div>

                  {typeRows.length > 0 && (
                    <div className="flex flex-col gap-2">
                      {typeRows.map((row) => (
                        <Fragment key={row.key}>
                        {row.key === visibleKey && undoStrip}
                        {/* El margen le avisa al navegador que no la deje bajo la cabecera ni bajo el descanso. */}
                        <div data-set-key={row.key} className={cn('scroll-mt-28', showRestBar ? 'scroll-mb-64' : 'scroll-mb-4')}>
                          <SetRow
                            position={row.position}
                            type={row.type}
                            logged={Boolean(row.log)}
                            open={visibleKey === row.key}
                            draft={draftOf(row)}
                            previous={row.previous}
                            targetText={row.targetText}
                            weightStep={settings.weightStep}
                            isRecord={Boolean(row.log && recordSetIds.has(row.log.id))}
                            onOpen={() => {
                              if (justSaved()) return
                              cancelAdvance()
                              setOpenKey(row.key)
                            }}
                            onChange={(draft) => setDraftOf(row, draft)}
                            onComplete={() => tryCompleteRow(row)}
                            onDelete={() => deleteRow(row)}
                            onRemove={!row.log && canRemove(row.type) ? () => removeSet(row.type, row.index) : undefined}
                          />
                        </div>
                        </Fragment>
                      ))}
                    </div>
                  )}
                </section>
              )
            })}

            {visibleKey === null && undoStrip}

            <NotesPanel sessionId={session.id} exerciseId={currentExerciseId} onFocus={cancelAdvance} />

            {/* Al final de la pantalla, lo que sigue: a donde ir sin volver a subir. */}
            <div className="flex gap-2">
              {exerciseIndex > 0 && (
                <Button
                  size="lg"
                  className="shrink-0"
                  aria-label="Ejercicio anterior"
                  onClick={() => goToExercise(exerciseIndex - 1)}
                >
                  <ChevronLeft size={20} />
                </Button>
              )}
              {nextLink ? (
                <Button size="lg" className="flex-1 min-w-0" onClick={() => goToExercise(exerciseIndex + 1)}>
                  <span className="truncate">Sigue: {exerciseName(state, nextLink.exerciseId)}</span>
                  <ChevronRight size={20} className="shrink-0" />
                </Button>
              ) : (
                <Button
                  size="lg"
                  variant={pendingWorkSets === 0 ? 'primary' : 'secondary'}
                  className="flex-1"
                  onClick={() => setConfirmFinish(true)}
                >
                  <Flag size={19} />
                  Finalizar sesión
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      {restTimer && showRestBar && (
        <RestBar
          timer={restTimer}
          now={now}
          nextUp={nextUp}
          aboveNav={!hideNav}
          onFloat={canFloat() ? openFloat : undefined}
          savedText={savedText}
          onUndo={undoSaved}
          onAdjust={(delta) => {
            if (!justSaved()) setRestTimer((current) => adjustRest(current, delta, Date.now()))
          }}
          onSkip={() => {
            if (!justSaved()) setRestTimer(null)
          }}
        />
      )}

      <ActionSheet
        open={menuOpen}
        title={currentName}
        onClose={() => setMenuOpen(false)}
        actions={menuActions}
      />

      <ExerciseListSheet
        open={listOpen}
        title={routine?.name ?? 'Entrenamiento'}
        items={segments}
        onClose={() => setListOpen(false)}
        onPick={(index) => {
          setListOpen(false)
          goToExercise(index)
        }}
        onFinish={() => {
          setListOpen(false)
          setConfirmFinish(true)
        }}
      />

      <Modal
        open={swapping}
        onClose={() => setSwapping(false)}
        title="Cambiar solo por hoy"
        description={
          link
            ? `¿Qué harás en lugar de ${currentName}? Se queda con sus series, rangos y descansos. Tu rutina no cambia.`
            : undefined
        }
      >
        <ExercisePicker onPick={(exerciseId, name) => swapExercise(exerciseId, name)} placeholder="Busca o escribe el ejercicio" />
      </Modal>

      <ConfirmDialog
        open={doubtFor !== null}
        title="¿Está bien este número?"
        description={doubtFor?.text}
        cancelLabel="Corregir"
        confirmLabel="Sí, guardar"
        onCancel={() => setDoubtFor(null)}
        onConfirm={() => {
          if (doubtFor) completeRow(doubtFor.row)
          setDoubtFor(null)
        }}
      />

      <ConfirmDialog
        open={confirmFinish}
        title={nothingLogged ? 'No anotaste ninguna serie' : 'Finalizar sesión'}
        description={
          nothingLogged
            ? 'Si la descartas, no se guarda y no cuenta como día entrenado.'
            : pendingWorkSets > 0
            ? `Quedan ${pendingWorkSets} series sin registrar. Puedes terminar igual: se guarda lo que sí hiciste, y los ejercicios sin ninguna serie quedan como saltados.`
            : 'Se guarda la duración y todo lo registrado.'
        }
        cancelLabel={nothingLogged ? 'Seguir aquí' : 'Cancelar'}
        confirmLabel={nothingLogged ? 'Descartar' : 'Finalizar'}
        onCancel={() => setConfirmFinish(false)}
        onConfirm={nothingLogged ? discardSession : () => finishSession()}
      />

      <Modal
        open={forgotten}
        onClose={() => save('sessions', continueForgotten(session, lastActivity, Date.now()))}
        title="¿Sigues entrenando?"
        description={
          nothingLogged
            ? `Dejaste abierta esta sesión de ${routine?.name ?? 'entrenamiento'} (${formatDateTime(session.startedAt)}) sin anotar series.`
            : `Dejaste abierta tu sesión de ${routine?.name ?? 'entrenamiento'}. Tu última serie fue el ${formatDateTime(lastSet)}. Si la terminas, se guarda con esa hora.`
        }
      >
        <div className="flex flex-col gap-2">
          <Button variant="primary" size="lg" onClick={nothingLogged ? discardSession : () => finishSession(lastSet)}>
            {nothingLogged ? 'Descartarla' : 'Terminarla'}
          </Button>
          <Button size="lg" onClick={() => save('sessions', continueForgotten(session, lastActivity, Date.now()))}>
            Seguir entrenando
          </Button>
        </div>
      </Modal>
    </div>
  )
}
