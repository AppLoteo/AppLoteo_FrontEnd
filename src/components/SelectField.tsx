// @ts-nocheck

import { forwardRef } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "../lib/utils.ts";

import "./SelectField.css";

const SelectField = forwardRef(function SelectField(
  {
    label,
    options = [],
    value,
    defaultValue,
    onChange,
    onBlur,
    name,
    id,
    error,
    placeholder,
    disabled = false,
    className,
    ...props
  },
  ref,
) {
  return (
    <label className="select-field-label">
      <span>{label}</span>

      <span className="select-field-wrapper">
        <select
          ref={ref}
          id={id || name}
          name={name}
          value={value}
          defaultValue={defaultValue}
          onChange={onChange}
          onBlur={onBlur}
          disabled={disabled}
          className={cn(
            "select-field-input",
            error && "select-field-input-error",
            className,
          )}
          {...props}
        >
          {placeholder && <option value="">{placeholder}</option>}

          {options.map((option, index) => {
            // -----------------------------------------
            // OPCIÓN SIMPLE
            // Ej:
            // "Disponible"
            // "Reservado"
            // -----------------------------------------

            if (typeof option !== "object" || option === null) {
              return (
                <option
                  key={`${String(option)}-${index}`}
                  value={String(option)}
                >
                  {String(option)}
                </option>
              );
            }

            // -----------------------------------------
            // OPCIÓN COMO OBJETO
            //
            // {
            //   value: "B-14",
            //   label: "B-14 (Reservado)",
            //   disabled: true
            // }
            // -----------------------------------------

            const optionValue = option.value ?? "";

            const optionLabel = option.label ?? optionValue;

            const optionDisabled = Boolean(option.disabled);

            return (
              <option
                key={`${String(optionValue)}-${index}`}
                value={String(optionValue)}
                disabled={optionDisabled}
                className={optionDisabled ? "select-field-option-disabled" : ""}
              >
                {String(optionLabel)}
              </option>
            );
          })}
        </select>

        <ChevronDown className="select-field-icon" />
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

SelectField.displayName = "SelectField";

export default SelectField;
