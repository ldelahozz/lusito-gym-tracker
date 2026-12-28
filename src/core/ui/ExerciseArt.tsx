import { cn } from './cn'

type Pose = 0 | 1

type Props = {
  /** Clave que devuelve exerciseArt(). */
  art: string
  /** Texto para lectores de pantalla; sin el, el dibujo se trata como adorno. */
  label?: string
  /** 0 = inicio, 1 = final, 'loop' = se alternan solas. */
  pose?: Pose | 'loop'
  /** En listas largas: se baja hasta que esta por verse. */
  lazy?: boolean
  className?: string
}

const artUrl = (art: string, pose: Pose) =>
  `${import.meta.env.BASE_URL}ejercicios/${art}-${pose}.webp`

/**
 * Dibujo de un ejercicio: dos posturas (inicio y final) que se alternan.
 * La segunda va encima de la primera y aparece y desaparece.
 */
export function ExerciseArt({ art, label, pose = 'loop', lazy, className }: Props) {
  const image = 'absolute inset-0 size-full'
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn('relative block aspect-square overflow-hidden rounded-control bg-canvas', className)}
    >
      <img src={artUrl(art, pose === 1 ? 1 : 0)} alt="" loading={lazy ? 'lazy' : undefined} draggable={false} className={image} />
      {pose === 'loop' && (
        <img src={artUrl(art, 1)} alt="" draggable={false} className={cn(image, 'opacity-0 animate-pose')} />
      )}
    </span>
  )
}

/**
 * Version grande. Si el telefono pide menos movimiento (o ahorra bateria), en vez
 * de la animacion se ven las dos posturas juntas, para no perder informacion.
 */
export function ExerciseArtLarge({ art, name }: { art: string; name: string }) {
  return (
    <>
      <ExerciseArt
        art={art}
        label={`Dibujo de cómo se hace ${name}`}
        className="w-full max-w-sm mx-auto border border-line motion-reduce:hidden"
      />
      <div className="hidden motion-reduce:grid grid-cols-2 gap-2">
        <ExerciseArt art={art} pose={0} label={`${name}, postura inicial`} className="border border-line" />
        <ExerciseArt art={art} pose={1} label={`${name}, postura final`} className="border border-line" />
      </div>
    </>
  )
}
