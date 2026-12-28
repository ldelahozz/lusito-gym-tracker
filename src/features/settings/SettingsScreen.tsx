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
import { Card } from '@/core/ui/Card'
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

function initialsOf(name: string | null, email: string | null): string {
  const source = name?.trim() || email?.trim() || '?'
  const parts = source.split(/[\s@._-]+/).filter(Boolean)
  return (parts[0]?.[0] ?? '?').concat(parts[1]?.[0] ?? '').toUpperCase()
}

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
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-2">
        <Card variant="hero" className="p-4 flex flex-col gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="grid place-items-center size-13 text-lg rounded-full surface-tone font-display font-bold shrink-0">
              {initialsOf(user?.displayName ?? null, user?.email ?? null)}
            </span>
            <div className="min-w-0">
              <p className="font-display text-lg font-bold truncate">{user?.displayName ?? 'Tu cuenta'}</p>
              <p className="text-sm text-muted truncate">{user?.email ?? ''}</p>
            </div>
          </div>
          <p className="note-text">
            Todo lo que registras queda guardado solo en tu cuenta. Nadie más puede verlo, ni siquiera
            quien use esta misma app con otra cuenta.
          </p>
          <Button disabled={signingOut} onClick={() => setConfirmingSignOut(true)}>
            <LogOut size={18} />
            {signingOut ? 'Subiendo tus datos...' : 'Cerrar sesión'}
          </Button>
        </Card>
        <SettingsGroup icon={Dumbbell} tone="azul" title="Entrenamiento" hint="Peso, sugerencias, sonido y avisos">
          <PreferencesCard />
        </SettingsGroup>
        <SettingsGroup icon={UserRound} tone="cielo" title="Tus datos" hint="Para estimar calorías" startOpen={target === 'datos'}>
          <ProfileCard />
        </SettingsGroup>
        <SettingsGroup icon={ALargeSmall} tone="violeta" title="Tamaño del texto" hint="Letra más grande en este dispositivo">
          <TextSizeCard />
        </SettingsGroup>
        <SettingsGroup icon={BookOpen} tone="orquidea" title="Guía rápida" hint="Colores, RIR, descansos y más">
          <ColorGuideCard />
          <HelpGuideCard />
        </SettingsGroup>
        <SettingsGroup icon={HardDriveDownload} tone="indigo" title="Respaldo" hint="Guarda o recupera tus datos" startOpen={target === 'respaldo'}>
          <BackupCard />
        </SettingsGroup>
        {isAdmin && (
        <SettingsGroup icon={Users} tone="violeta" title="Invitados" hint="Quién puede entrar a la app">
          <GuestsCard />
        </SettingsGroup>
        )}
        <SettingsGroup icon={Smartphone} tone="azul" title="Aplicación" hint="Versión, instalar y sincronizar">
          <VersionCard />
          <InstallCard />
          <SyncCard />
        </SettingsGroup>
        <SettingsGroup icon={Trash} tone="indigo" title="Borrado definitivo" hint="Entrenamientos y archivados">
          <DangerZone />
        </SettingsGroup>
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
