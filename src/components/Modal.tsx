// @ts-nocheck

import { useId } from "react";
import { X } from "lucide-react";
import { useDialogBehavior } from "../lib/useDialogBehavior.ts";
import Button from "../components/Button.tsx";
import "./Modal.css";

function Modal({ title, children, onClose }) {
  const titleId = useId();
  useDialogBehavior(onClose);

  return (
    <div className="modal-backdrop">
      <div
        className="modal-container"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="modal-element-2">
          <h2 id={titleId} className="modal-element-3">
            {title}
          </h2>

          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            className="modal-element-4"
            aria-label="Cerrar"
          >
            <X className="modal-element-5" />
          </Button>
        </div>

        <div className="modal-element-6">{children}</div>
      </div>
    </div>
  );
}

export default Modal;
