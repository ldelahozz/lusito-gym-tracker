import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, type LucideIcon } from 'lucide-react'
import type { RoutineTone } from '@/core/logic/tones'
import { IconTile } from '@/core/ui/IconTile'
import { cn } from '@/core/ui/cn'

type Props = {
  icon: LucideIcon
  tone: RoutineTone
  title: string
  hint: string
  /** Se abre y se muestra sola cuando otra pantalla manda directo aqui. */
  startOpen?: boolean
  children: ReactNode
}

/** Un tema de Ajustes: cerrado es un renglon; al tocarlo muestra lo suyo. */
export function SettingsGroup({ icon, tone, title, hint, startOpen = false, children }: Props) {
  const [open, setOpen] = useState(startOpen)
  const ref = useRef<HTMLElement>(null)

  useEffect(() => {
    if (startOpen) ref.current?.scrollIntoView({ block: 'start' })
  }, [startOpen])

  return (
    <section ref={ref} className="scroll-mt-20 flex flex-col gap-3">
      <h2 className="font-sans">
        <button
          type="button"
          data-tone={tone}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex w-full items-center gap-3.5 rounded-card px-2 py-2.5 text-left transition-colors duration-150 hover:bg-accent/8 active:bg-accent/8"
        >
          <IconTile icon={icon} />
          <span className="min-w-0 flex-1">
            <span className="block font-display text-body font-bold">{title}</span>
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
