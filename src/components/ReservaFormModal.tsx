import { useEffect, useMemo, useRef, useState } from "react";

import * as api from "../lib/api.ts";
import {
  calcularPlan,
  money,
  moneyAdaptive,
  moneyPrecise,
  normalizeText,
  toNumber,
  todayISO,
} from "../lib/reservas.ts";
import type {
  ClienteItem,
  LoteItem,
  PlanPagoItem,
  ReservaItem,
} from "../lib/reservas.ts";
import { scrollToFirstError } from "../lib/formErrors.ts";
import Button from "./Button.tsx";
import Field from "./Field.tsx";
import Modal from "./Modal.tsx";
import PaginatedPicker from "./PaginatedPicker.tsx";
import SelectField from "./SelectField.tsx";
import "./ReservaFormModal.css";

const getBlockName = (value: unknown): string =>
  String(value ?? "")
    .trim()
    .replace(/^manzana\s+/i, "")
    .trim();

interface ReservaFormModalProps {
  clientes: ClienteItem[];
  lotes: LoteItem[];
  planes: PlanPagoItem[];
  reserva?: ReservaItem | null;
  onClose: () => void;
  onSaved: () => void;
  onReloadLots?: () => void;
}

function ReservaFormModal({
  clientes,
  lotes,
  planes,
  reserva,
  onClose,
  onSaved,
  onReloadLots,
}: ReservaFormModalProps) {
  const esEdicion = Boolean(reserva);
  const loteInicial = lotes.find((l) => l._id === reserva?.loteId) ?? null;
  const [clienteId, setClienteId] = useState<number | null>(
    reserva?.clienteId ?? null,
  );
  const [loteId, setLoteId] = useState<number | null>(reserva?.loteId ?? null);
  const [nombreCliente, setNombreCliente] = useState("");
  const [dniCliente, setDniCliente] = useState("");
  const [filtroLoteo, setFiltroLoteo] = useState(loteInicial?.loteo ?? "");
  const [filtroManzana, setFiltroManzana] = useState(
    loteInicial ? getBlockName(loteInicial.block) : "",
  );
  const [filtroLote, setFiltroLote] = useState(
    loteInicial ? String(loteInicial.id) : "",
  );
  const [monto, setMonto] = useState(
    reserva ? String(reserva.monto) : "",
  );
  const [fechaReserva, setFechaReserva] = useState(
    reserva?.fechaReserva ?? todayISO(),
  );
  const [vencimiento, setVencimiento] = useState(reserva?.vencimiento ?? "");
  const [observaciones, setObservaciones] = useState(
    reserva?.observaciones ?? "",
  );
  const [planesPagoId, setPlanesPagoId] = useState<number | null>(
    reserva?.planesPagoId ?? null,
  );
  const [planDetalle, setPlanDetalle] = useState<PlanPagoItem | null>(
    reserva?.planesPago ?? null,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const errorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (error) {
      errorRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [error]);

  const clearFieldError = (key: string) =>
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });

  useEffect(() => {
    let cancelled = false;
    if (!planesPagoId) {
      setPlanDetalle(null);
      return;
    }
    api
      .getPlan(planesPagoId)
      .then((raw: any) => {
        if (!cancelled) setPlanDetalle(api.mapPlan(raw));
      })
      .catch(() => {
        if (!cancelled)
          setPlanDetalle(planes.find((p) => p.id === planesPagoId) ?? null);
      });
    return () => {
      cancelled = true;
    };
  }, [planesPagoId, planes]);

  const selectedCliente = useMemo(
    () => clientes.find((c) => c.id === clienteId) ?? null,
    [clientes, clienteId],
  );
  const selectedLote = useMemo(
    () => lotes.find((l) => l._id === loteId) ?? null,
    [lotes, loteId],
  );

  const clientesFiltrados = useMemo(() => {
    const nombre = normalizeText(nombreCliente);
    const dni = normalizeText(dniCliente);
    const list = clientes.filter((c) => {
      if (nombre && !normalizeText(`${c.nombre} ${c.apellido}`).includes(nombre))
        return false;
      if (dni && !normalizeText(c.dni).includes(dni)) return false;
      return true;
    });
    if (selectedCliente && !list.some((c) => c.id === selectedCliente.id))
      return [selectedCliente, ...list];
    return list;
  }, [clientes, nombreCliente, dniCliente, selectedCliente]);

  const lotesDisponibles = useMemo(
    () =>
      lotes.filter(
        (l) => normalizeText(l.estado) === "disponible" || l._id === loteId,
      ),
    [lotes, loteId],
  );

  const lotesFiltrados = useMemo(() => {
    const loteo = normalizeText(filtroLoteo);
    const manzana = normalizeText(filtroManzana);
    const numero = normalizeText(filtroLote);
    const list = lotesDisponibles.filter((l) => {
      if (loteo && !normalizeText(l.loteo).includes(loteo)) return false;
      if (manzana && !normalizeText(getBlockName(l.block)).includes(manzana))
        return false;
      if (numero && !normalizeText(String(l.id)).includes(numero)) return false;
      return true;
    });
    if (selectedLote && !list.some((l) => l._id === selectedLote._id))
      return [selectedLote, ...list];
    return list;
  }, [
    lotesDisponibles,
    filtroLoteo,
    filtroManzana,
    filtroLote,
    selectedLote,
  ]);

  const pickerLotes = useMemo(
    () =>
      lotesFiltrados.map((l) => ({
        id: l._id,
        title: `Lote ${l.id}`,
        subtitle: `Mz ${getBlockName(l.block)} · ${l.loteo}`,
        meta: `Precio ${money(
          l.precioListaNumber ?? l.precioNumber ?? 0,
        )}`,
      })),
    [lotesFiltrados],
  );

  const montoNum = toNumber(monto);
  const precioLote = selectedLote
    ? Number(selectedLote.precioListaNumber ?? selectedLote.precioNumber ?? 0)
    : 0;
  const valorRestante = Math.max(0, precioLote - montoNum);
  const planHabilitado = montoNum > 0 && !!fechaReserva && !!vencimiento;
  const calculo = calcularPlan(precioLote, 0, planDetalle);
  const opcionesPlanes = planes.map((p) => ({
    value: String(p.id),
    label: p.nombre,
  }));

  const guardar = async () => {
    setError("");
    const nextErrors: Record<string, string> = {};
    const montoRaw = String(monto).trim();
    if (!clienteId)
      nextErrors.cliente = "Seleccioná un cliente para la reserva.";
    if (!loteId) nextErrors.lote = "Seleccioná un lote para la reserva.";
    if (montoRaw.startsWith("-") || montoNum <= 0) {
      nextErrors.monto = "Ingresá un importe mayor a cero (no se permiten valores negativos).";
    } else if (precioLote > 0 && montoNum > precioLote) {
      nextErrors.monto =
        "El importe de la reserva no puede superar el precio del lote.";
    }
    if (!fechaReserva)
      nextErrors.fechaReserva = "La fecha de la reserva es obligatoria.";
    if (!vencimiento) {
      nextErrors.vencimiento = "La fecha de vencimiento es obligatoria.";
    } else if (fechaReserva && vencimiento < fechaReserva) {
      nextErrors.vencimiento = "El vencimiento no puede ser anterior a la fecha de reserva.";
    } else if (!esEdicion && vencimiento < todayISO()) {
      nextErrors.vencimiento = "El vencimiento no puede estar en el pasado.";
    }
    if (!planesPagoId)
      nextErrors.plan = "Seleccioná un tipo de plan de pago.";

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setTimeout(() => scrollToFirstError(".reserva-form"), 0);
      return;
    }

    const payload = {
      loteId,
      clienteId,
      planesPagoId,
      monto: montoNum,
      fechaReserva,
      vencimiento,
      observaciones: observaciones || null,
    };

    setSaving(true);
    try {
      if (esEdicion && reserva) await api.updateReserva(reserva.id, payload);
      else await api.createReserva(payload);
      if (typeof onReloadLots === "function") onReloadLots();
      onSaved();
    } catch (e: any) {
      setError(e?.message || "No se pudo guardar la reserva.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={esEdicion ? "Modificar reserva" : "Crear reserva"}
      onClose={onClose}
    >
      <div className="reserva-form">
        {error ? (
          <div className="reserva-form-error" role="alert" ref={errorRef}>
            {error}
          </div>
        ) : null}

        <section className="reserva-form-section">
          <h3>1. Cliente</h3>
          <PaginatedPicker
            title="Seleccionar cliente"
            items={clientesFiltrados.map((c) => ({
              id: c.id,
              title: `${c.nombre} ${c.apellido}`.trim(),
              subtitle: `DNI ${c.dni}`,
              meta: c.email || c.telefono || "",
            }))}
            selectedId={clienteId}
            onSelect={(id) => {
              setClienteId(id === null ? null : Number(id));
              clearFieldError("cliente");
            }}
            error={errors.cliente}
            searchInputs={[
              {
                value: nombreCliente,
                onChange: setNombreCliente,
                placeholder: "Buscar por nombre y apellido",
              },
              {
                value: dniCliente,
                onChange: (value) => setDniCliente(value.replace(/\D/g, "")),
                placeholder: "Buscar por DNI",
                inputMode: "numeric",
                maxLength: 8,
              },
            ]}
            emptyLabel="No se encontraron clientes con esos filtros."
          />
        </section>

        <section className="reserva-form-section">
          <h3>2. Lote</h3>
          <PaginatedPicker
            title="Lotes disponibles"
            items={pickerLotes}
            selectedId={loteId}
            onSelect={(id) => {
              setLoteId(id != null ? Number(id) : null);
              clearFieldError("lote");
            }}
            pageSize={5}
            error={errors.lote}
            searchInputs={[
              {
                value: filtroLoteo,
                onChange: setFiltroLoteo,
                placeholder: "Buscar por loteo",
              },
              {
                value: filtroManzana,
                onChange: setFiltroManzana,
                placeholder: "Buscar por manzana",
              },
              {
                value: filtroLote,
                onChange: (value) => setFiltroLote(value.replace(/\D/g, "")),
                placeholder: "Buscar por lote",
                inputMode: "numeric",
              },
            ]}
            emptyLabel="No hay lotes disponibles con esos filtros."
          />
          {selectedLote ? (
            <div className="reserva-lote-seleccionado">
              <strong>Lote {selectedLote.id}</strong>
              <span>
                Mz {getBlockName(selectedLote.block)} · {selectedLote.loteo}
              </span>
              <span>
                Precio{" "}
                {money(selectedLote.precioListaNumber ?? selectedLote.precioNumber)}
              </span>
            </div>
          ) : (
            <p className="reserva-lote-vacio">
              Elegí loteo, manzana y lote para continuar.
            </p>
          )}
        </section>

        <section className="reserva-form-section">
          <h3>3. Datos de la reserva y plan de pago</h3>
          <div className="reserva-form-grid">
            <Field
              label="Importe de reserva ($)"
              placeholder="Ej: 2000"
              inputMode="numeric"
              value={monto}
              onChange={(event) => {
                setMonto(event.target.value);
                clearFieldError("monto");
              }}
              error={errors.monto}
            />
            <Field
              label="Fecha de la reserva"
              type="date"
              value={fechaReserva}
              onChange={(event) => {
                setFechaReserva(event.target.value);
                clearFieldError("fechaReserva");
              }}
              error={errors.fechaReserva}
            />
            <Field
              label="Vencimiento de reserva"
              type="date"
              value={vencimiento}
              onChange={(event) => {
                setVencimiento(event.target.value);
                clearFieldError("vencimiento");
              }}
              error={errors.vencimiento}
            />
            <Field
              label="Observaciones"
              placeholder="Notas de la reserva (opcional)"
              value={observaciones}
              onChange={(event) => setObservaciones(event.target.value)}
            />
            <SelectField
              label="Tipo de plan"
              placeholder="Elegí plan de pago"
              options={opcionesPlanes}
              value={planesPagoId ? String(planesPagoId) : ""}
              disabled={!planHabilitado}
              error={errors.plan}
              onChange={(event) => {
                setPlanesPagoId(
                  event.target.value ? Number(event.target.value) : null,
                );
                clearFieldError("plan");
              }}
            />
          </div>

          {planDetalle ? (
            <div className="reserva-plan-datos">
              <div>
                <span>Cantidad de cuotas</span>
                <strong>{calculo.cantidadCuotas}</strong>
              </div>
              <div>
                <span>Intereses aplicables</span>
                <strong>{calculo.interes}%</strong>
              </div>
              <div>
                <span>Importe de intereses</span>
                <strong>{moneyAdaptive(calculo.importeInteres)}</strong>
              </div>
              <div>
                <span>Bonificación</span>
                <strong>
                  {money(calculo.bonificacionImporte)} (
                  {calculo.bonificacionPorcentaje}%)
                </strong>
              </div>
              <div>
                <span>Anticipo</span>
                <strong>{money(calculo.anticipo)}</strong>
              </div>
              <div>
                <span>Importe financiado</span>
                <strong>{money(calculo.importeFinanciado)}</strong>
              </div>
              <div>
                <span>Valor de cuota</span>
                <strong className="reserva-plan-destacado">
                  {moneyPrecise(calculo.valorCuota)}
                </strong>
              </div>
            </div>
          ) : null}

          <p className="reserva-nota">
            Nota: El importe de la reserva será considerado al realizar la venta.
          </p>
        </section>

        <div className="reserva-form-actions">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={guardar}
            disabled={saving || String(monto).trim().startsWith("-") || toNumber(monto) <= 0 || (!!vencimiento && !!fechaReserva && vencimiento < fechaReserva) || (!esEdicion && !!vencimiento && vencimiento < todayISO())}
          >
            {saving
              ? "Guardando..."
              : esEdicion
                ? "Guardar cambios"
                : "Generar reserva"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default ReservaFormModal;
