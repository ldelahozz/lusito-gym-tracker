import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Copy,
  CalendarDays,
  Dumbbell,
  ListChecks,
  MoreHorizontal,
  Plus,
  Trash,
} from 'lucide-react'
import { ActionSheet } from '@/core/ui/ActionSheet'
import { Button } from '@/core/ui/Button'
import { ConfirmDialog } from '@/core/ui/ConfirmDialog'
import { EmptyState } from '@/core/ui/EmptyState'
import { ExerciseArt } from '@/core/ui/ExerciseArt'
import { cn } from '@/core/ui/cn'
import { RoutineBadge } from '@/core/ui/RoutineBadge'
import { IconButton } from '@/core/ui/IconButton'
import { Screen } from '@/core/ui/Screen'
import { useToast } from '@/core/ui/toast-context'
import { WEEKDAYS_SHORT, daysUsing, removeRoutineFromSplit } from '@/core/logic/weekPlan'
import { exerciseArt } from '@/core/logic/exerciseArt'
import { nextTone } from '@/core/logic/tones'
import { useRoutineTones } from '@/core/useRoutineTones'
import { newId } from '@/core/model/ids'
import type { Routine } from '@/core/model/types'
import { useData } from '@/core/sync/data-context'
import { exerciseName, listRoutineExercises, listRoutines, nextOrder } from '@/core/sync/selectors'
import { NEW_ROUTINE_NAME, buildReorder, buildRoutineCopy, routineHasHistory } from './routine-actions'

export function RoutinesScreen() {
  const { state, settings, save, saveMany, remove } = useData()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const toneOf = useRoutineTones()
  const [showArchived, setShowArchived] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<Routine | null>(null)
  const [menuFor, setMenuFor] = useState<Routine | null>(null)

  const routines = useMemo(() => listRoutines(state, showArchived), [state, showArchived])
  const archivedCount = useMemo(
    () => listRoutines(state, true).filter((routine) => routine.archived).length,
    [state],
  )

  const createRoutine = () => {
    const id = newId()
    save('routines', {
      id,
      name: NEW_ROUTINE_NAME,
      order: nextOrder(listRoutines(state, true)),
      archived: false,
      tone: nextTone(Object.values(state.routines)),
    })
    navigate(`/rutinas/${id}`)
  }

  const duplicate = (routine: Routine) => {
    saveMany(buildRoutineCopy(state, routine))
    showToast('Rutina duplicada')
  }

  const move = (routine: Routine, direction: -1 | 1) => {
    const changes = buildReorder(routines, routine.id, direction)
    if (changes.length === 0) return
    saveMany(changes.map((doc) => ({ collection: 'routines' as const, doc })))
  }

  const toggleArchive = (routine: Routine) => {
    save('routines', { ...routine, archived: !routine.archived })
    showToast(routine.archived ? 'Rutina restaurada' : 'Rutina archivada')
  }

  const confirmDelete = () => {
    if (!pendingDelete) return
    for (const link of listRoutineExercises(state, pendingDelete.id)) {
      remove('routineExercises', link)
    }
    remove('routines', pendingDelete)
    // Si estaba en el split semanal, ese dia queda en descanso.
    if (daysUsing(settings.weeklySplit, pendingDelete.id).length > 0) {
      save('settings', {
        ...settings,
        weeklySplit: removeRoutineFromSplit(settings.weeklySplit, pendingDelete.id),
      })
    }
    setPendingDelete(null)
    showToast('Rutina eliminada')
  }

  const menuIndex = menuFor ? routines.findIndex((routine) => routine.id === menuFor.id) : -1

  /** Lo que se configura aparte de las rutinas: un renglon cada cosa. */
  const shortcut = (to: string, Icon: typeof CalendarDays, title: string, hint: string) => (
    <button type="button" onClick={() => navigate(to)} className="flex w-full items-center gap-3 py-3 text-left active:opacity-70">
      <Icon size={20} strokeWidth={1.75} className="mx-3 shrink-0 text-soft" />
      <span className="min-w-0 flex-1">
        <span className="block text-body font-semibold">{title}</span>
        <span className="block text-sm text-muted">{hint}</span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-muted" />
    </button>
  )

  return (
    <Screen title="Rutinas" description="Arma tus rutinas aquí. Se sincronizan solas con el celular.">
      <div className="mx-auto w-full max-w-2xl">
      {routines.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title={showArchived ? 'No hay rutinas archivadas' : 'Todavía no hay rutinas'}
          description="Crea una rutina, ponle nombre y agrégale los ejercicios que haces."
        />
      ) : (
        <ul className="flex flex-col divide-y divide-line/50">
          {routines.map((routine) => {
            const names = listRoutineExercises(state, routine.id).map((link) => exerciseName(state, link.exerciseId))
            const arts = names.map(exerciseArt).filter((art) => art !== null)
            const days = daysUsing(settings.weeklySplit, routine.id).map((day) => WEEKDAYS_SHORT[day])
            return (
              <li key={routine.id} className={cn('flex items-start gap-1 py-3.5', routine.archived && 'opacity-60')}>
                <button
                  type="button"
                  onClick={() => navigate(`/rutinas/${routine.id}`)}
                  className="flex min-w-0 flex-1 items-start gap-3 text-left active:opacity-70"
                >
                  <RoutineBadge name={routine.name} tone={toneOf(routine.id)} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-body font-semibold break-words">{routine.name}</span>
                    <span className="block text-sm text-muted">
                      {names.length === 0 ? 'Sin ejercicios' : `${names.length} ${names.length === 1 ? 'ejercicio' : 'ejercicios'}`}
                      {days.length > 0 && `, ${days.join(', ')}`}
                      {routine.archived && ', archivada'}
                    </span>
                    {arts.length > 0 && (
                      <span className="mt-2 flex h-14 flex-wrap gap-1.5 overflow-hidden">
                        {arts.map((art, index) => (
                          <ExerciseArt key={`${art}-${index}`} art={art} pose={0} lazy className="size-14 shrink-0" />
                        ))}
                      </span>
                    )}
                  </span>
                </button>
                <IconButton
                  icon={MoreHorizontal}
                  label={`Opciones de ${routine.name}`}
                  className="-mr-2"
                  onClick={() => setMenuFor(routine)}
                />
              </li>
            )
          })}
        </ul>
      )}

      <Button variant="primary" size="lg" block className="mt-4" onClick={createRoutine}>
        <Plus size={20} />
        Nueva rutina
      </Button>

      <div className="mt-6 flex flex-col divide-y divide-line/50 border-t border-line/50">
        {shortcut('/rutinas/split', CalendarDays, 'Mi semana', 'Qué rutina toca cada día')}
        {shortcut('/rutinas/ejercicios', Dumbbell, 'Mis ejercicios', 'Cambiar nombres, músculos y más')}
      </div>

      {archivedCount > 0 && (
        <div className="mt-6 flex justify-center">
          <Button variant="ghost" size="sm" onClick={() => setShowArchived((value) => !value)}>
            {showArchived ? 'Ocultar archivadas' : `Ver archivadas (${archivedCount})`}
          </Button>
        </div>
      )}

      </div>

      <ActionSheet
        open={menuFor !== null}
        title={menuFor?.name ?? ''}
        onClose={() => setMenuFor(null)}
        actions={
          menuFor
            ? [
                {
                  icon: ArrowUp,
                  label: 'Subir en la lista',
                  onSelect: () => move(menuFor, -1),
                  disabled: menuIndex <= 0,
                },
                {
                  icon: ArrowDown,
                  label: 'Bajar en la lista',
                  onSelect: () => move(menuFor, 1),
                  disabled: menuIndex === routines.length - 1,
                },
                { icon: Copy, label: 'Duplicar', onSelect: () => duplicate(menuFor) },
                {
                  icon: menuFor.archived ? ArchiveRestore : Archive,
                  label: menuFor.archived ? 'Restaurar' : 'Archivar',
                  onSelect: () => toggleArchive(menuFor),
                },
                ...(routineHasHistory(state, menuFor.id)
                  ? []
                  : [{ icon: Trash, label: 'Eliminar', onSelect: () => setPendingDelete(menuFor), subtle: true }]),
              ]
            : []
        }
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Eliminar rutina"
        description={`Se elimina "${pendingDelete?.name ?? ''}". No tiene entrenamientos registrados, así que no pierdes historial.`}
        confirmLabel="Eliminar"
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </Screen>
  )
}
