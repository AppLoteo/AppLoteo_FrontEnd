// @ts-nocheck

import { X } from "lucide-react";
import Button from "../components/Button.tsx";
import "./Modal.css";

function Modal({ title, children, onClose }) {
  return (
    <div className="modal-backdrop">
      <div
        className="modal-container"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <div className="modal-element-2">
          <h2 id="modal-title" className="modal-element-3">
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

        {children}
      </div>
    </div>
  );
}

export default Modal;
