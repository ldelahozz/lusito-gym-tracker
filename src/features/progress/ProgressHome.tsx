import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, TrendingUp } from 'lucide-react'
import { EmptyState } from '@/core/ui/EmptyState'
import { InfoTip } from '@/core/ui/InfoTip'
import { BodyCard } from '@/features/body/BodyCard'
import { Screen } from '@/core/ui/Screen'
import { RoutineBadge } from '@/core/ui/RoutineBadge'
import { Sparkline } from '@/core/ui/Sparkline'
import { formatDate, formatWeight } from '@/core/logic/format'
import { finishedSessions, routineSummary, routineVolumes, sessionsWithSets, summaryText } from '@/core/logic/progress'
import { effectiveGoal, weekMessage } from '@/core/logic/weekGoal'
import { weekActivity, weekdayIndex } from '@/core/logic/weekPlan'
import { PR_LABELS } from '@/core/logic/prs'
import { useRoutineTones } from '@/core/useRoutineTones'
import { useData } from '@/core/sync/data-context'
import { exerciseName } from '@/core/sync/selectors'
import { MuscleCard } from './MuscleCard'

export function ProgressHome() {
  const { state, settings } = useData()
  const navigate = useNavigate()
  const toneOf = useRoutineTones()

  const sets = useMemo(() => Object.values(state.setLogs), [state.setLogs])
  const sessions = useMemo(() => sessionsWithSets(Object.values(state.sessions), sets), [state.sessions, sets])

  /** Rutinas con al menos una sesion terminada, la mas reciente primero. */
  const routines = useMemo(() => {
    const ids = new Set(finishedSessions(sessions).map((session) => session.routineId))
    return [...ids]
      .map((routineId) => ({
        routineId,
        name: state.routines[routineId]?.name ?? 'Rutina borrada',
        archived: state.routines[routineId]?.archived ?? false,
        summary: routineSummary({ sets, sessions, routineId }),
      }))
      .sort((a, b) => (b.summary.lastAt ?? 0) - (a.summary.lastAt ?? 0))
  }, [sets, sessions, state.routines])

  const records = useMemo(() => {
    const liveSets = new Set(sets.filter((log) => !log.deleted).map((log) => log.id))
    return Object.values(state.personalRecords)
      .filter((record) => !record.deleted && liveSets.has(record.setLogId))
      .sort((a, b) => b.achievedAt - a.achievedAt)
      .slice(0, 5)
  }, [state.personalRecords, sets])

  if (routines.length === 0) {
    return (
      <Screen title="Progreso" description="Cómo vas en cada rutina, sesión contra sesión.">
        <EmptyState
          icon={TrendingUp}
          title="Sin sesiones todavía"
          description="Termina tu primer entrenamiento y aquí verás cómo vas en cada rutina."
        />
        <section className="mx-auto w-full max-w-2xl flex flex-col gap-2.5">
          <h2 className="section-label">Tu cuerpo</h2>
          <BodyCard />
        </section>
      </Screen>
    )
  }

  const now = Date.now()
  const week = weekActivity({ sessions, split: settings.weeklySplit, now })
  const goal = effectiveGoal(settings.weeklyGoal, week.planned)
  const todayIndex = weekdayIndex(new Date(now))
  const weekText = weekMessage({ done: week.done, goal, todayIndex, trainedToday: week.trained[todayIndex] })
  const monthRecords = records30(state.personalRecords, sets, now)

  return (
    <Screen title="Progreso" description="Cómo vas en cada rutina, sesión contra sesión.">
      <div className="mx-auto w-full max-w-2xl flex flex-col gap-9">
        <section>
          <p className="font-display text-hero font-bold tracking-tight tabular-nums">
            {goal > 0 ? `${week.done} de ${goal}` : week.done}
            <span className="ml-2 font-sans text-body font-normal tracking-normal text-muted">
              {goal === 0 && week.done === 1 ? 'día' : 'días'} esta semana
            </span>
          </p>
          {weekText && <p className="note-text mt-1">{weekText}</p>}
        </section>

        <section className="flex flex-col gap-1">
          <h2 className="section-label flex items-center gap-2">
            Tus rutinas
            <InfoTip topic="trend" />
          </h2>
          <div className="flex flex-col divide-y divide-line/50">
            {routines.map(({ routineId, name, archived, summary }) => {
              const volumes = routineVolumes({ sets, sessions, routineId })
              const changes = summaryText(summary)
              return (
                <button
                  key={routineId}
                  type="button"
                  onClick={() => navigate(`/progreso/rutina/${routineId}`)}
                  data-tone={toneOf(routineId)}
                  className="flex w-full items-center gap-3 py-3.5 text-left active:opacity-70"
                >
                  <RoutineBadge name={name} tone={toneOf(routineId)} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-body font-semibold break-words">
                      {name}
                      {archived && <span className="text-sm font-normal text-muted">, archivada</span>}
                    </span>
                    {changes && <span className="block text-sm text-soft">{changes}</span>}
                    <span className="block text-sm text-muted">
                      {summary.sessions} {summary.sessions === 1 ? 'sesión' : 'sesiones'}
                      {summary.lastAt !== null && `, última ${formatDate(summary.lastAt)}`}
                    </span>
                  </span>
                  <Sparkline values={volumes} width={64} label={`Volumen de las últimas ${volumes.length} sesiones`} />
                  <ChevronRight size={18} className="shrink-0 text-muted" />
                </button>
              )
            })}
          </div>
        </section>

        {records.length > 0 && (
          <section className="flex flex-col gap-1">
            <h2 className="section-label flex items-center gap-2">
              Récords recientes
              <InfoTip topic="records" />
            </h2>
            {monthRecords > 0 && <p className="text-sm text-muted">{monthRecords} en los últimos 30 días</p>}
            <div className="flex flex-col divide-y divide-line/50">
              {records.map((record) => (
                <button
                  key={record.id}
                  type="button"
                  onClick={() => navigate(`/progreso/ejercicio/${record.exerciseId}`)}
                  className="flex w-full items-center gap-3 py-3 text-left active:opacity-70"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-body font-semibold line-clamp-2">{exerciseName(state, record.exerciseId)}</span>
                    <span className="block text-sm text-muted">
                      {PR_LABELS[record.kind]}, {formatDate(record.achievedAt)}
                    </span>
                  </span>
                  <span className="shrink-0 font-display text-lg font-bold tabular-nums text-violet">
                    {record.kind === 'reps'
                      ? `${record.value} reps`
                      : `${formatWeight(Math.round(record.value * 10) / 10)} kg`}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        <MuscleCard />

        <section className="flex flex-col gap-2.5">
          <h2 className="section-label">Tu cuerpo</h2>
          <BodyCard />
        </section>
      </div>
    </Screen>
  )
}

/** Cuantos records (de series que siguen existiendo) cayeron en los ultimos 30 dias. */
function records30(
  personalRecords: Record<string, { deleted?: boolean; setLogId: string; achievedAt: number }>,
  sets: readonly { id: string; deleted?: boolean }[],
  now: number,
): number {
  const liveSets = new Set(sets.filter((log) => !log.deleted).map((log) => log.id))
  const since = now - 30 * 86_400_000
  return Object.values(personalRecords).filter(
    (record) => !record.deleted && liveSets.has(record.setLogId) && record.achievedAt >= since,
  ).length
}
