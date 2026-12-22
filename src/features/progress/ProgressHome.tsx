import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowUp, ChevronRight, Equal, SkipForward, Sparkles, TrendingUp, Trophy } from 'lucide-react'
import { Card } from '@/core/ui/Card'
import { EmptyState } from '@/core/ui/EmptyState'
import { InfoTip } from '@/core/ui/InfoTip'
import { BodyCard } from '@/features/body/BodyCard'
import { ProgressRing } from '@/core/ui/ProgressRing'
import { Screen } from '@/core/ui/Screen'
import { RoutineBadge } from '@/core/ui/RoutineBadge'
import { Sparkline } from '@/core/ui/Sparkline'
import { cn } from '@/core/ui/cn'
import { formatDate, formatWeight } from '@/core/logic/format'
import { finishedSessions, routineSummary, routineVolumes, sessionsWithSets } from '@/core/logic/progress'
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
          <h2 className="px-1 section-label">Tu cuerpo</h2>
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

  const chip = 'inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-xs font-medium whitespace-nowrap'

  return (
    <Screen title="Progreso" description="Cómo vas en cada rutina, sesión contra sesión.">
      <div className="mx-auto w-full max-w-2xl flex flex-col gap-6">
        <Card variant="hero" className="p-5 flex items-center gap-5">
          <ProgressRing
            value={goal > 0 ? Math.min(1, week.done / goal) : 0}
            size={92}
            stroke={10}
            label={`${week.done} de ${goal} días esta semana`}
          >
            <span className="font-display text-title font-bold tabular-nums">
              {week.done}
              <span className="text-sm text-soft font-semibold">/{goal}</span>
            </span>
          </ProgressRing>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-accent-hi">Esta semana</p>
            <p className="font-display text-[22px] font-bold leading-snug">
              {goal > 0
                ? `${week.done} de ${goal} días`
                : `${week.done} ${week.done === 1 ? 'día' : 'días'}`}
            </p>
            {weekText && <p className="note-text mt-1">{weekText}</p>}
            {monthRecords > 0 && (
              <p className="note-text mt-1">
                {monthRecords} {monthRecords === 1 ? 'récord' : 'récords'} en los últimos 30 días
              </p>
            )}
          </div>
        </Card>

        <section className="flex flex-col gap-2.5">
          <h2 className="px-1 section-label flex items-center gap-2">
            Tus rutinas
            <InfoTip topic="trend" />
          </h2>
          {routines.map(({ routineId, name, archived, summary }) => {
            const volumes = routineVolumes({ sets, sessions, routineId })
            return (
              <button
                key={routineId}
                type="button"
                onClick={() => navigate(`/progreso/rutina/${routineId}`)}
                data-tone={toneOf(routineId)}
                className="surface-tint w-full flex flex-col gap-3 p-4 rounded-card text-left transition-transform duration-150 active:scale-[0.99]"
              >
                <div className="w-full flex items-center gap-3">
                  <RoutineBadge name={name} tone={toneOf(routineId)} />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-lg font-bold truncate">
                      {name}
                      {archived && <span className="text-muted text-sm font-normal"> &middot; archivada</span>}
                    </p>
                    <p className="text-sm text-muted">
                      {summary.sessions} {summary.sessions === 1 ? 'sesión' : 'sesiones'}
                      {summary.lastAt !== null && (
                        <>
                          {' · '}
                          <span className="whitespace-nowrap">última {formatDate(summary.lastAt)}</span>
                        </>
                      )}
                    </p>
                  </div>
                  <Sparkline values={volumes} width={72} label={`Volumen de las últimas ${volumes.length} sesiones`} />
                  <ChevronRight size={18} className="text-muted shrink-0" />
                </div>

                {summary.sessions > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {summary.up > 0 && (
                      <span className={cn(chip, 'bg-accent-soft text-accent-hi')}>
                        <ArrowUp size={12} />
                        {summary.up} {summary.up === 1 ? 'subió' : 'subieron'}
                      </span>
                    )}
                    {summary.same > 0 && (
                      <span className={cn(chip, 'surface-well text-muted')}>
                        <Equal size={12} />
                        {summary.same} igual
                      </span>
                    )}
                    {summary.down > 0 && (
                      <span className={cn(chip, 'surface-well text-muted')}>
                        <ArrowDown size={12} />
                        {summary.down} {summary.down === 1 ? 'bajó' : 'bajaron'}
                      </span>
                    )}
                    {summary.fresh > 0 && (
                      <span className={cn(chip, 'surface-well text-muted')}>
                        <Sparkles size={12} />
                        {summary.fresh} {summary.fresh === 1 ? 'nuevo' : 'nuevos'}
                      </span>
                    )}
                    {summary.skipped > 0 && (
                      <span className={cn(chip, 'surface-well text-muted')}>
                        <SkipForward size={12} />
                        {summary.skipped} {summary.skipped === 1 ? 'saltado' : 'saltados'}
                      </span>
                    )}
                  </div>
                )}
              </button>
            )
          })}
        </section>

        <MuscleCard />

        <section className="flex flex-col gap-2.5">
          <h2 className="px-1 section-label">Tu cuerpo</h2>
          <BodyCard />
        </section>

        {records.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className="px-1 section-label flex items-center gap-2">
              Récords recientes
              <InfoTip topic="records" />
            </h2>
            <Card className="flex flex-col divide-y divide-line/60 overflow-hidden">
            {records.map((record) => (
                <button
                  key={record.id}
                  type="button"
                  onClick={() => navigate(`/progreso/ejercicio/${record.exerciseId}`)}
                  className="w-full p-3 flex items-center gap-3 text-left transition-colors duration-150 active:bg-accent/8"
                >
                  <span className="grid place-items-center size-11 shrink-0 rounded-control bg-violet-soft text-violet">
                    <Trophy size={20} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-body font-semibold line-clamp-2">{exerciseName(state, record.exerciseId)}</p>
                    <p className="text-sm text-muted">
                      {PR_LABELS[record.kind]} &middot; {formatDate(record.achievedAt)}
                    </p>
                  </div>
                  <span className="shrink-0 font-display text-lg font-bold tabular-nums text-violet">
                    {record.kind === 'reps'
                      ? `${record.value} reps`
                      : `${formatWeight(Math.round(record.value * 10) / 10)} kg`}
                  </span>
                </button>
            ))}
            </Card>
          </section>
        )}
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
