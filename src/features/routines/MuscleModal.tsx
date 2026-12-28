import { useState } from 'react'
import { Button } from '@/core/ui/Button'
import { Modal } from '@/core/ui/Modal'
import { cn } from '@/core/ui/cn'
import { displayName } from '@/core/logic/exerciseArt'
import { MUSCLES, MUSCLE_LABELS, musclesOf, type Muscle, type MuscleMap } from '@/core/logic/muscles'
import type { Exercise } from '@/core/model/types'

function Choices({ label, chosen, onToggle }: { label: string; chosen: Muscle[]; onToggle: (muscle: Muscle) => void }) {
  return (
    <div className="flex flex-col gap-2" role="group" aria-label={label}>
      <p className="text-body font-semibold">{label}</p>
      <div className="flex flex-wrap gap-2">
        {MUSCLES.map((muscle) => (
          <button
            key={muscle}
            type="button"
            aria-pressed={chosen.includes(muscle)}
            onClick={() => onToggle(muscle)}
            className={cn('h-11 rounded-control px-3.5 text-sm', chosen.includes(muscle) ? 'bg-accent text-ink font-semibold' : 'surface-key')}
          >
            {MUSCLE_LABELS[muscle]}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Elegir que musculos trabaja un ejercicio. Montarla con `key` para que arranque con lo suyo. */
export function MuscleModal({
  exercise,
  onClose,
  onSave,
}: {
  exercise: Exercise
  onClose: () => void
  onSave: (muscles: MuscleMap) => void
}) {
  const [map, setMap] = useState<MuscleMap>(() => musclesOf(exercise) ?? { main: [], also: [] })

  /** Un musculo es principal o ayuda, nunca las dos: contaria doble. */
  const toggle = (into: 'main' | 'also', muscle: Muscle) =>
    setMap((current) => {
      const other = into === 'main' ? 'also' : 'main'
      const next = current[into].includes(muscle)
        ? current[into].filter((item) => item !== muscle)
        : [...current[into], muscle]
      return { ...current, [into]: next, [other]: current[other].filter((item) => item !== muscle) }
    })

  return (
    <Modal
      open
      onClose={onClose}
      title="Músculos que trabaja"
      description={displayName(exercise)}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={map.main.length === 0} onClick={() => onSave(map)}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <Choices label="¿Cuál trabaja más?" chosen={map.main} onToggle={(muscle) => toggle('main', muscle)} />
        <Choices label="¿Cuáles ayudan? (opcional)" chosen={map.also} onToggle={(muscle) => toggle('also', muscle)} />
      </div>
    </Modal>
  )
}
