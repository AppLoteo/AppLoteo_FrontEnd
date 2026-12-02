import { useEffect, useMemo, useState } from "react";

import * as api from "../lib/api.ts";
import {
  calcularPlan,
  money,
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

const uniqueSorted = (values: string[]): string[] =>
  [...new Set(values.filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "es", { numeric: true, sensitivity: "base" }),
  );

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
    loteInicial ? String(loteInicial._id) : "",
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
        (l) => normalizeText(l.estado) === "libre" || l._id === loteId,
      ),
    [lotes, loteId],
  );

  const opcionesLoteo = useMemo(
    () => uniqueSorted(lotesDisponibles.map((l) => l.loteo)),
    [lotesDisponibles],
  );

  const opcionesManzana = useMemo(() => {
    const loteo = normalizeText(filtroLoteo);
    return uniqueSorted(
      lotesDisponibles
        .filter((l) => !loteo || normalizeText(l.loteo) === loteo)
        .map((l) => getBlockName(l.block)),
    );
  }, [lotesDisponibles, filtroLoteo]);

  const lotesFiltrados = useMemo(() => {
    const loteo = normalizeText(filtroLoteo);
    const manzana = normalizeText(filtroManzana);
    return lotesDisponibles.filter((l) => {
      if (loteo && normalizeText(l.loteo) !== loteo) return false;
      if (manzana && normalizeText(getBlockName(l.block)) !== manzana)
        return false;
      if (filtroLote && String(l._id) !== String(filtroLote)) return false;
      return true;
    });
  }, [lotesDisponibles, filtroLoteo, filtroManzana, filtroLote]);

  const cambiarLoteo = (value: string) => {
    setFiltroLoteo(value);
    setFiltroManzana("");
    setFiltroLote("");
    setLoteId(null);
  };

  const cambiarManzana = (value: string) => {
    setFiltroManzana(value);
    setFiltroLote("");
    setLoteId(null);
  };

  const cambiarLote = (value: string) => {
    setFiltroLote(value);
    setLoteId(value ? Number(value) : null);
  };

  const montoNum = toNumber(monto);
  const precioLote = selectedLote
    ? Number(selectedLote.precioListaNumber ?? selectedLote.precioNumber ?? 0)
    : 0;
  const valorRestante = Math.max(0, precioLote - montoNum);
  const planHabilitado = montoNum > 0 && !!fechaReserva && !!vencimiento;
  const calculo = calcularPlan(precioLote, montoNum, planDetalle);
  const formValido =
    !saving &&
    !!clienteId &&
    !!loteId &&
    montoNum > 0 &&
    (precioLote <= 0 || montoNum <= precioLote) &&
    !!fechaReserva &&
    !!vencimiento &&
    !!planesPagoId;
  const opcionesPlanes = planes.map((p) => ({
    value: String(p.id),
    label: p.nombre,
  }));

  const guardar = async () => {
    setError("");
    if (!clienteId) {
      setError("Seleccioná un cliente para la reserva.");
      return;
    }
    if (!loteId) {
      setError("Seleccioná un lote para la reserva.");
      return;
    }
    if (montoNum <= 0) {
      setError("Ingresá el importe de la reserva.");
      return;
    }
    if (precioLote > 0 && montoNum > precioLote) {
      setError("El importe de la reserva no puede superar el precio del lote.");
      return;
    }
    if (!fechaReserva) {
      setError("Establecé la fecha de la reserva.");
      return;
    }
    if (!vencimiento) {
      setError("Establecé la fecha de vencimiento de la reserva.");
      return;
    }
    if (!planesPagoId) {
      setError("Seleccioná un tipo de plan de pago.");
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
          <div className="reserva-form-error" role="alert">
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
            onSelect={(id) => setClienteId(id === null ? null : Number(id))}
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
          <div className="reserva-lote-filters">
            <SelectField
              label="Loteo"
              placeholder="Todos los loteos"
              options={opcionesLoteo}
              value={filtroLoteo}
              onChange={(event) => cambiarLoteo(event.target.value)}
            />
            <SelectField
              label="Manzana"
              placeholder="Todas las manzanas"
              options={opcionesManzana}
              value={filtroManzana}
              disabled={!filtroLoteo}
              onChange={(event) => cambiarManzana(event.target.value)}
            />
            <SelectField
              label="Lote"
              placeholder="Todos los lotes"
              options={lotesFiltrados.map((l) => ({
                value: String(l._id),
                label: `Lote ${l.id} · Mz ${getBlockName(l.block)} · ${l.loteo}`,
              }))}
              value={filtroLote}
              disabled={!filtroManzana}
              onChange={(event) => cambiarLote(event.target.value)}
            />
          </div>
          {selectedLote ? (
            <div className="reserva-lote-seleccionado">
              <strong>Lote {selectedLote.id}</strong>
              <span>
                Mz {getBlockName(selectedLote.block)} · {selectedLote.loteo}
              </span>
              <span>
                Precio {money(selectedLote.precioListaNumber ?? selectedLote.precioNumber)}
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
              onChange={(event) => setMonto(event.target.value)}
              error={!montoNum ? "Ingresá un importe mayor a cero." : undefined}
            />
            <Field
              label="Fecha de la reserva"
              type="date"
              value={fechaReserva}
              onChange={(event) => setFechaReserva(event.target.value)}
              error={!fechaReserva ? "La fecha de la reserva es obligatoria." : undefined}
            />
            <Field
              label="Vencimiento de reserva"
              type="date"
              value={vencimiento}
              onChange={(event) => setVencimiento(event.target.value)}
              error={!vencimiento ? "La fecha de vencimiento es obligatoria." : undefined}
            />
            <Field
              label="Observaciones"
              placeholder="Notas de la reserva (opcional)"
              value={observaciones}
              onChange={(event) => setObservaciones(event.target.value)}
            />
            <SelectField
              label="Tipo de plan"
              placeholder="Completá importe y vencimiento"
              options={opcionesPlanes}
              value={planesPagoId ? String(planesPagoId) : ""}
              disabled={!planHabilitado}
              onChange={(event) =>
                setPlanesPagoId(event.target.value ? Number(event.target.value) : null)
              }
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
                <strong>{money(calculo.importeInteres)}</strong>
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

         
        </section>

        <div className="reserva-form-actions">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="button" onClick={guardar} disabled={!formValido}>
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
