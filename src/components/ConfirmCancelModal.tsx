import Button from "./Button.tsx";
import Modal from "./Modal.tsx";

interface ConfirmCancelModalProps {
  clienteNombre: string;
  loteNombre: string;
  onConfirm: () => void;
  onClose: () => void;
}

function ConfirmCancelModal({
  clienteNombre,
  loteNombre,
  onConfirm,
  onClose,
}: ConfirmCancelModalProps) {
  return (
    <Modal title="Cancelar reserva" onClose={onClose}>
      <div className="confirm-cancel-modal">
        <p>
          ¿Cancelar la reserva de <strong>{clienteNombre}</strong> para el lote{" "}
          <strong>{loteNombre}</strong>?
        </p>
        <div className="confirm-cancel-modal-actions">
          <Button type="button" variant="outline" onClick={onClose}>
            Volver
          </Button>
          <Button type="button" variant="danger" onClick={onConfirm}>
            Cancelar reserva
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default ConfirmCancelModal;
