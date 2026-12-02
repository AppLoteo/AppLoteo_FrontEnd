// @ts-nocheck
import React from "react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Search } from "lucide-react";
import { cn } from "../lib/utils.ts";
import { clients } from "../data/data.ts";
import Button from "../components/Button.tsx";
import Status from "../components/Status.tsx";
import "./ClientSearch.css";

function ClientSearch() {
  const [mode, setMode] = useState<"DNI" | "LOTE">("DNI");

  const [selected, setSelected] = useState<(typeof clients)[number] | null>(
    null,
  );

  const { register, handleSubmit, watch, setValue, reset, formState } = useForm({
    defaultValues: {
      query: "",
    },
    mode: "onChange",
  });

  const query = watch("query") || "";
  const formValido = query.trim().length > 0 && formState.isValid;

  const matches = clients.filter((client) =>
    (mode === "DNI" ? client.dni : client.lot)
      .toLowerCase()
      .includes(query.toLowerCase()),
  );

  const handleModeChange = (newMode: "DNI" | "LOTE") => {
    setMode(newMode);
    reset({ query: "" });
    setSelected(null);
  };

  const onSubmit = (data) => {
    const searchValue = String(data.query || "").trim();

    if (!searchValue) {
      setSelected(null);
      return;
    }

    const resultados = clients.filter((client) =>
      (mode === "DNI" ? client.dni : client.lot)
        .toLowerCase()
        .includes(searchValue.toLowerCase()),
    );

    setSelected(resultados.length === 1 ? resultados[0] : null);
  };

  return (
    <section className="clientsearch-element-0">
      {/* ENCABEZADO */}
      <div className="clientsearch-element-1">
        <div>
          <p className="clientsearch-element-2">Buscar cliente</p>

          <h2 className="clientsearch-element-3">Seleccioná a quién cobrar</h2>

          <p className="clientsearch-element-4">
            Buscá por DNI o por lote para cargar la cuota correcta.
          </p>
        </div>

        {/* SELECTOR DNI / LOTE */}
        <div className="clientsearch-element-5">
          <button
            type="button"
            onClick={() => handleModeChange("DNI")}
            className={cn(
              "search-mode-button",
              mode === "DNI" ? "search-mode-active" : "search-mode-inactive",
            )}
          >
            Por DNI
          </button>

          <button
            type="button"
            onClick={() => handleModeChange("LOTE")}
            className={cn(
              "search-mode-button",
              mode === "LOTE" ? "search-mode-active" : "search-mode-inactive",
            )}
          >
            Por lote
          </button>
        </div>
      </div>

      {/* BUSCADOR */}
      <form
        className="clientsearch-element-6"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
      >
        <div className="clientsearch-element-7">
          <Search className="clientsearch-element-8" />

          <input
            {...register("query", {
              onChange: (event) => {
                if (mode !== "DNI") {
                  setSelected(null);
                  return;
                }

                const value = String(event.target.value || "")
                  .replace(/\D/g, "")
                  .slice(0, 8);

                event.target.value = value;

                setValue("query", value, {
                  shouldDirty: true,
                  shouldValidate: true,
                });

                setSelected(null);
              },

              validate: (value) => {
                if (mode !== "DNI") {
                  return true;
                }

                const dni = String(value || "");

                if (!dni) {
                  return true;
                }

                if (!/^\d+$/.test(dni)) {
                  return "El DNI debe contener solamente números.";
                }

                if (dni.length > 8) {
                  return "El DNI no puede superar los 8 números.";
                }

                return true;
              },
            })}
            inputMode={mode === "DNI" ? "numeric" : "text"}
            maxLength={mode === "DNI" ? 8 : undefined}
            placeholder={
              mode === "DNI"
                ? "Ingresá el DNI del cliente (sin puntos)"
                : "Ingresá el lote, por ejemplo A-02"
            }
            className="clientsearch-element-9"
            autoComplete="off"
          />
        </div>

        <Button type="submit" disabled={!formValido}>
          <Search className="clientsearch-element-10" />
          Buscar cliente
        </Button>
      </form>

      {/* RESULTADOS */}
      {query && !selected && (
        <div className="clientsearch-element-11">
          {matches.length ? (
            matches.map((client) => (
              <button
                key={client.dni}
                type="button"
                onClick={() => setSelected(client)}
                className="clientsearch-element-12"
              >
                <span className="clientsearch-result-info">
                  <strong className="clientsearch-element-13">
                    {client.name}
                  </strong>

                  <span className="clientsearch-element-14">
                    DNI {client.dni} · Lote {client.lot}
                  </span>
                </span>

                <span className="clientsearch-element-15">Seleccionar →</span>
              </button>
            ))
          ) : (
            <p className="clientsearch-element-16">
              No encontramos un cliente con ese dato.
            </p>
          )}
        </div>
      )}

      {/* CLIENTE SELECCIONADO */}
      {selected && (
        <div className="clientsearch-element-17">
          <div>
            <p className="clientsearch-element-18">Cliente seleccionado</p>

            <strong className="clientsearch-element-19">{selected.name}</strong>

            <span className="clientsearch-element-20">
              DNI {selected.dni} · Lote {selected.lot}
            </span>
          </div>

          <Status value={selected.status} />
        </div>
      )}
    </section>
  );
}

export default ClientSearch;
