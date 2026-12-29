// @ts-nocheck
import { cn } from "../lib/utils.ts";
import "./Status.css";

function Status({ value }) {
  return (
    <span
      className={cn(
        "status-badge",
        value === "Disponible" || value === "Al día"
          ? "status-element-1"
          : value === "Vendido" || value === "Moroso"
            ? "status-element-2"
            : "status-element-3",
      )}
    >
      {value}
    </span>
  );
}

export default Status;
