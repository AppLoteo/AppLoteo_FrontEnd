import { useEffect, useRef } from "react";

let dialogsAbiertos = 0;

export function useDialogBehavior(onClose: () => void) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const manejarTecla = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onCloseRef.current();
      }
    };

    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogsAbiertos += 1;
    window.addEventListener("keydown", manejarTecla);

    return () => {
      window.removeEventListener("keydown", manejarTecla);
      dialogsAbiertos = Math.max(0, dialogsAbiertos - 1);
      if (dialogsAbiertos === 0) document.body.style.overflow = overflowAnterior;
    };
  }, []);
}
