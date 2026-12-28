import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { notifyRestFinished, restFinishedFeedback } from '@/core/feedback'
import { closeFloating, isFloating, openFloating } from '@/core/floatingTimer'
import { isFinished, remainingMs, type RestTimer } from '@/core/logic/restTimer'
import { useData } from '@/core/sync/data-context'
import { exerciseName } from '@/core/sync/selectors'
import { useToast } from '@/core/ui/toast-context'
import { loadRestTimer, saveRestTimer } from './session-storage'

/** Cuanto se queda el aviso "¡A la siguiente!" al terminar el descanso. */
const REST_DONE_LINGER_MS = 4000

/** El descanso en curso: se recuerda al cerrar la app, avisa al terminar y se puede ver flotando. */
export function useRestTimer(now: number, nextUp: RefObject<string>) {
  const { state, settings } = useData()
  const { showToast } = useToast()
  const [restTimer, setRestTimer] = useState<RestTimer | null>(() => loadRestTimer())
  const alertedFor = useRef<number | null>(null)
  const resting = restTimer !== null && !isFinished(restTimer, now)

  useEffect(() => saveRestTimer(restTimer), [restTimer])

  /**
   * Al terminar, la cabecera dice "¡A la siguiente!" unos segundos y se quita sola.
   * Si volviste a la app mucho despues, ya no aparece.
   */
  useEffect(() => {
    if (!restTimer) return
    const endAt = restTimer.endAt
    const wait = Math.max(0, endAt + REST_DONE_LINGER_MS - Date.now())
    const timer = window.setTimeout(() => {
      setRestTimer((current) => (current && current.endAt === endAt ? null : current))
    }, wait)
    return () => window.clearTimeout(timer)
  }, [restTimer])

  /** Avisos al terminar: vibracion, pitido y notificacion. */
  useEffect(() => {
    if (!restTimer || !isFinished(restTimer, now)) return
    if (alertedFor.current === restTimer.endAt) return
    alertedFor.current = restTimer.endAt
    restFinishedFeedback(settings.sound, settings.vibration)
    void notifyRestFinished(exerciseName(state, restTimer.exerciseId))
  }, [restTimer, now, settings.sound, settings.vibration, state])

  /** El flotante lee siempre lo mas reciente: sigue dibujando aunque estes en otra app. */
  const latest = useRef(restTimer)
  useEffect(() => {
    latest.current = restTimer
    // Sin descanso (terminado o saltado), la ventanita se cierra.
    if (!restTimer) closeFloating()
  }, [restTimer])
  useEffect(() => () => closeFloating(), [])

  const readFloating = useCallback(() => {
    const timer = latest.current
    if (!timer) return null
    return {
      remainingMs: remainingMs(timer, Date.now()),
      totalMs: timer.totalSeconds * 1000,
      nextUp: nextUp.current,
    }
  }, [nextUp])
  const openFloat = () => {
    void openFloating(readFloating).then((opened) => {
      if (!opened) showToast('Tu celular no permitió abrir el temporizador flotante')
    })
  }

  // Al volver a la app ya ves el descanso: la ventanita sobra.
  useEffect(() => {
    let wasHidden = false
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') wasHidden = true
      else if (wasHidden && isFloating()) closeFloating()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  return { restTimer, setRestTimer, resting, openFloat }
}
