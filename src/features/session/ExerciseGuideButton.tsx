import { useState } from 'react'
import { Video } from 'lucide-react'
import { exerciseArt } from '@/core/logic/exerciseArt'
import { ExerciseArt, ExerciseArtLarge } from '@/core/ui/ExerciseArt'
import { IconButton } from '@/core/ui/IconButton'
import { Modal } from '@/core/ui/Modal'
import { useExerciseVideo } from '@/core/useExerciseVideo'

type Props = {
  exerciseId: string
  exerciseName: string
}

/**
 * "Como se hace" durante el entrenamiento: el dibujo del ejercicio y, si en ESTE
 * dispositivo se guardo un video, tambien el video. Sin ninguno de los dos no aparece.
 */
export function ExerciseGuideButton({ exerciseId, exerciseName }: Props) {
  const { video, url } = useExerciseVideo(exerciseId)
  const [open, setOpen] = useState(false)
  const art = exerciseArt(exerciseName)
  const hasVideo = Boolean(video && url)

  if (!art && !hasVideo) return null

  return (
    <>
      {art ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`Ver cómo se hace ${exerciseName}`}
          // Toma el espacio que sobre: grande si cabe, chico antes que obligar a desplazarse.
          className="relative w-full flex-1 min-h-20 max-h-60 [@media(max-height:720px)]:min-h-14 active:opacity-80 transition-opacity"
        >
          <ExerciseArt art={art} className="absolute! inset-y-0 left-1/2 h-full -translate-x-1/2 rounded-none" />
        </button>
      ) : (
        <IconButton icon={Video} label={`Ver video de ${exerciseName}`} className="self-end" onClick={() => setOpen(true)} />
      )}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={exerciseName}
        description={art ? 'En azul, los músculos que trabajan.' : undefined}
      >
        {art && <ExerciseArtLarge art={art} name={exerciseName} />}
        {hasVideo && url && (
          <div className="flex flex-col gap-2">
            {art && <span className="section-label">Tu video</span>}
            <video
              src={url}
              controls
              autoPlay={!art}
              loop
              playsInline
              className="w-full max-h-[60vh] rounded-control bg-canvas border border-line"
            />
          </div>
        )}
      </Modal>
    </>
  )
}
