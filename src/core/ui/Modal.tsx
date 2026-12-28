import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { closeWithBack } from '@/core/backStack'
import { cn } from './cn'

type Props = {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children?: ReactNode
  footer?: ReactNode
  className?: string
}

/** Ventana emergente sobre superficie elevada. Nunca usa dialogos nativos claros. */
export function Modal({ open, onClose, title, description, children, footer, className }: Props) {
  const latestClose = useRef(onClose)
  useEffect(() => {
    latestClose.current = onClose
  })

  // En el celular, Atras cierra la ventana en lugar de salir de la pantalla.
  useEffect(() => (open ? closeWithBack(() => latestClose.current()) : undefined), [open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') latestClose.current()
    }
    document.addEventListener('keydown', onKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [open])

  if (!open) return null

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-canvas/70 backdrop-blur-sm md:items-center md:p-6 animate-[fade-in_160ms_ease-out]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
        className={cn(
          'relative w-full max-h-[calc(88dvh/var(--page-zoom,1))] overflow-y-auto overscroll-contain md:max-w-md surface-sheet',
          'rounded-t-[26px] md:rounded-card',
          'p-5 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:pb-5 flex flex-col gap-4',
          // Si no cabe, se desplaza: nada se aplasta.
          '[&>*]:shrink-0',
          'animate-[modal-in_180ms_ease-out]',
          className,
        )}
      >
        {/* Asa de arrastre: en el celular se ve como hoja que sube desde abajo. */}
        <span aria-hidden="true" className="md:hidden absolute top-2 left-1/2 -translate-x-1/2 h-1 w-10 rounded-full bg-line" />
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-xl font-bold tracking-tight leading-tight">{title}</h2>
            {description && <p className="note-text mt-1">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="shrink-0 grid place-items-center size-11 -mr-2 -mt-2 rounded-full text-muted hover:text-text hover:bg-surface"
          >
            <X size={18} />
          </button>
        </div>

        {children}

        {footer && <div className="flex gap-3 justify-end pt-1">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}
