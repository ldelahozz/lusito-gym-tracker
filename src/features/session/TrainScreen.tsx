import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, Check, ChevronRight, Dumbbell, HardDriveDownload, Moon, Play, SkipForward, TrendingUp, Trophy } from 'lucide-react'
import { Button } from '@/core/ui/Button'
import { Modal } from '@/core/ui/Modal'
import { Card } from '@/core/ui/Card'
import { EmptyState } from '@/core/ui/EmptyState'
import { IconTile } from '@/core/ui/IconTile'
import { RoutineBadge } from '@/core/ui/RoutineBadge'
import { Screen } from '@/core/ui/Screen'
import { cn } from '@/core/ui/cn'
import { useToast } from '@/core/ui/toast-context'
import { removeSessionCascade } from '@/features/progress/session-actions'
import { previousSessionSets } from '@/core/logic/prefill'
import { backupReminderDue, daysSince } from '@/core/logic/backup'
import { formatDaysAgo, formatDuration, formatWeight } from '@/core/logic/format'
import { routineSummary, sessionsWithSets, summaryText } from '@/core/logic/progress'
import {
  WEEKDAYS,
  isSplitEmpty,
  normalizeSplit,
  weekActivity,
  weekdayIndex,
  type WeekActivity,
  type WeekSplit,
} from '@/core/logic/weekPlan'
import { effectiveGoal, isComeback, weekMessage } from '@/core/logic/weekGoal'
import type { RoutineTone } from '@/core/logic/tones'
import { newId } from '@/core/model/ids'
import type { Routine, Session } from '@/core/model/types'
import { useData } from '@/core/sync/data-context'
import { useRoutineTones } from '@/core/useRoutineTones'
import { exerciseName, listRoutineExercises, listRoutines } from '@/core/sync/selectors'
import { ActiveSession } from './ActiveSession'
import type { SessionSummary } from './useActiveSession'
import { clearSessionState } from './session-storage'

const DAY_LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as const

/**
 * La semana en siete casillas con el color de cada rutina: llena si ya
 * entrenaste, apagada si toca, con luna si es descanso.
 */
function WeekStrip({
  week,
  split,
  todayIndex,
  toneOf,
}: {
  week: WeekActivity
  split: WeekSplit
  todayIndex: number
  toneOf: (routineId: string | null) => RoutineTone
}) {
  return (
    <span className="grid grid-cols-7 gap-1.5" role="img" aria-label={`Esta semana entrenaste ${week.done} días`}>
      {DAY_LETTERS.map((letter, index) => {
        const trained = week.trained[index]
        const today = index === todayIndex
        return (
          <span key={index} data-tone={toneOf(split[index])} className="flex flex-col items-center gap-1.5">
            <span
              className={cn(
                'grid place-items-center h-10 w-full max-w-14 rounded-[13px]',
                trained ? 'surface-tone' : split[index] ? 'bg-tone-soft text-tone-hi' : 'surface-well text-muted',
                today && 'ring-2 ring-tone ring-offset-2 ring-offset-canvas',
              )}
            >
              {trained ? (
                <Check size={18} strokeWidth={3} />
              ) : split[index] ? (
                <Dumbbell size={17} />
              ) : (
                <Moon size={15} />
              )}
            </span>
            <span className={cn('text-xs', today ? 'text-text font-bold' : 'text-muted')}>
              {today ? 'Hoy' : letter}
            </span>
          </span>
        )
      })}
    </span>
  )
}

export function TrainScreen() {
  const { state, settings, save, remove } = useData()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const toneOf = useRoutineTones()

  const activeSession = useMemo(
    () =>
      Object.values(state.sessions)
        .filter((session) => !session.deleted && session.endedAt === null)
        .sort((a, b) => b.startedAt - a.startedAt)[0],
    [state.sessions],
  )

  const routines = useMemo(() => listRoutines(state), [state])
  const [summary, setSummary] = useState<SessionSummary | null>(null)

  const split = useMemo(() => normalizeSplit(settings.weeklySplit), [settings.weeklySplit])
  const hasSplit = !isSplitEmpty(split)
  const todayIndex = weekdayIndex(new Date())
  // Una rutina archivada o borrada deja el dia como descanso.
  const todayRoutine = routines.find((routine) => routine.id === split[todayIndex]) ?? null
  // Recordatorio discreto de respaldo: mas de 30 dias sin exportar.
  const firstActivityAt = useMemo(() => {
    const starts = Object.values(state.sessions)
      .filter((session) => !session.deleted && session.endedAt !== null)
      .map((session) => session.startedAt)
    return starts.length > 0 ? Math.min(...starts) : null
  }, [state.sessions])
  const now = Date.now()
  const backupDue = backupReminderDue({ lastExportAt: settings.lastExportAt, firstActivityAt, now })
  const backupDays = daysSince(settings.lastExportAt ?? firstActivityAt ?? now, now)

  const sets = useMemo(() => Object.values(state.setLogs), [state.setLogs])
  const sessions = useMemo(() => Object.values(state.sessions), [state.sessions])
  /** Sin contar las que se abrieron y cerraron sin anotar nada. */
  const realSessions = useMemo(() => sessionsWithSets(sessions, sets), [sessions, sets])
  const week = useMemo(() => weekActivity({ sessions: realSessions, split, now }), [realSessions, split, now])
  const goal = effectiveGoal(settings.weeklyGoal, week.planned)
  const weekText = weekMessage({ done: week.done, goal, todayIndex, trainedToday: week.trained[todayIndex] })
  const lastTrainedAt = useMemo(
    () => realSessions.reduce<number | null>((last, item) => (item.deleted ? last : Math.max(last ?? 0, item.startedAt)), null),
    [realSessions],
  )
  const comeback = isComeback(lastTrainedAt, now)
  /** Como te fue la ultima vez con cada rutina, para decirlo sin tener que ir a Progreso. */
  const lastTime = (routineId: string) => routineSummary({ sets, sessions: realSessions, routineId })

  const otherRoutines = todayRoutine
    ? routines.filter((routine) => routine.id !== todayRoutine.id)
    : routines

  /** Quita la sesion vacia (y sus notas), con forma de recuperarla. */
  const discardSession = (session: Session) => {
    const notes = Object.values(state.sessionNotes).filter((note) => !note.deleted && note.sessionId === session.id)
    removeSessionCascade(state, remove, session.id)
    showToast('Sesión descartada', 'info', {
      label: 'Deshacer',
      onAction: () => {
        for (const note of notes) save('sessionNotes', { ...note, deleted: false })
        save('sessions', { ...session, deleted: false })
      },
    })
  }

  if (activeSession) {
    return (
      <ActiveSession
        key={activeSession.id}
        session={activeSession}
        onFinished={setSummary}
        onDiscard={discardSession}
      />
    )
  }

  const exerciseCountText = (routineId: string) => {
    const count = listRoutineExercises(state, routineId).length
    return count === 0 ? 'Sin ejercicios' : `${count} ${count === 1 ? 'ejercicio' : 'ejercicios'}`
  }

  const startSession = (routine: Routine) => {
    clearSessionState()
    save('sessions', {
      id: newId(),
      routineId: routine.id,
      startedAt: Date.now(),
      endedAt: null,
      pausedMs: 0,
      pausedAt: null,
      skippedExerciseIds: [],
    })
  }

  const todayExercises = todayRoutine ? listRoutineExercises(state, todayRoutine.id) : []
  const todaySummary = todayRoutine ? lastTime(todayRoutine.id) : null
  const todaySummaryText = todaySummary ? summaryText(todaySummary) : ''
  /** Al volver sin rutina para hoy: la que llevas mas tiempo sin hacer. */
  const resumeRoutine = todayRoutine
    ? null
    : (routines
        .filter((routine) => listRoutineExercises(state, routine.id).length > 0)
        .sort((a, b) => (lastTime(a.id).lastAt ?? 0) - (lastTime(b.id).lastAt ?? 0))[0] ?? null)
  const workouts = realSessions.filter((item) => !item.deleted && item.endedAt !== null).length
  const recordCount = Object.values(state.personalRecords).filter((record) => !record.deleted).length

  /** Tu mejor serie de la vez pasada en cada ejercicio de hoy. */
  const lastBest = (exerciseId: string) => {
    const last = previousSessionSets(sets, sessions, exerciseId, '').filter((set) => set.type === 'work')
    if (last.length === 0) return null
    const best = last.reduce((top, set) =>
      set.weightKg > top.weightKg || (set.weightKg === top.weightKg && set.reps > top.reps) ? set : top,
    )
    return `${formatWeight(best.weightKg)} kg × ${best.reps}`
  }

  return (
    <Screen title="Entrenar" description="Elige la rutina de hoy y empieza.">
      {routines.length === 0 ? (
        <EmptyState
          icon={Dumbbell}
          title="Todavía no hay rutinas"
          description="Crea tu primera rutina para poder empezar a entrenar."
          action={
            <Button variant="primary" onClick={() => navigate('/rutinas')}>
              Ir a Rutinas
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-7">
          {/* Lo que ya lograste, nunca cuanto faltaste. */}
          {comeback && (
            <section data-tone="azul" className="surface-tint flex flex-col gap-3 rounded-card p-4">
              <div>
                <h2 className="font-display text-lg font-bold">Qué gusto verte de nuevo</h2>
                <p className="note-text mt-1">
                  Todo sigue aquí: {workouts} {workouts === 1 ? 'entrenamiento' : 'entrenamientos'}
                  {recordCount > 0 && ` y ${recordCount} ${recordCount === 1 ? 'récord' : 'récords'}`}. Retoma a tu
                  ritmo.
                </p>
              </div>
              {resumeRoutine && (
                <Button variant="primary" size="lg" onClick={() => startSession(resumeRoutine)}>
                  <Play size={18} fill="currentColor" />
                  <span className="truncate">Empezar {resumeRoutine.name}</span>
                </Button>
              )}
            </section>
          )}

          {hasSplit ? (
            <div className="flex flex-col gap-7 lg:grid lg:grid-cols-2 lg:items-start">
              <div className="flex flex-col gap-7">
              <div
                data-tone={todayRoutine ? toneOf(todayRoutine.id) : 'indigo'}
                className={cn(
                  'rounded-[28px] p-5 pt-6 flex flex-col gap-6',
                  todayRoutine ? 'surface-stage' : 'surface-hero',
                )}
              >
                <div className="min-w-0">
                  <p className="text-body font-semibold">
                    {todayRoutine ? `${WEEKDAYS[todayIndex]}, hoy toca` : WEEKDAYS[todayIndex]}
                  </p>
                  <h2 className="mt-1 text-hero font-extrabold tracking-tight text-balance break-words line-clamp-3">
                    {todayRoutine ? todayRoutine.name : 'Descanso'}
                  </h2>
                  <p className="mt-2.5 text-body font-medium">
                    {todayRoutine
                      ? exerciseCountText(todayRoutine.id)
                      : 'Hoy no te toca. Si quieres, entrena cualquier rutina de abajo.'}
                    {todaySummary?.lastAt != null && !comeback && `, última vez ${formatDaysAgo(todaySummary.lastAt, now)}`}
                  </p>
                  {todaySummaryText && (
                    <p className="text-body font-bold">{todaySummaryText}</p>
                  )}
                </div>

                {todayRoutine && (
                  <Button
                    variant="ink"
                    size="xl"
                    onClick={() => startSession(todayRoutine)}
                    disabled={todayExercises.length === 0}
                  >
                    <Play size={20} fill="currentColor" />
                    Empezar
                  </Button>
                )}
              </div>

              {/* La semana se lee de un vistazo y lleva al split. */}
              <button
                type="button"
                onClick={() => navigate('/rutinas/split')}
                className="flex flex-col gap-3 text-left transition-opacity duration-150 active:opacity-70"
                aria-label="Tu semana. Tocar para cambiar el split semanal"
              >
                <span className="flex items-baseline justify-between gap-2 px-1">
                  <span className="section-label">
                    Tu semana:{' '}
                    <span className="text-text tabular-nums">
                      {goal > 0 ? `${week.done} de ${goal}` : week.done}
                    </span>
                  </span>
                  <span className="flex items-center gap-1 text-sm text-muted">
                    Cambiar
                    <ChevronRight size={15} />
                  </span>
                </span>
                <WeekStrip week={week} split={split} todayIndex={todayIndex} toneOf={toneOf} />
                {weekText && !comeback && <span className="note-text px-1">{weekText}</span>}
              </button>

              </div>

              {todayRoutine && todayExercises.length > 0 && (
                <section className="flex flex-col gap-2.5">
                  <h2 className="section-label px-1">Lo de hoy</h2>
                  <Card data-tone={toneOf(todayRoutine.id)} className="flex flex-col px-4 py-1.5">
                    {todayExercises.map((link, index) => (
                      <div key={link.id} className="flex items-baseline gap-3 py-2.5">
                        <span className="w-4 shrink-0 font-display font-bold text-tone tabular-nums">{index + 1}</span>
                        <span className="min-w-0 flex-1 text-body">{exerciseName(state, link.exerciseId)}</span>
                        <span className="shrink-0 text-sm text-muted tabular-nums">
                          {lastBest(link.exerciseId) ?? `${link.workSets.length} series`}
                        </span>
                      </div>
                    ))}
                  </Card>
                </section>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/rutinas/split')}
              className="surface-card flex items-center gap-3 p-4 rounded-card text-left transition-transform duration-150 active:scale-[0.99]"
            >
              <IconTile icon={CalendarDays} tone="violeta" />
              <span className="flex-1 min-w-0">
                <span className="block text-body font-semibold">Arma tu split semanal</span>
                <span className="block text-sm text-muted">
                  Asigna una rutina a cada día y aquí verás cuál toca hoy.
                </span>
              </span>
              <ChevronRight size={18} className="text-muted shrink-0" />
            </button>
          )}

          {otherRoutines.length > 0 && (
            <section className="flex flex-col gap-2.5">
              <h2 className="section-label px-1">{todayRoutine ? 'Otras rutinas' : 'Tus rutinas'}</h2>
              {/* Una sola tarjeta con renglones: menos cajas, mas facil de leer. */}
              <Card className="flex flex-col divide-y divide-line/60 overflow-hidden">
                {otherRoutines.map((routine) => {
                  const count = listRoutineExercises(state, routine.id).length
                  const last = lastTime(routine.id).lastAt
                  return (
                    <div key={routine.id} data-tone={toneOf(routine.id)} className="flex items-center gap-3 pl-3 pr-2 py-3">
                      <RoutineBadge name={routine.name} tone={toneOf(routine.id)} />
                      <div className="min-w-0 flex-1">
                        <p className="text-body font-semibold truncate">{routine.name}</p>
                        <p className="text-sm text-muted truncate">
                          {exerciseCountText(routine.id)}
                          {last !== null && !comeback && ` · ${formatDaysAgo(last, now)}`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => startSession(routine)}
                        disabled={count === 0}
                        aria-label={`Empezar ${routine.name}`}
                        className="grid place-items-center size-11 shrink-0 rounded-full bg-tone-soft text-tone-hi transition-transform duration-150 active:scale-90 disabled:opacity-30 disabled:pointer-events-none"
                      >
                        <Play size={17} fill="currentColor" />
                      </button>
                    </div>
                  )
                })}
              </Card>
            </section>
          )}

          {backupDue && (
            <button
              type="button"
              onClick={() => navigate('/ajustes?ver=respaldo')}
              className="flex items-center gap-2.5 min-h-12 px-3.5 rounded-control border border-dashed border-line text-left text-sm text-muted hover:text-text transition-colors duration-150"
            >
              <HardDriveDownload size={16} className="shrink-0" />
              <span className="flex-1 min-w-0">
                {settings.lastExportAt === null
                  ? 'Todavía no guardas un respaldo de tus datos'
                  : `Hace ${backupDays} días que no guardas un respaldo`}
              </span>
              <ChevronRight size={16} className="shrink-0" />
            </button>
          )}
        </div>
      )}

      <Modal
        open={summary !== null}
        onClose={() => setSummary(null)}
        title="Sesión terminada"
        description={summary?.routineName}
        footer={
          <Button variant="primary" block size="lg" onClick={() => setSummary(null)}>
            Listo
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="flex justify-center py-1">
            <span
              className={cn(
                'grid place-items-center size-24 rounded-[30px] surface-glow animate-pop',
              )}
            >
              {(summary?.records ?? 0) > 0 ? <Trophy size={44} strokeWidth={1.9} /> : <Check size={48} strokeWidth={2.6} />}
            </span>
          </div>

          <p className="text-center font-display text-[22px] font-bold leading-snug text-balance">
            {summary?.outcome.headline}
          </p>

          {(summary?.outcome.improved.length ?? 0) > 0 && (
            <ul className="surface-card flex flex-col divide-y divide-line/60 rounded-control px-3.5">
              {summary?.outcome.improved.map((item) => (
                <li key={item.exerciseId} className="flex items-center gap-3 py-2.5">
                  <TrendingUp size={18} aria-hidden="true" className="shrink-0 text-accent-hi" />
                  <span className="min-w-0 flex-1 text-body">{exerciseName(state, item.exerciseId)}</span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-accent-hi">{item.text}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              ['Duración', formatDuration(summary?.durationMs ?? 0)],
              ['Series', String(summary?.sets ?? 0)],
              ['Esta semana', goal > 0 ? `${week.done} de ${goal}` : `${week.done} ${week.done === 1 ? 'día' : 'días'}`],
            ].map(([label, value], index) => (
              <div
                key={label}
                className="surface-well px-2 py-3 rounded-control animate-rise"
                style={{ animationDelay: `${120 + index * 70}ms` }}
              >
                <p className="text-xs text-muted">{label}</p>
                <p className="mt-1 font-display text-[21px] font-bold tracking-tight tabular-nums">{value}</p>
              </div>
            ))}
          </div>

          {(summary?.records ?? 0) > 0 && (
            <p className="flex items-center justify-center gap-2 h-11 rounded-control bg-violet-soft border border-violet-dim text-violet text-sm font-semibold animate-glow">
              <Trophy size={16} />
              {summary?.records === 1 ? '1 récord nuevo' : `${summary?.records} récords nuevos`}
            </p>
          )}

          {(summary?.skipped ?? 0) > 0 && (
            <p className="flex items-center justify-center gap-2 text-sm text-muted">
              <SkipForward size={15} />
              {summary?.skipped === 1 ? '1 ejercicio saltado' : `${summary?.skipped} ejercicios saltados`}
            </p>
          )}
        </div>
      </Modal>
    </Screen>
  )
}
