import { CloudAlert } from 'lucide-react'
import { Button } from '@/core/ui/Button'
import { useData } from '@/core/sync/data-context'

/** La nube rechazo algo: se dice, en lugar de aparentar que todo quedo guardado. */
export function SyncProblemBanner() {
  const { status, retrySync } = useData()
  if (status !== 'problem') return null
  return (
    <div role="alert" data-tone="orquidea" className="surface-tint mx-4 mt-4 flex items-center gap-3 rounded-card p-3 pl-4">
      <CloudAlert size={19} className="shrink-0 text-tone-hi" />
      <p className="min-w-0 flex-1 text-sm">Hay datos que no se pudieron guardar en la nube. No cierres la app.</p>
      <Button size="sm" variant="primary" onClick={retrySync}>
        Reintentar
      </Button>
    </div>
  )
}
