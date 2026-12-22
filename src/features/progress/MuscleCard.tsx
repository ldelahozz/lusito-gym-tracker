import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { Card } from '@/core/ui/Card'
import { InfoTip } from '@/core/ui/InfoTip'
import { cn } from '@/core/ui/cn'
import { formatWeight } from '@/core/logic/format'
import { MUSCLES, MUSCLE_LABELS, musclesOf, weeklyMuscleSets, type Muscle } from '@/core/logic/muscles'
import { startOfWeek } from '@/core/logic/weekPlan'
import { useData } from '@/core/sync/data-context'
import { exerciseName, listRoutineExercises, listRoutines } from '@/core/sync/selectors'

/** Referencia suave: ni es un minimo ni se pinta distinto a quien no llega. */
const REFERENCE = 10

/** Cuantas series llevo cada musculo esta semana o la pasada. */
export function MuscleCard() {
  const { state } = useData()
  const navigate = useNavigate()
  const [picked, setPicked] = useState<'this' | 'last' | null>(null)

  const now = Date.now()
  const weekStart = startOfWeek(now)
  const { thisWeek, lastWeek, planned } = useMemo(() => {
    const params = { sets: Object.values(state.setLogs), sessions: Object.values(state.sessions), exercises: state.exercises }
    const inRoutines = new Set<Muscle>()
    for (const routine of listRoutines(state)) {
      for (const link of listRoutineExercises(state, routine.id)) {
        const exercise = state.exercises[link.exerciseId]
        const map = exercise ? musclesOf(exercise) : null
        map?.main.forEach((muscle) => inRoutines.add(muscle))
      }
    }
    return {
      thisWeek: weeklyMuscleSets({ ...params, at: weekStart }),
      lastWeek: weeklyMuscleSets({ ...params, at: weekStart - 3.5 * 86_400_000 }),
      planned: inRoutines,
    }
  }, [state, weekStart])

  const isEmpty = (week: typeof thisWeek) => Object.keys(week.sets).length === 0 && week.unknown.length === 0
  if (isEmpty(thisWeek) && isEmpty(lastWeek)) return null

  // Al empezar la semana todavia no hay nada: se abre con la pasada.
  const shown = picked ?? (isEmpty(thisWeek) ? 'last' : 'this')
  const week = shown === 'this' ? thisWeek : lastWeek
  const rows = MUSCLES.filter((muscle) => planned.has(muscle) || thisWeek.sets[muscle] || lastWeek.sets[muscle])
    .map((muscle) => ({ muscle, count: week.sets[muscle] ?? 0 }))
    .sort((a, b) => b.count - a.count)
  const scale = Math.max(REFERENCE * 1.2, ...rows.map((row) => row.count))

  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="px-1 section-label flex items-center gap-2">
        Series por músculo
        <InfoTip topic="muscleSets" />
      </h2>
      <Card className="flex flex-col gap-4 p-4">
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Semana que se muestra">
          {(['this', 'last'] as const).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={shown === key}
              onClick={() => setPicked(key)}
              className={cn('h-11 rounded-control text-sm', shown === key ? 'surface-glow font-semibold' : 'surface-well text-muted')}
            >
              {key === 'this' ? 'Esta semana' : 'Semana pasada'}
            </button>
          ))}
        </div>

        <ul className="flex flex-col gap-3">
          {rows.map(({ muscle, count }) => (
            <li key={muscle} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-body">{MUSCLE_LABELS[muscle]}</span>
                <span className="shrink-0 text-sm font-semibold tabular-nums">
                  {formatWeight(count)} {count === 1 ? 'serie' : 'series'}
                </span>
              </div>
              <div className="relative h-2.5 rounded-full bg-line/50" aria-hidden="true">
                <div className="h-full rounded-full bg-accent" style={{ width: `${(count / scale) * 100}%` }} />
                <span className="absolute -inset-y-0.5 w-0.5 bg-muted" style={{ left: `${(REFERENCE / scale) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>

        <p className="note-text">La rayita marca 10 series. Es una referencia, no una obligación: con menos también avanzas.</p>

        {week.unknown.length > 0 && (
          <button
            type="button"
            onClick={() => navigate('/rutinas/ejercicios')}
            className="surface-key flex min-h-14 items-center gap-3 rounded-control px-3.5 py-2 text-left"
          >
            <span className="min-w-0 flex-1 text-sm">
              Falta decir qué músculo trabaja: {week.unknown.map((id) => exerciseName(state, id)).join(', ')}
            </span>
            <ChevronRight size={18} className="shrink-0 text-muted" />
          </button>
        )}
      </Card>
    </section>
  )
}
