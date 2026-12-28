import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowDown, ArrowLeft, ArrowUp, ArrowUpDown, Check, ChevronRight, Dumbbell, Plus, Trash } from 'lucide-react'
import { Button } from '@/core/ui/Button'
import { EmptyState } from '@/core/ui/EmptyState'
import { ExerciseArt } from '@/core/ui/ExerciseArt'
import { IconButton } from '@/core/ui/IconButton'
import { Input } from '@/core/ui/Input'
import { Modal } from '@/core/ui/Modal'
import { Screen } from '@/core/ui/Screen'
import { cn } from '@/core/ui/cn'
import { useToast } from '@/core/ui/toast-context'
import { exerciseArt } from '@/core/logic/exerciseArt'
import { formatRepRange } from '@/core/logic/format'
import { sameTarget } from '@/core/logic/plannedSets'
import { ROUTINE_TONES, TONE_LABELS } from '@/core/logic/tones'
import { useRoutineTones } from '@/core/useRoutineTones'
import { newId } from '@/core/model/ids'
import {
  DEFAULT_REST_SECONDS,
  DEFAULT_TARGET_SETS,
  DEFAULT_WARMUP_REST_SECONDS,
  defaultPlannedSet,
  type RoutineExercise,
} from '@/core/model/types'
import { useData } from '@/core/sync/data-context'
import { exerciseName, listRoutineExercises, nextOrder } from '@/core/sync/selectors'
import { NEW_ROUTINE_NAME, buildReorder } from './routine-actions'
import { ExercisePicker } from './ExercisePicker'
import { ExerciseVideoCard } from './ExerciseVideoCard'
import { TargetEditor } from './TargetEditor'

/** "3 series de 8-10, RIR 2" */
function summaryOf({ workSets }: RoutineExercise): string {
  const series = `${workSets.length} ${workSets.length === 1 ? 'serie' : 'series'}`
  if (!sameTarget(workSets)) return `${series}, cada una con su meta`
  return `${series} de ${formatRepRange(workSets[0].repsMin, workSets[0].repsMax)}, RIR ${workSets[0].rir}`
}

function Thumb({ name }: { name: string }) {
  const art = exerciseArt(name)
  return art ? (
    <ExerciseArt art={art} pose={0} lazy className="size-16 shrink-0" />
  ) : (
    <span className="grid size-16 shrink-0 place-items-center rounded-control bg-surface text-muted">
      <Dumbbell size={22} strokeWidth={1.6} />
    </span>
  )
}

/** Armar una rutina: sus ejercicios con dibujo, y cada uno se ajusta en su propia ventana. */
export function RoutineEditor() {
  const { routineId = '' } = useParams()
  const navigate = useNavigate()
  const { state, settings, save, saveMany, remove } = useData()
  const { showToast } = useToast()
  const toneOf = useRoutineTones()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [adding, setAdding] = useState(false)
  const [ordering, setOrdering] = useState(false)
  /** Lo agregado desde que se abrio la lista: tocarlo otra vez lo quita. */
  const [justAdded, setJustAdded] = useState<ReadonlySet<string>>(new Set())

  const routine = state.routines[routineId]
  const links = useMemo(() => listRoutineExercises(state, routineId), [state, routineId])
  const selectedIds = useMemo(() => new Set(links.map((link) => link.exerciseId)), [links])

  useEffect(() => {
    if (routine && !routine.deleted) setName(routine.name)
  }, [routine])

  if (!routine || routine.deleted) {
    return (
      <Screen title="Rutina">
        <EmptyState
          icon={Dumbbell}
          title="Esta rutina ya no existe"
          action={<Button onClick={() => navigate('/rutinas')}>Volver a Rutinas</Button>}
        />
      </Screen>
    )
  }

  const commitName = () => {
    const clean = name.trim()
    if (!clean || clean === routine.name) {
      setName(routine.name)
      return
    }
    save('routines', { ...routine, name: clean })
  }

  const toggleExercise = (exerciseId: string, pickedName: string) => {
    const existing = links.find((link) => link.exerciseId === exerciseId)
    if (existing) {
      if (!justAdded.has(exerciseId)) {
        showToast(`${pickedName} ya está en la rutina`)
        return
      }
      remove('routineExercises', existing)
      setJustAdded((current) => new Set([...current].filter((id) => id !== exerciseId)))
      return
    }
    save('routineExercises', {
      id: newId(),
      routineId,
      exerciseId,
      order: nextOrder(links),
      workSets: Array.from({ length: DEFAULT_TARGET_SETS }, defaultPlannedSet),
      warmupSets: settings.defaultWarmupSets,
      restSeconds: DEFAULT_REST_SECONDS,
      warmupRestSeconds: DEFAULT_WARMUP_REST_SECONDS,
    })
    setJustAdded((current) => new Set(current).add(exerciseId))
  }

  const move = (link: RoutineExercise, direction: -1 | 1) => {
    const changes = buildReorder(links, link.id, direction)
    if (changes.length === 0) return
    saveMany(changes.map((doc) => ({ collection: 'routineExercises' as const, doc })))
  }

  const removeLink = (link: RoutineExercise) => {
    setEditingId(null)
    remove('routineExercises', link)
    showToast('Ejercicio quitado', 'info', {
      label: 'Deshacer',
      onAction: () => save('routineExercises', { ...link, deleted: false }),
    })
  }

  const editing = links.find((link) => link.id === editingId)
  const editingName = editing ? exerciseName(state, editing.exerciseId) : ''
  const editingArt = exerciseArt(editingName)
  const tone = toneOf(routineId)

  return (
    <Screen
      title={routine.name}
      actions={
        <Button variant="ghost" onClick={() => navigate('/rutinas')}>
          <ArrowLeft size={18} />
          Rutinas
        </Button>
      }
    >
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
        <Input
          value={name}
          aria-label="Nombre de la rutina"
          onChange={(event) => setName(event.target.value)}
          onFocus={(event) => {
            if (routine.name === NEW_ROUTINE_NAME) event.currentTarget.select()
          }}
          onBlur={commitName}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur()
          }}
          placeholder="Empuje, Pierna, Espalda..."
          className="font-display text-xl font-bold"
        />

        <div className="-mx-1.5 -mt-1 flex" role="radiogroup" aria-label="Color de la rutina">
          {ROUTINE_TONES.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={tone === option}
              aria-label={TONE_LABELS[option]}
              title={TONE_LABELS[option]}
              data-tone={option}
              onClick={() => save('routines', { ...routine, tone: option })}
              className="grid size-11 place-items-center rounded-full transition-transform duration-150 active:scale-90"
            >
              <span
                className={cn(
                  'grid size-7 place-items-center rounded-full bg-tone text-ink',
                  tone === option && 'ring-2 ring-tone ring-offset-2 ring-offset-canvas',
                )}
              >
                {tone === option && <Check size={15} strokeWidth={3} />}
              </span>
            </button>
          ))}
        </div>

        {links.length === 0 ? (
          <EmptyState icon={Dumbbell} title="Sin ejercicios todavía" description="Elígelos por su dibujo, sin escribir nada." />
        ) : (
          <div>
            <div className="flex min-h-11 items-center justify-between">
              <h2 className="text-sm text-muted">
                {links.length} {links.length === 1 ? 'ejercicio' : 'ejercicios'}
              </h2>
              {links.length > 1 && (
                <Button variant="ghost" size="sm" className="-mr-3" aria-pressed={ordering} onClick={() => setOrdering(!ordering)}>
                  {ordering ? <Check size={16} /> : <ArrowUpDown size={16} />}
                  {ordering ? 'Listo' : 'Ordenar'}
                </Button>
              )}
            </div>
            <ul className="flex flex-col divide-y divide-line/50">
              {links.map((link, index) => {
                const label = exerciseName(state, link.exerciseId)
                return (
                  <li key={link.id} className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={ordering}
                      onClick={() => setEditingId(link.id)}
                      className="flex min-w-0 flex-1 items-center gap-3 py-2 text-left active:opacity-70"
                    >
                      <Thumb name={label} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-body font-semibold leading-snug break-words">{label}</span>
                        <span className="block text-sm text-muted tabular-nums">{summaryOf(link)}</span>
                      </span>
                      {!ordering && <ChevronRight size={18} className="shrink-0 text-muted" />}
                    </button>
                    {ordering && (
                      <>
                        <IconButton icon={ArrowUp} label={`Subir ${label}`} disabled={index === 0} onClick={() => move(link, -1)} />
                        <IconButton
                          icon={ArrowDown}
                          label={`Bajar ${label}`}
                          disabled={index === links.length - 1}
                          onClick={() => move(link, 1)}
                        />
                      </>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        <Button
          variant="solid"
          size="lg"
          block
          onClick={() => {
            setJustAdded(new Set())
            setAdding(true)
          }}
        >
          <Plus size={20} />
          Agregar ejercicios
        </Button>
        <p className="note-text text-center">Todo se guarda solo.</p>
      </div>

      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title="Agregar ejercicios"
        className="h-[calc(92dvh/var(--page-zoom,1))] max-h-none! md:max-w-xl"
      >
        <ExercisePicker onPick={toggleExercise} selectedIds={selectedIds} />
        <div className="sticky -bottom-[max(1.5rem,env(safe-area-inset-bottom))] -mb-[max(1.5rem,env(safe-area-inset-bottom))] mt-auto bg-sheet pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2">
          <Button variant="solid" size="lg" block onClick={() => setAdding(false)}>
            {justAdded.size === 0 ? 'Listo' : `Listo, ${justAdded.size} ${justAdded.size === 1 ? 'agregado' : 'agregados'}`}
          </Button>
        </div>
      </Modal>

      <Modal open={editing !== undefined} onClose={() => setEditingId(null)} title={editingName}>
        {editing && (
          <>
            {editingArt && <ExerciseArt art={editingArt} label={`Dibujo de cómo se hace ${editingName}`} className="mx-auto w-44" />}
            <TargetEditor key={editing.id} link={editing} onChange={(next) => save('routineExercises', next)} />
            <Button variant="solid" size="lg" onClick={() => setEditingId(null)}>
              Listo
            </Button>
            <div className="border-t border-line pt-4">
              <ExerciseVideoCard exerciseId={editing.exerciseId} exerciseName={editingName} />
            </div>
            <Button variant="ghost" onClick={() => removeLink(editing)}>
              <Trash size={17} />
              Quitar de la rutina
            </Button>
          </>
        )}
      </Modal>
    </Screen>
  )
}
