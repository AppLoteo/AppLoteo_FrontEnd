// @ts-nocheck
import { cn } from "../lib/utils.ts";
import "./Button.css";

function Button({
  children,
  variant = "primary",
  onClick,
  className = "",
  type = "button",
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      className={cn(
        "button-base",
        variant === "primary" && "button-element-1",
        variant === "outline" && "button-element-2",
        variant === "ghost" && "button-element-3",
        variant === "danger" && "button-element-4",
        className,
      )}
    >
      {children}
    </button>
  );
}

export default Button;
