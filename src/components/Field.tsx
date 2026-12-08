// @ts-nocheck
import { forwardRef } from "react";
import { cn } from "../lib/utils.ts";
import "./Field.css";

const Field = forwardRef(function Field(
  {
    label,
    placeholder,
    type = "text",
    value,
    onChange,
    onBlur,
    inputMode,
    pattern,
    name,
    id,
    error,
    disabled = false,
    readOnly = false,
    min,
    max,
    step,
    className,
    trailing,
    ...props
  },
  ref,
) {
  return (
    <label className="field-label">
      <span>{label}</span>

      <span className="field-input-wrap">
        <input
          ref={ref}
          id={id || name}
          name={name}
          type={type}
          placeholder={placeholder}
          className={cn(
            "field-input",
            trailing && "field-input-with-trailing",
            error && "field-input-error",
            className,
          )}
          inputMode={inputMode}
          pattern={pattern}
          disabled={disabled}
          readOnly={readOnly}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          {...props}
        />

        {trailing ? <span className="field-trailing">{trailing}</span> : null}
      </span>

      <span
        className="field-error"
        style={{ visibility: error ? "visible" : "hidden" }}
        aria-live="polite"
        aria-hidden={!error}
      >
        {error || " "}
      </span>
    </label>
  );
});

Field.displayName = "Field";

export default Field;
