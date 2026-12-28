import { Check, NotebookPen, Trophy, type LucideIcon } from 'lucide-react'
import type { RoutineTone } from '@/core/logic/tones'
import { Card } from '@/core/ui/Card'

const COLORS: Array<{ tone: RoutineTone; icon?: LucideIcon; title: string; text: string }> = [
  { tone: 'cielo', title: 'Cielo', text: 'Calentamiento y series fáciles (RIR alto).' },
  { tone: 'azul', icon: Check, title: 'Azul', text: 'Series de trabajo, botones y lo que subió.' },
  { tone: 'violeta', icon: Trophy, title: 'Violeta', text: 'Récords.' },
  { tone: 'orquidea', icon: NotebookPen, title: 'Orquídea', text: 'Tus notas y series al límite (RIR 0).' },
]

/** Que quiere decir cada color durante el entrenamiento. */
export function ColorGuideCard() {
  return (
    <Card className="p-4 flex flex-col gap-3.5">
      <p className="text-body font-semibold">Qué significa cada color</p>
      {COLORS.map(({ tone, icon: Icon, title, text }) => (
        <div key={tone} data-tone={tone} className="flex items-center gap-3">
          <span className="bg-tone text-ink grid size-9 shrink-0 place-items-center rounded-[12px]">
            {Icon && <Icon size={17} strokeWidth={2.4} />}
          </span>
          <p className="note-text">
            <span className="font-semibold text-tone-hi">{title}.</span> {text}
          </p>
        </div>
      ))}
      <p className="note-text">
        Además, cada rutina tiene su propio color para reconocerla rápido. Lo cambias al editarla.
      </p>
    </Card>
  )
}
