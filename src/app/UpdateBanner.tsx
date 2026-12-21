import { Sparkles } from 'lucide-react'
import { applyUpdate, useUpdateReady } from '@/core/appUpdate'
import { Button } from '@/core/ui/Button'

/** Aparece solo si la version nueva llego mientras entrenabas o escribias. */
export function UpdateBanner() {
  if (!useUpdateReady()) return null
  return (
    <div data-tone="violeta" className="surface-tint mx-4 mt-4 flex items-center gap-3 rounded-card p-3 pl-4">
      <Sparkles size={19} className="shrink-0 text-tone-hi" />
      <p className="min-w-0 flex-1 text-sm">Hay una versión nueva lista</p>
      <Button size="sm" variant="primary" onClick={applyUpdate}>
        Actualizar
      </Button>
    </div>
  )
}
