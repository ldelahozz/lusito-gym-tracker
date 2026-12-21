/**
 * Actualizaciones de la app. Nadie tiene que reinstalar nada: la version nueva
 * se baja sola al abrir (o al volver a la app) y la pagina se recarga.
 *
 * La recarga espera si estas entrenando o escribiendo: se queda pendiente y se
 * aplica al cambiar de pantalla o al tocar "Actualizar".
 */
import { useSyncExternalStore } from 'react'
import { registerSW } from 'virtual:pwa-register'

const CHECK_EVERY_MS = 30 * 60_000

let registration: ServiceWorkerRegistration | undefined
let ready = false
let training = false
let lastCheck = Date.now()
const listeners = new Set<() => void>()

function isTyping(): boolean {
  const tag = document.activeElement?.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA'
}

/** Mientras entrenas, la app no se recarga sola. */
export function setTraining(value: boolean): void {
  training = value
}

export function applyUpdate(): void {
  window.location.reload()
}

/** Al cambiar de pantalla: buen momento para estrenar lo que estaba pendiente. */
export function applyPendingUpdate(): void {
  if (ready && !training) applyUpdate()
}

export function useUpdateReady(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => ready,
  )
}

export type CheckResult = 'latest' | 'updating' | 'offline' | 'unsupported'

/** Pregunta ahora mismo si hay version nueva. */
export async function checkForUpdate(): Promise<CheckResult> {
  if (ready) return 'updating'
  if (!registration) return 'unsupported'
  lastCheck = Date.now()
  try {
    await registration.update()
  } catch {
    return 'offline'
  }
  return registration.installing || registration.waiting ? 'updating' : 'latest'
}

export function startAppUpdates(): void {
  registerSW({
    immediate: true,
    onRegisteredSW: (_url, current) => {
      registration = current
    },
    onNeedReload: () => {
      if (!training && !isTyping()) {
        applyUpdate()
        return
      }
      ready = true
      listeners.forEach((listener) => listener())
    },
  })

  // Instalada en el celular, la app puede pasar dias abierta de fondo: al volver, pregunta.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || training) return
    if (Date.now() - lastCheck > CHECK_EVERY_MS) void checkForUpdate()
  })
}
