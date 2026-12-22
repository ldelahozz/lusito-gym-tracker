import { Check, Undo2 } from 'lucide-react'
import { cn } from '@/core/ui/cn'

/**
 * Lo ultimo que anotaste, con su boton de deshacer. No se va solo: se queda
 * hasta que guardes la siguiente serie.
 */
export function UndoStrip({ text, onUndo, className }: { text: string; onUndo: () => void; className?: string }) {
  return (
    <div role="status" className={cn('flex items-center gap-2 rounded-control', className)}>
      <Check size={17} aria-hidden="true" className="shrink-0 text-accent-hi" />
      <span className="min-w-0 flex-1 text-sm text-soft tabular-nums">{text}</span>
      <button
        type="button"
        onClick={onUndo}
        className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-control px-3 text-sm font-semibold text-accent-hi transition-transform duration-100 active:scale-95"
      >
        <Undo2 size={16} aria-hidden="true" />
        Deshacer
      </button>
    </div>
  )
}
