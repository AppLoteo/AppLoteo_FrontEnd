import { useEffect, useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "../lib/utils.ts";
import "./PaginatedPicker.css";

export interface PickerSearchInput {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  inputMode?: "text" | "numeric";
  maxLength?: number;
}

export interface PickerItem {
  id: number | string;
  title: string;
  subtitle?: string;
  meta?: string;
}

interface PaginatedPickerProps {
  title: string;
  items: PickerItem[];
  selectedId: number | string | null;
  onSelect: (id: number | string | null) => void;
  searchInputs: PickerSearchInput[];
  emptyLabel: string;
  pageSize?: number;
  error?: string;
}

function PaginatedPicker({
  title,
  items,
  selectedId,
  onSelect,
  searchInputs,
  emptyLabel,
  pageSize = 5,
  error,
}: PaginatedPickerProps) {
  const [page, setPage] = useState(1);
  const searchKey = searchInputs.map((input) => input.value).join("|");

  useEffect(() => {
    setPage(1);
  }, [searchKey]);

  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visible = useMemo(
    () => items.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [items, currentPage, pageSize],
  );

  return (
    <div className="picker">
      <h4 className="picker-title">{title}</h4>

      <div className="picker-filters">
        {searchInputs.map((input) => (
          <input
            key={input.placeholder}
            className="picker-input"
            type="text"
            inputMode={input.inputMode ?? "text"}
            maxLength={input.maxLength}
            placeholder={input.placeholder}
            value={input.value}
            onChange={(event) => input.onChange(event.target.value)}
          />
        ))}
      </div>

      {error ? <p className="field-error picker-error">{error}</p> : null}

      {visible.length === 0 ? (
        <p className="picker-empty">{emptyLabel}</p>
      ) : (
        <div className="picker-list">
          {visible.map((item) => {
            const selected = String(item.id) === String(selectedId);
            return (
              <button
                key={item.id}
                type="button"
                className={cn("picker-item", selected && "picker-item-selected")}
                aria-pressed={selected}
                onClick={() => onSelect(selected ? null : item.id)}
              >
                <span className="picker-check" aria-hidden="true">
                  {selected ? <Check size={15} strokeWidth={3} /> : null}
                </span>
                <span className="picker-item-text">
                  <strong>{item.title}</strong>
                  {item.subtitle ? <small>{item.subtitle}</small> : null}
                  {item.meta ? <small>{item.meta}</small> : null}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {totalPages > 1 ? (
        <div className="picker-footer">
          <span>
            Página {currentPage} de {totalPages}
          </span>
          <div className="picker-pages">
            <button
              type="button"
              className="picker-page-button"
              disabled={currentPage <= 1}
              onClick={() => setPage(currentPage - 1)}
              aria-label="Anterior"
            >
              <ChevronLeft size={16} />
              <span>Anterior</span>
            </button>
            <button
              type="button"
              className="picker-page-button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage(currentPage + 1)}
              aria-label="Siguiente"
            >
              <span>Siguiente</span>
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default PaginatedPicker;
