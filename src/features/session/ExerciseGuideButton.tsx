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
          className="shrink-0 size-20 rounded-control overflow-hidden border border-line active:scale-95 transition-transform"
        >
          <ExerciseArt art={art} className="rounded-none" />
        </button>
      ) : (
        <IconButton icon={Video} label={`Ver video de ${exerciseName}`} onClick={() => setOpen(true)} />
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
