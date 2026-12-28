import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  ALargeSmall,
  BookOpen,
  Dumbbell,
  HardDriveDownload,
  LogOut,
  Smartphone,
  Trash,
  UserRound,
  Users,
} from 'lucide-react'
import { Button } from '@/core/ui/Button'
import { ConfirmDialog } from '@/core/ui/ConfirmDialog'
import { Screen } from '@/core/ui/Screen'
import { useData } from '@/core/sync/data-context'
import { useAccess } from '@/features/access/access-context'
import { GuestsCard } from '@/features/access/GuestsCard'
import { ProfileCard } from '@/features/body/ProfileCard'
import { useAuth } from '@/features/auth/auth-context'
import { BackupCard } from './BackupCard'
import { ColorGuideCard } from './ColorGuideCard'
import { DangerZone } from './DangerZone'
import { HelpGuideCard } from './HelpGuideCard'
import { InstallCard } from './InstallCard'
import { PreferencesCard } from './PreferencesCard'
import { SettingsGroup } from './SettingsGroup'
import { SyncCard } from './SyncCard'
import { TextSizeCard } from './TextSizeCard'
import { VersionCard } from './VersionCard'

export function SettingsScreen() {
  const { user, signOut } = useAuth()
  const { isAdmin } = useAccess()
  const target = useSearchParams()[0].get('ver')
  const [confirmingSignOut, setConfirmingSignOut] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  /** Quedan datos que solo estan en este dispositivo: cerrar los perderia. */
  const [unsaved, setUnsaved] = useState(false)
  const { status } = useData()

  const leave = async () => {
    setConfirmingSignOut(false)
    if (status === 'problem') {
      setUnsaved(true)
      return
    }
    setSigningOut(true)
    const done = await signOut()
    setSigningOut(false)
    if (!done) setUnsaved(true)
  }

  return (
    <Screen title="Ajustes" description="Tu cuenta, tus preferencias y tus respaldos.">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        <section>
          <p className="font-display text-xl font-bold break-words">{user?.displayName ?? 'Tu cuenta'}</p>
          <p className="text-sm text-muted break-words">{user?.email ?? ''}</p>
          <p className="note-text mt-2">Lo que registras se guarda solo en tu cuenta. Nadie más puede verlo.</p>
        </section>

        <div className="flex flex-col divide-y divide-line/50">
        <SettingsGroup icon={Dumbbell} title="Entrenamiento" hint="Peso, sugerencias, sonido y avisos">
          <PreferencesCard />
        </SettingsGroup>
        <SettingsGroup icon={ALargeSmall} title="Tamaño del texto" hint="Letra más grande en este dispositivo">
          <TextSizeCard />
        </SettingsGroup>
        <SettingsGroup icon={UserRound} title="Tus datos" hint="Para estimar calorías" startOpen={target === 'datos'}>
          <ProfileCard />
        </SettingsGroup>
        <SettingsGroup icon={BookOpen} title="Guía rápida" hint="Colores, RIR, descansos y más">
          <ColorGuideCard />
          <HelpGuideCard />
        </SettingsGroup>
        <SettingsGroup icon={HardDriveDownload} title="Respaldo" hint="Guarda o recupera tus datos" startOpen={target === 'respaldo'}>
          <BackupCard />
        </SettingsGroup>
        {isAdmin && (
        <SettingsGroup icon={Users} title="Invitados" hint="Quién puede entrar a la app">
          <GuestsCard />
        </SettingsGroup>
        )}
        <SettingsGroup icon={Smartphone} title="Aplicación" hint="Versión, instalar y sincronizar">
          <VersionCard />
          <InstallCard />
          <SyncCard />
        </SettingsGroup>
        <SettingsGroup icon={Trash} title="Borrado definitivo" hint="Entrenamientos y archivados">
          <DangerZone />
        </SettingsGroup>
        </div>

        <Button block disabled={signingOut} onClick={() => setConfirmingSignOut(true)}>
          <LogOut size={18} />
          {signingOut ? 'Subiendo tus datos...' : 'Cerrar sesión'}
        </Button>
      </div>

      <ConfirmDialog
        open={confirmingSignOut}
        title="Cerrar sesión"
        description="Se borrará la copia de tus datos guardada en este dispositivo. Todo sigue a salvo en la nube y vuelve al entrar de nuevo. Necesitarás internet para volver a entrar."
        confirmLabel="Cerrar sesión"
        onCancel={() => setConfirmingSignOut(false)}
        onConfirm={() => void leave()}
      />

      <ConfirmDialog
        open={unsaved}
        title="Hay datos sin subir"
        description="Lo último que registraste todavía no llega a la nube. Si cierras sesión ahora, se pierde. Conéctate a internet y vuelve a intentarlo."
        cancelLabel="Cerrar y perderlos"
        confirmLabel="Esperar"
        onDismiss={() => setUnsaved(false)}
        onCancel={() => void signOut(true)}
        onConfirm={() => setUnsaved(false)}
      />
    </Screen>
  )
}
