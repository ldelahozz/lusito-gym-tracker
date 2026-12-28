import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, type LucideIcon } from 'lucide-react'
import { cn } from '@/core/ui/cn'

type Props = {
  icon: LucideIcon
  title: string
  hint: string
  /** Se abre y se muestra sola cuando otra pantalla manda directo aqui. */
  startOpen?: boolean
  children: ReactNode
}

/** Un tema de Ajustes: cerrado es un renglon; al tocarlo muestra lo suyo. */
export function SettingsGroup({ icon: Icon, title, hint, startOpen = false, children }: Props) {
  const [open, setOpen] = useState(startOpen)
  const ref = useRef<HTMLElement>(null)

  useEffect(() => {
    if (startOpen) ref.current?.scrollIntoView({ block: 'start' })
  }, [startOpen])

  return (
    <section ref={ref} className="scroll-mt-20 flex flex-col">
      <h2 className="font-sans">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex w-full items-center gap-3 py-3 text-left active:opacity-70"
        >
          <Icon size={21} strokeWidth={1.75} className="mx-2.5 shrink-0 text-soft" />
          <span className="min-w-0 flex-1">
            <span className="block text-body font-semibold">{title}</span>
            <span className="block text-sm font-normal text-muted">{hint}</span>
          </span>
          <ChevronDown
            size={19}
            className={cn('shrink-0 text-muted transition-transform duration-200', open && 'rotate-180')}
          />
        </button>
      </h2>
      {open && <div className="flex flex-col gap-3 pb-3">{children}</div>}
    </section>
  )
}
