import { Button } from './Button'
import { Modal } from './Modal'

type Props = {
  open: boolean
  title: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  onConfirm: () => void
  onCancel: () => void
  /** Cerrar sin elegir (X, Atras o tocar fuera). Si falta, es lo mismo que cancelar. */
  onDismiss?: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  onConfirm,
  onCancel,
  onDismiss,
}: Props) {
  return (
    <Modal
      open={open}
      onClose={onDismiss ?? onCancel}
      title={title}
      description={description}
      footer={
        <>
          <Button className="flex-1" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button variant="primary" className="flex-1" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    />
  )
}
