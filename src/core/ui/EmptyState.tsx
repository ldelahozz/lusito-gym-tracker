import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { IconTile } from './IconTile'

type Props = {
  icon?: LucideIcon
  title: string
  description?: string
  action?: ReactNode
}

export function EmptyState({ icon: Icon, title, description, action }: Props) {
  return (
    <div className="flex flex-col items-center justify-center text-center gap-3 py-16 px-6">
      {Icon && (
        <IconTile icon={Icon} size="lg" />
      )}
      <h2 className="text-xl font-bold tracking-tight text-text">{title}</h2>
      {description && <p className="note-text max-w-xs">{description}</p>}
      {action && <div className="pt-2">{action}</div>}
    </div>
  )
}
