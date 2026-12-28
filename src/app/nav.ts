import { Dumbbell, ListChecks, Settings, TrendingUp, type LucideIcon } from 'lucide-react'

export type NavItem = {
  to: string
  label: string
  icon: LucideIcon
}

/** Las tres secciones de la barra. */
export const NAV_ITEMS: NavItem[] = [
  { to: '/entrenar', label: 'Hoy', icon: Dumbbell },
  { to: '/rutinas', label: 'Rutinas', icon: ListChecks },
  { to: '/progreso', label: 'Progreso', icon: TrendingUp },
]

/** Ajustes se usa poco: va arriba (y abajo a la izquierda en la PC), fuera de la barra. */
export const SETTINGS_ITEM: NavItem = { to: '/ajustes', label: 'Ajustes', icon: Settings }
