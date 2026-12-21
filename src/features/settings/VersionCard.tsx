import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { checkForUpdate, type CheckResult } from '@/core/appUpdate'
import { formatDateTime } from '@/core/logic/format'
import { Button } from '@/core/ui/Button'
import { Card } from '@/core/ui/Card'
import { useToast } from '@/core/ui/toast-context'

const MESSAGES: Record<CheckResult, string> = {
  latest: 'Ya tienes la versión más nueva',
  updating: 'Bajando la versión nueva: la app se reinicia sola',
  offline: 'Sin conexión: inténtalo cuando tengas internet',
  unsupported: 'Cierra y vuelve a abrir la app para actualizarla',
}

export function VersionCard() {
  const { showToast } = useToast()
  const [checking, setChecking] = useState(false)
  const builtAt = Date.parse(__APP_VERSION__)

  const check = async () => {
    setChecking(true)
    const result = await checkForUpdate()
    setChecking(false)
    showToast(MESSAGES[result])
  }

  return (
    <Card className="p-4 flex flex-col gap-3">
      <div>
        <p className="text-body font-semibold">Versión de la app</p>
        {Number.isFinite(builtAt) && <p className="mt-0.5 text-sm text-muted">Del {formatDateTime(builtAt)}</p>}
        <p className="note-text mt-2">
          Se actualiza sola al abrirla con internet. No hay que reinstalar nada y tus datos no cambian.
        </p>
      </div>
      <Button className="self-start" onClick={() => void check()} disabled={checking}>
        <RefreshCw size={17} className={checking ? 'animate-spin' : undefined} />
        Buscar actualización
      </Button>
    </Card>
  )
}
