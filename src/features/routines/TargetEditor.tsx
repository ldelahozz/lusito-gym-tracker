import { useState, type ReactNode } from 'react'
import { ChevronDown, Trash } from 'lucide-react'
import { DurationWheel } from '@/core/ui/DurationWheel'
import { IconButton } from '@/core/ui/IconButton'
import { InfoTip } from '@/core/ui/InfoTip'
import { NumberField } from '@/core/ui/NumberField'
import { cn } from '@/core/ui/cn'
import type { HelpKey } from '@/core/help'
import { formatMinutesSeconds } from '@/core/logic/format'
import { changeTarget, resizeSets, sameTarget } from '@/core/logic/plannedSets'
import { defaultPlannedSet, type PlannedSet, type RoutineExercise } from '@/core/model/types'

const FIELD = 'w-36 shrink-0'
const LINK = 'h-11 self-start text-sm text-soft underline underline-offset-4 decoration-line'

/** Un ajuste por renglon: a la izquierda que es, a la derecha su valor. */
function Setting({ label, help, children }: { label: string; help?: HelpKey; children: ReactNode }) {
  return (
    <div className="flex min-h-13 items-center justify-between gap-3">
      <span className="flex min-w-0 items-center gap-2 text-body">
        {label}
        {help && <InfoTip topic={help} />}
      </span>
      {children}
    </div>
  )
}

function Reps({ set, name, onChange }: { set: PlannedSet; name: string; onChange: (next: PlannedSet) => void }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
      <NumberField
        value={set.repsMin}
        onChange={(repsMin) => onChange(changeTarget(set, { repsMin }))}
        min={1}
        max={100}
        ariaLabel={`Repeticiones mínimas, ${name}`}
      />
      <span className="text-sm text-muted">a</span>
      <NumberField
        value={set.repsMax}
        onChange={(repsMax) => onChange(changeTarget(set, { repsMax }))}
        min={1}
        max={100}
        ariaLabel={`Repeticiones máximas, ${name}`}
      />
    </div>
  )
}

function Rir({ set, name, onChange }: { set: PlannedSet; name: string; onChange: (next: PlannedSet) => void }) {
  return (
    <NumberField
      className={FIELD}
      value={set.rir}
      onChange={(rir) => onChange(changeTarget(set, { rir }))}
      min={0}
      max={5}
      ariaLabel={`RIR objetivo, ${name}`}
    />
  )
}

/** El descanso se ve como un renglon; la rueda aparece solo al tocarlo. */
function Rest({ label, help, value, onChange }: { label: string; help?: HelpKey; value: number; onChange: (seconds: number) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex flex-col gap-2">
      <Setting label={label} help={help}>
        <button
          type="button"
          aria-expanded={open}
          aria-label={`${label}: ${formatMinutesSeconds(value)}. Cambiar`}
          onClick={() => setOpen(!open)}
          className={cn(FIELD, 'surface-well flex h-14 items-center justify-center gap-2 rounded-control text-lg font-semibold tabular-nums')}
        >
          {formatMinutesSeconds(value)}
          <ChevronDown size={16} className={cn('text-muted transition-transform duration-200', open && 'rotate-180')} />
        </button>
      </Setting>
      {open && <DurationWheel value={value} onChange={onChange} ariaLabel={label} />}
    </div>
  )
}

/**
 * Lo que se planea para un ejercicio. Una sola meta para todas las series; quien quiera
 * una distinta en cada una la abre aparte. Cada cambio se guarda al momento.
 */
export function TargetEditor({ link, onChange }: { link: RoutineExercise; onChange: (next: RoutineExercise) => void }) {
  const sets = link.workSets
  const same = sameTarget(sets)
  const [separate, setSeparate] = useState(false)
  const each = separate || !same
  const first = sets[0]
  const setAll = (target: PlannedSet) => onChange({ ...link, workSets: sets.map(() => ({ ...target })) })

  return (
    <div className="flex flex-col gap-2.5">
      <Setting label="Series">
        <NumberField
          className={FIELD}
          value={sets.length}
          onChange={(count) => onChange({ ...link, workSets: resizeSets(sets, count, defaultPlannedSet()) })}
          min={1}
          max={20}
          ariaLabel="Series de trabajo"
        />
      </Setting>

      {each ? (
        <>
          {sets.map((set, index) => {
            const name = `serie ${index + 1}`
            const update = (next: PlannedSet) =>
              onChange({ ...link, workSets: sets.map((item, position) => (position === index ? next : item)) })
            return (
              <div key={index} className="flex flex-col gap-2 border-t border-line pt-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-body font-semibold">Serie {index + 1}</span>
                  <IconButton
                    icon={Trash}
                    label={`Quitar serie ${index + 1}`}
                    size={17}
                    className="-mr-2"
                    disabled={sets.length === 1}
                    onClick={() => onChange({ ...link, workSets: sets.filter((_, position) => position !== index) })}
                  />
                </div>
                <Reps set={set} name={name} onChange={update} />
                <Setting label="RIR" help="rir">
                  <Rir set={set} name={name} onChange={update} />
                </Setting>
              </div>
            )
          })}
          <button
            type="button"
            className={LINK}
            onClick={() => {
              setSeparate(false)
              setAll(first)
            }}
          >
            Usar la meta de la serie 1 en todas
          </button>
        </>
      ) : (
        <>
          <div className="flex flex-col gap-1.5">
            <span className="flex items-center gap-2 text-body">
              Repeticiones
              <InfoTip topic="repRange" />
            </span>
            <Reps set={first} name="todas las series" onChange={setAll} />
          </div>
          <Setting label="RIR" help="rir">
            <Rir set={first} name="todas las series" onChange={setAll} />
          </Setting>
          {sets.length > 1 && (
            <button type="button" className={LINK} onClick={() => setSeparate(true)}>
              Poner una meta distinta en cada serie
            </button>
          )}
        </>
      )}

      <div className="flex flex-col gap-2.5 border-t border-line pt-2.5">
        <Rest
          label="Descanso"
          help="rest"
          value={link.restSeconds}
          onChange={(restSeconds) => onChange({ ...link, restSeconds })}
        />
        <Setting label="Calentamiento" help="warmup">
          <NumberField
            className={FIELD}
            value={link.warmupSets}
            onChange={(warmupSets) => onChange({ ...link, warmupSets })}
            min={0}
            max={10}
            ariaLabel="Series de calentamiento"
          />
        </Setting>
        {link.warmupSets > 0 && (
          <Rest
            label="Descanso al calentar"
            value={link.warmupRestSeconds}
            onChange={(warmupRestSeconds) => onChange({ ...link, warmupRestSeconds })}
          />
        )}
      </div>
    </div>
  )
}
