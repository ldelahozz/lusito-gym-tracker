import { useMemo, useState } from 'react'
import { Check, Dumbbell, Plus, Search } from 'lucide-react'
import { ExerciseArt } from '@/core/ui/ExerciseArt'
import { Input } from '@/core/ui/Input'
import { cn } from '@/core/ui/cn'
import { newId } from '@/core/model/ids'
import type { Exercise } from '@/core/model/types'
import {
  MUSCLE_GROUPS,
  filterLibrary,
  findByAnyName,
  libraryItems,
  mainGroupOf,
  type LibraryItem,
  type MuscleGroupId,
} from '@/core/logic/exerciseLibrary'
import { displayName } from '@/core/logic/exerciseArt'
import { cleanExerciseName, normalizeExerciseName } from '@/core/logic/names'
import { useData } from '@/core/sync/data-context'
import { listExercises } from '@/core/sync/selectors'

type Props = {
  /** Recibe tambien el nombre: un ejercicio recien creado aun no aparece en los datos. */
  onPick: (exerciseId: string, name: string) => void
  /** Los que ya estan elegidos: se ven con palomita. */
  selectedIds?: ReadonlySet<string>
  /** Abre la lista en los que trabajan lo mismo que este ejercicio. */
  similarTo?: string
}

/**
 * Elegir un ejercicio por su dibujo, sin escribir. Primero los tuyos y luego los demas
 * que la app conoce. Si buscas uno que no existe, se crea con ese nombre.
 */
export function ExercisePicker({ onPick, selectedIds, similarTo }: Props) {
  const { state, save } = useData()
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<MuscleGroupId | null>(() =>
    mainGroupOf(similarTo ? state.exercises[similarTo] : undefined),
  )

  const all = useMemo(() => listExercises(state, true), [state])
  // El orden se fija al abrir: si lo elegido cambiara de lugar, todo se moveria bajo el dedo.
  const [atOpen] = useState(all)
  /** Los conocidos que se crearon aqui, por la clave de su dibujo. */
  const [created, setCreated] = useState<Record<string, string>>({})
  const { mine, more } = useMemo(() => {
    const fixed = libraryItems(atOpen)
    const seen = new Set([...atOpen.map((exercise) => exercise.id), ...Object.values(created)])
    const typedHere = libraryItems(all.filter((exercise) => !seen.has(exercise.id))).mine
    return { mine: [...typedHere, ...fixed.mine], more: fixed.more }
  }, [all, atOpen, created])
  const idOf = (item: LibraryItem<Exercise>) => item.exercise?.id ?? created[item.key]
  const typed = cleanExerciseName(query)
  const sections = [
    { title: 'Los tuyos', items: filterLibrary(mine, query, group) },
    { title: 'Más ejercicios', items: filterLibrary(more, query, group) },
  ].filter((section) => section.items.length > 0)

  const create = (name: string) => {
    const id = newId()
    save('exercises', { id, name, normalizedName: normalizeExerciseName(name), archived: false })
    onPick(id, name)
    return id
  }

  const pick = (item: LibraryItem<Exercise>) => {
    const id = idOf(item)
    if (!id) {
      const newOne = create(item.name)
      setCreated((current) => ({ ...current, [item.key]: newOne }))
      return
    }
    // Si estaba archivado, se recupera en lugar de crear un duplicado.
    const exercise = state.exercises[id]
    if (exercise?.archived) save('exercises', { ...exercise, archived: false })
    onPick(id, item.name)
  }

  const existing = findByAnyName(all, typed)
  const known = more.some((item) => normalizeExerciseName(item.name) === normalizeExerciseName(typed))
  const canCreate = typed !== '' && !known && (!existing || existing.archived)

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar o escribir uno nuevo"
          aria-label="Buscar un ejercicio"
          className="pl-10"
          autoComplete="off"
        />
      </div>

      {!typed && (
        <div role="radiogroup" aria-label="Músculo" className="-mx-5 flex gap-2 overflow-x-auto px-5 no-scrollbar md:flex-wrap">
          {[{ id: null, label: 'Todos' }, ...MUSCLE_GROUPS].map((option) => (
            <button
              key={option.label}
              type="button"
              role="radio"
              aria-checked={group === option.id}
              onClick={() => setGroup(option.id)}
              className={cn(
                'h-11 shrink-0 rounded-full px-4 text-sm',
                group === option.id ? 'bg-accent font-semibold text-ink' : 'surface-key text-soft',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}

      {canCreate && (
        <button
          type="button"
          onClick={() => {
            if (existing) {
              save('exercises', { ...existing, archived: false })
              onPick(existing.id, displayName(existing))
            } else create(typed)
            setQuery('')
          }}
          className="flex min-h-12 items-center gap-2 rounded-control bg-accent-soft px-3 py-2 text-left text-body text-accent-hi"
        >
          <Plus size={18} className="shrink-0" />
          <span className="min-w-0 break-words">
            {existing ? 'Recuperar' : 'Crear'} &laquo;{typed}&raquo;
          </span>
        </button>
      )}

      {sections.map((section) => (
        <section key={section.title} className="flex flex-col gap-2">
          <h3 className="text-sm text-muted">{section.title}</h3>
          <div className="grid grid-cols-2 gap-x-3 gap-y-4 min-[480px]:grid-cols-3">
            {section.items.map((item) => {
              const selected = selectedIds?.has(idOf(item) ?? '') ?? false
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={selectedIds ? selected : undefined}
                  onClick={() => pick(item)}
                  className="flex flex-col gap-1.5 text-left transition-transform duration-100 active:scale-[0.97]"
                >
                  <span
                    className={cn(
                      'relative block w-full overflow-hidden rounded-control',
                      selected && 'ring-2 ring-accent',
                    )}
                  >
                    {item.art ? (
                      <ExerciseArt art={item.art} pose={0} lazy className="w-full" />
                    ) : (
                      <span className="grid aspect-square w-full place-items-center bg-canvas text-muted">
                        <Dumbbell size={34} strokeWidth={1.5} />
                      </span>
                    )}
                    {selected && (
                      <span className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-accent text-ink">
                        <Check size={17} strokeWidth={3} />
                      </span>
                    )}
                  </span>
                  <span className="text-sm font-medium leading-snug break-words">
                    {item.name}
                    {item.original && <span className="block text-xs font-normal text-muted">{item.original}</span>}
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      ))}
      {sections.length === 0 && !canCreate && (
        <p className="py-6 text-center text-sm text-muted">No hay ejercicios aquí. Escribe el nombre para crearlo.</p>
      )}
    </div>
  )
}
