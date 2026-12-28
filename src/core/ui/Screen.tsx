import type { ReactNode } from 'react'
import { cn } from './cn'

type Props = {
  title: string
  description?: string
  actions?: ReactNode
  /** En PC ocupa mas ancho: para cuadriculas. */
  wide?: boolean
  children: ReactNode
}

/** Contenedor de cada seccion: ancho comodo en PC, margenes justos en celular. */
export function Screen({ title, description, actions, wide, children }: Props) {
  return (
    <div className={cn('mx-auto w-full px-4 py-5 md:px-8 md:py-8', wide ? 'max-w-5xl' : 'max-w-[46rem]')}>
      <div className={cn('flex items-start justify-between gap-4 md:mb-7', Boolean(actions) && 'mb-2')}>
        <div className="hidden md:block min-w-0">
          <h1 className="text-title font-bold tracking-tight truncate">{title}</h1>
          {description && <p className="text-sm text-muted mt-1">{description}</p>}
        </div>
        {actions && <div className="flex items-center gap-2 -ml-4 -mt-2 md:mt-0 md:ml-auto">{actions}</div>}
      </div>
      {children}
    </div>
  )
}
