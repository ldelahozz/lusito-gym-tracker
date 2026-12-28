import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, ChevronRight, Dumbbell, Moon } from 'lucide-react'
import { Button } from '@/core/ui/Button'
import { EmptyState } from '@/core/ui/EmptyState'
import { RoutineBadge } from '@/core/ui/RoutineBadge'
import { NumberField } from '@/core/ui/NumberField'
import { Modal } from '@/core/ui/Modal'
import { Screen } from '@/core/ui/Screen'
import { cn } from '@/core/ui/cn'
import {
  WEEKDAYS,
  isSplitEmpty,
  normalizeSplit,
  setDayRoutine,
  weekdayIndex,
} from '@/core/logic/weekPlan'
import { effectiveGoal } from '@/core/logic/weekGoal'
import { useRoutineTones } from '@/core/useRoutineTones'
import { useData } from '@/core/sync/data-context'
import { listRoutines } from '@/core/sync/selectors'

export function WeekSplitScreen() {
  const { state, settings, save } = useData()
  const navigate = useNavigate()
  const toneOf = useRoutineTones()
  const [editingDay, setEditingDay] = useState<number | null>(null)

  const routines = useMemo(() => listRoutines(state), [state])
  const split = useMemo(() => normalizeSplit(settings.weeklySplit), [settings.weeklySplit])
  const today = weekdayIndex(new Date())

  const assign = (dayIndex: number, routineId: string | null) => {
    save('settings', { ...settings, weeklySplit: setDayRoutine(split, dayIndex, routineId) })
    setEditingDay(null)
  }

  const planned = split.filter((id) => id !== null).length
  /** Si coincide con los dias planeados no se guarda: asi sigue los cambios de tu semana. */
  const setGoal = (goal: number) => save('settings', { ...settings, weeklyGoal: goal === planned ? null : goal })

  const nameOf = (routineId: string | null) =>
    routines.find((routine) => routine.id === routineId)?.name ?? null

  return (
    <Screen
      title="Mi semana"
      description="Asigna una rutina a cada día. Los días sin rutina son descanso."
      actions={
        <Button variant="ghost" onClick={() => navigate('/rutinas')}>
          <ArrowLeft size={18} />
          Rutinas
        </Button>
      }
    >
      <div className="mx-auto w-full max-w-2xl flex flex-col gap-4">
        {routines.length === 0 ? (
          <EmptyState
            icon={Dumbbell}
            title="Primero crea una rutina"
            description="Cuando tengas rutinas podrás repartirlas en la semana."
            action={
              <Button variant="primary" onClick={() => navigate('/rutinas')}>
                Ir a Rutinas
              </Button>
            }
          />
        ) : (
          <>
            <div className="flex flex-col gap-2">
              {WEEKDAYS.map((day, index) => {
                const name = nameOf(split[index])
                const isToday = index === today
                return (
                  <button
                    key={day}
                    data-tone={name ? toneOf(split[index]) : 'azul'}
                    type="button"
                    onClick={() => setEditingDay(index)}
                    className={cn(
                      'w-full flex items-center gap-3 min-h-16 px-4 py-3 rounded-card text-left',
                      'transition-[border-color,transform] duration-150 active:scale-[0.99]',
                      isToday ? 'surface-tint ring-1 ring-tone-dim' : name ? 'surface-tint' : 'border border-line/60',
                    )}
                  >
                    <span className="w-20 shrink-0">
                      <span
                        className={cn(
                          'block text-sm',
                          isToday ? 'text-tone-hi font-semibold' : 'text-soft',
                        )}
                      >
                        {day}
                      </span>
                      {isToday && <span className="block text-xs text-muted">Hoy</span>}
                    </span>

                    <span className="flex-1 min-w-0">
                      {name ? (
                        <span className="flex items-center gap-3 min-w-0">
                          <RoutineBadge name={name} tone={toneOf(split[index])} className="size-9 rounded-[12px] text-body" />
                          <span className="text-body font-semibold truncate">{name}</span>
                        </span>
                      ) : (
                        <span className="flex items-center gap-1.5 text-body text-muted">
                          <Moon size={15} />
                          Descanso
                        </span>
                      )}
                    </span>

                    <ChevronRight size={18} className="text-muted shrink-0" />
                  </button>
                )
              })}
            </div>

            <p className="note-text px-1">
              Una misma rutina puede ir en varios días. Esto no te obliga a nada: siempre puedes
              entrenar otra rutina cualquier día.
            </p>

            {!isSplitEmpty(split) && (
              <section className="surface-card flex flex-col gap-3 rounded-card p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="min-w-40 flex-1 text-body font-semibold">¿Cuántos días quieres entrenar por semana?</h2>
                  <NumberField
                    value={effectiveGoal(settings.weeklyGoal, planned)}
                    onChange={setGoal}
                    min={1}
                    max={7}
                    ariaLabel="Días de entreno por semana"
                    className="w-40"
                  />
                </div>
                <p className="note-text">
                  Cuenta cualquier día que entrenes. Puede ser menos de lo que planeaste, para tener margen si un día no
                  puedes.
                </p>
              </section>
            )}

            {!isSplitEmpty(split) && (
              <Button variant="primary" size="lg" onClick={() => navigate('/entrenar')}>
                <Check size={20} />
                Listo
              </Button>
            )}
          </>
        )}
      </div>

      <Modal
        open={editingDay !== null}
        onClose={() => setEditingDay(null)}
        title={editingDay === null ? '' : WEEKDAYS[editingDay]}
        description="¿Qué toca este día?"
      >
        <div className="flex flex-col gap-2">
          {routines.map((routine) => {
            const selected = editingDay !== null && split[editingDay] === routine.id
            return (
              <button
                key={routine.id}
                type="button"
                onClick={() => editingDay !== null && assign(editingDay, routine.id)}
                className={cn(
                  'w-full flex items-center gap-3 h-14 px-4 rounded-control text-left',
                  'border transition-colors duration-150',
                  selected ? 'bg-accent-soft border-accent-dim text-accent-hi font-semibold' : 'surface-key border-transparent',
                )}
              >
                <RoutineBadge name={routine.name} tone={toneOf(routine.id)} className="size-9 rounded-[12px] text-body" />
                <span className="flex-1 min-w-0 truncate text-body">{routine.name}</span>
                {selected && <Check size={18} className="shrink-0" />}
              </button>
            )
          })}

          <button
            type="button"
            onClick={() => editingDay !== null && assign(editingDay, null)}
            className={cn(
              'w-full flex items-center gap-3 h-14 px-4 rounded-control text-left',
              'border transition-colors duration-150',
              editingDay !== null && split[editingDay] === null
                ? 'bg-accent-soft border-accent-dim text-accent-hi font-semibold'
                : 'surface-key border-transparent text-soft',
            )}
          >
            <Moon size={16} className="shrink-0" />
            <span className="flex-1 min-w-0 truncate text-body">Descanso</span>
            {editingDay !== null && split[editingDay] === null && (
              <Check size={18} className="shrink-0" />
            )}
          </button>
        </div>
      </Modal>
    </Screen>
  )
}
