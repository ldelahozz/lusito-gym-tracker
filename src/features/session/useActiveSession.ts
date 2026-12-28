import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useToast } from '@/core/ui/toast-context'
import { setTraining } from '@/core/appUpdate'
import { useChrome } from '@/app/chrome-context'
import { tapFeedback, unlockAudio, vibrate } from '@/core/feedback'
import { formatRepRange, formatWeight } from '@/core/logic/format'
import { equivalentPreviousSet, prefillFor, previousSessionSets } from '@/core/logic/prefill'
import { adjustRest, startRest } from '@/core/logic/restTimer'
import { detectRecords, recordMessage, topRecord, type PrSet } from '@/core/logic/prs'
import { setDoubt } from '@/core/logic/setCheck'
import { lastPendingSlot, nextRowKey, openKeyAfterRemoval, shiftAfterRemoval, slotsOf, switchSetType, visibleRowKey } from '@/core/logic/setRows'
import { nextExerciseIndex, type ExerciseStatus } from '@/core/logic/sessionOrder'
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
import type { Session, SetType } from '@/core/model/types'
import { useData } from '@/core/sync/data-context'
import { exerciseName, listRoutineExercises } from '@/core/sync/selectors'
import { useNow } from '@/core/useNow'
import { useWakeLock } from '@/core/useWakeLock'
import type { Row, SetDraft } from './session-types'
import { clearSessionState, loadSessionPlan, saveSessionPlan } from './session-storage'
import { useRestTimer } from './useRestTimer'

/** Dos toques mas seguidos que esto son un doble toque, no dos series. */
const DOUBLE_TAP_MS = 1000

export type SessionSummary = {
  routineName: string
  durationMs: number
  sets: number
  outcome: SessionOutcome
  records: number
  skipped: number
}

/**
 * Todo lo que pasa en una sesion abierta, sin nada de como se ve: que serie sigue,
 * guardar, corregir, deshacer, saltar, cambiar y terminar. La pantalla esta en
 * ActiveSession.tsx.
 */
export function useActiveSession({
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
  const { setHideHeader, setHideNav } = useChrome()
  const now = useNow(true)
  const nextUpRef = useRef('')
  const { restTimer, setRestTimer, resting, openFloat } = useRestTimer(now, nextUpRef)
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
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, SetDraft>>({})
  const [confirmFinish, setConfirmFinish] = useState(false)
  const [swapping, setSwapping] = useState(false)
  /** Serie con un numero raro, en espera de que confirmes. */
  const [doubtFor, setDoubtFor] = useState<{ row: Row; text: string } | null>(null)
  const lastSavedAt = useRef(0)
  /** Salto automatico al siguiente ejercicio, pendiente de dispararse. */
  const advanceTimer = useRef<number | undefined>(undefined)
  /** Serie que arranco el descanso en curso: si se deshace, el descanso tambien. */
  const restStartedBy = useRef<string | null>(null)
  /** Ultima serie anotada: se puede deshacer hasta que guardes la siguiente. */
  const [lastSavedId, setLastSavedId] = useState<string | null>(null)
  /** Hacia que lado entra el ejercicio nuevo: 1 desde la derecha, -1 desde la izquierda. */
  const [slideDir, setSlideDir] = useState(1)
  useEffect(() => () => window.clearTimeout(advanceTimer.current), [])

  /** Cualquier cosa que hagas a mano cancela el salto automatico. */
  const cancelAdvance = () => window.clearTimeout(advanceTimer.current)

  useEffect(() => saveSessionPlan(plan), [plan])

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
   * Mientras descansas, el descanso ocupa el lugar de la serie que sigue. Se abre
   * sola al terminar, o si la tocas antes (y entonces el tiempo pasa a la cabecera).
   */
  const visibleKey = visibleRowKey({ openKey, firstIncomplete, resting })
  const showRest = resting && openKey === null

  // Cada ejercicio empieza desde arriba (tambien al abrir la sesion).
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [currentExerciseId])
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
        restStartedBy.current = created.id
        setRestTimer(startRest(currentExerciseId, restSeconds, Date.now()))
      }
      // Con la ultima serie de trabajo hecha, el ejercicio se da por terminado.
      // Los calentamientos que queden sin marcar no lo impiden.
      const pendingWork = rows.some(
        (item) => item.type === 'work' && !item.log && item.key !== row.key,
      )
      if (row.type === 'work' && !pendingWork) {
        window.clearTimeout(advanceTimer.current)
        // Un momento para ver la serie marcada antes de cambiar de pantalla.
        advanceTimer.current = window.setTimeout(() => {
          if (nextLink && nextIndex !== null) {
            goToExercise(nextIndex)
            showToast(`Siguiente: ${exerciseName(state, nextLink.exerciseId)}`)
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
    // Queda abierta la misma, lista para anotarla bien (no el calentamiento que saltaste).
    setOpenKey(row.key)
    // Borrar tambien se deshace: vuelve la misma serie a su lugar, o al siguiente libre.
    const deleted = row.log
    showToast('Serie borrada', 'info', {
      label: 'Deshacer',
      onAction: () => {
        const restored = { ...deleted, deleted: false }
        save('setLogs', restored)
        checkRecords(restored)
        setOpenKey((current) => (current === row.key ? null : current))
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
    setOpenKey(openKeyAfterRemoval(openKey, type, index, slots.map(Boolean)))
  }

  const skipExercise = () => {
    cancelAdvance()
    tapFeedback(settings.vibration)
    save('sessions', { ...session, skippedExerciseIds: setSkipped(skipped, currentExerciseId, true) })
    if (nextLink && nextIndex !== null) {
      goToExercise(nextIndex)
      showToast(`Saltaste ${currentName}. Siguiente: ${exerciseName(state, nextLink.exerciseId)}`)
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
      ? 'Mismo peso: busca una repetición más.'
      : suggestion?.kind === 'too-hard'
        ? `Mismo peso: llegaste al tope, pero con RIR ${suggestion.rir} en lugar de ${suggestion.target}.`
        : suggestion?.kind === 'below-range'
          ? `Mismo peso: la vez pasada quedaste abajo de ${suggestion.repsMin} reps en alguna serie.`
          : null

  /** Lo que sigue, para ir preparando la barra mientras descansas. */
  const nextRow = rows.find((row) => row.key === firstIncomplete)
  const nextIndex = nextExerciseIndex(segments.map((segment) => segment.status), exerciseIndex)
  const nextLink = nextIndex === null ? undefined : links[nextIndex]
  const nextName = nextLink ? exerciseName(state, nextLink.exerciseId) : null
  const nextUp = nextRow
    ? `${nextRow.type === 'warmup' ? 'Calentamiento' : 'Serie'} ${nextRow.position} · ${formatWeight(draftOf(nextRow).weightKg)} kg × ${draftOf(nextRow).reps}`
    : (nextName ?? 'Terminaste los ejercicios')

  useEffect(() => {
    nextUpRef.current = nextUp
  }, [nextUp])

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
  const goNext = () => {
    // El dedo sigue donde estaba "Guardar".
    if (nextIndex !== null && !justSaved()) goToExercise(nextIndex)
  }
  const skipRest = () => {
    if (!justSaved()) setRestTimer(null)
  }
  const adjustRestBy = (delta: number) => {
    if (!justSaved()) setRestTimer((current) => adjustRest(current, delta, Date.now()))
  }
  /** Abre una serie para anotarla o corregirla. */
  const openRow = (key: string) => {
    if (justSaved()) return
    cancelAdvance()
    setOpenKey(key)
  }
  /** Directo a la primera serie de trabajo: el calentamiento es opcional. */
  const skipWarmup = () => {
    const first = rows.find((row) => row.type === 'work' && !row.log)
    if (first) openRow(first.key)
  }
  const continueSession = () => save('sessions', continueForgotten(session, lastActivity, Date.now()))
  const confirmDoubt = () => {
    if (doubtFor) completeRow(doubtFor.row)
    setDoubtFor(null)
  }

  return {
    routineName: routine?.name ?? 'Entrenamiento',
    links,
    link,
    exerciseIndex,
    exerciseId: currentExerciseId,
    exerciseName: currentName,
    swappedFromName: link?.swappedFrom ? exerciseName(state, link.swappedFrom) : null,
    segments,
    slideDir,
    goToExercise,
    goNext,
    nextName,
    cancelAdvance,
    rows,
    visibleRow: rows.find((row) => row.key === visibleKey) ?? null,
    activeRow: rows.find((row) => row.key === activeKey) ?? null,
    recordSetIds,
    workDone,
    canSwapNow: currentSets.length === 0,
    draftOf,
    setDraftOf,
    openRow,
    skipWarmup,
    tryCompleteRow,
    deleteRow,
    switchType,
    addSet,
    removeSet,
    canRemove,
    savedText,
    undoSaved,
    restTimer,
    resting,
    showRest,
    nextUp,
    skipRest,
    adjustRestBy,
    backToRest: () => setOpenKey(null),
    openFloat,
    isSkipped,
    lastSkip,
    skipExercise,
    unskipExercise,
    swapExercise,
    suggestion,
    suggestionNote,
    suggestionApplied,
    applySuggestion,
    elapsed,
    paused,
    togglePause,
    now,
    forgotten,
    lastSet,
    continueSession,
    nothingLogged,
    pendingWorkSets,
    discardSession,
    finishSession,
    doubtText: doubtFor?.text ?? null,
    confirmDoubt,
    cancelDoubt: () => setDoubtFor(null),
    swapping,
    setSwapping,
    confirmFinish,
    setConfirmFinish,
    weightStep: settings.weightStep,
  }
}
