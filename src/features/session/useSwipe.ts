import { useRef } from 'react'

/** Distancia minima para que cuente como deslizar. */
const MIN_PX = 70

/**
 * Deslizar entre ejercicios: el contenido sigue al dedo y, si lo sueltas lejos,
 * pasa al siguiente. Se mueve directo en la pantalla, sin recalcular todo.
 */
export function useSwipe(index: number, count: number, onGo: (index: number) => void) {
  const ref = useRef<HTMLDivElement>(null)
  const start = useRef<{ x: number; y: number; axis: 'x' | 'y' | null } | null>(null)

  const move = (offset: number, animate: boolean) => {
    const element = ref.current
    if (!element) return
    element.style.transition = animate ? 'transform 220ms cubic-bezier(0.22, 0.61, 0.36, 1)' : 'none'
    element.style.transform = offset === 0 ? '' : `translate3d(${offset}px, 0, 0)`
  }
  const onTouchStart = (event: React.TouchEvent) => {
    const touch = event.touches[0]
    start.current = { x: touch.clientX, y: touch.clientY, axis: null }
  }
  const onTouchMove = (event: React.TouchEvent) => {
    const from = start.current
    if (!from) return
    const dx = event.touches[0].clientX - from.x
    const dy = event.touches[0].clientY - from.y
    if (from.axis === null && Math.max(Math.abs(dx), Math.abs(dy)) > 10) {
      from.axis = Math.abs(dx) > Math.abs(dy) * 1.5 ? 'x' : 'y'
    }
    if (from.axis !== 'x') return
    // En el primer o ultimo ejercicio se resiste: no hay a donde ir.
    const blocked = (dx > 0 && index === 0) || (dx < 0 && index === count - 1)
    move(dx * (blocked ? 0.15 : 0.45), false)
  }
  const onTouchEnd = (event: React.TouchEvent) => {
    const from = start.current
    start.current = null
    move(0, true)
    if (!from || from.axis !== 'x') return
    const dx = event.changedTouches[0].clientX - from.x
    if (Math.abs(dx) < MIN_PX) return
    move(0, false)
    onGo(index + (dx < 0 ? 1 : -1))
  }
  return { ref, handlers: { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel: onTouchEnd } }
}
