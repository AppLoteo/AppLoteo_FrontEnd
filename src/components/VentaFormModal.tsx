import { useEffect, useMemo, useState } from "react";

import * as api from "../lib/api.ts";
import {
  money,
  moneyAdaptive,
  moneyPrecise,
  normalizeText,
  toNumber,
  todayISO,
} from "../lib/reservas.ts";
import { calcularVenta } from "../lib/ventas.ts";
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
import "./VentaFormModal.css";

const getBlockName = (value: unknown): string =>
  String(value ?? "")
    .trim()
    .replace(/^manzana\s+/i, "")
    .trim();

const uniqueSorted = (values: string[]): string[] =>
  [...new Set(values.filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "es", { numeric: true, sensitivity: "base" }),
  );

interface VentaFormModalProps {
  clientes: ClienteItem[];
  lotes: LoteItem[];
  planes: PlanPagoItem[];
  reserva?: ReservaItem | null;
  initialClienteId?: number | null;
  initialLoteId?: number | null;
  onClose: () => void;
  onSaved: () => void;
  onReloadLots?: () => void;
}

function VentaFormModal({
  clientes,
  lotes,
  planes,
  reserva,
  initialClienteId,
  initialLoteId,
  onClose,
  onSaved,
  onReloadLots,
}: VentaFormModalProps) {
  const loteInicial =
    lotes.find(
      (l) => l._id === (reserva?.loteId ?? initialLoteId ?? null),
    ) ?? null;
  const [clienteId, setClienteId] = useState<number | null>(
    reserva?.clienteId ?? initialClienteId ?? null,
  );
  const [loteId, setLoteId] = useState<number | null>(
    reserva?.loteId ?? initialLoteId ?? null,
  );
  const [nombreCliente, setNombreCliente] = useState("");
  const [dniCliente, setDniCliente] = useState("");
  const [filtroLoteo, setFiltroLoteo] = useState(loteInicial?.loteo ?? "");
  const [filtroManzana, setFiltroManzana] = useState(
    loteInicial ? getBlockName(loteInicial.block) : "",
  );
  const [filtroLote, setFiltroLote] = useState(
    loteInicial ? String(loteInicial._id) : "",
  );
  const [fechaVenta, setFechaVenta] = useState(todayISO());
  const [planesPagoId, setPlanesPagoId] = useState<number | null>(
    reserva?.planesPagoId ?? null,
  );
  const [planDetalle, setPlanDetalle] = useState<PlanPagoItem | null>(
    reserva?.planesPago ?? null,
  );
  const [entrega, setEntrega] = useState("");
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
        (l) =>
          normalizeText(l.estado) === "libre" ||
          l._id === loteId ||
          l._id === reserva?.loteId,
      ),
    [lotes, loteId, reserva],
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

  const precioLote = selectedLote
    ? Number(selectedLote.precioListaNumber ?? selectedLote.precioNumber ?? 0)
    : 0;
  const calculo = calcularVenta(
    precioLote,
    planDetalle,
    reserva?.monto ?? 0,
    toNumber(entrega),
  );
  const hayReserva = Boolean(reserva);
  const avisoAnticipo = calculo.anticipoRequerido > 0;
  const formValido =
    !saving &&
    !!clienteId &&
    !!loteId &&
    precioLote > 0 &&
    !!fechaVenta &&
    !!planesPagoId &&
    calculo.cumpleAnticipo;
  const opcionesPlanes = planes.map((p) => ({
    value: String(p.id),
    label: p.nombre,
  }));

  const guardar = async () => {
    setError("");
    if (!clienteId) {
      setError("Seleccioná un cliente para la venta.");
      return;
    }
    if (!loteId) {
      setError("Seleccioná un lote para la venta.");
      return;
    }
    if (precioLote <= 0) {
      setError("El lote seleccionado no tiene un precio válido.");
      return;
    }
    if (!fechaVenta) {
      setError("Establecé la fecha de la venta.");
      return;
    }
    if (!planesPagoId) {
      setError("Seleccioná un plan de pago.");
      return;
    }
    if (!calculo.cumpleAnticipo) {
      setError(
        `La reserva más la entrega deben cubrir el anticipo del plan. Faltan ${money(calculo.faltaAnticipo)}.`,
      );
      return;
    }

    const payload = {
      compradorId: clienteId,
      loteId,
      planPagoId: planesPagoId,
      reservaId: reserva?.id ?? null,
      entrega: toNumber(entrega),
      fechaVenta,
    };

    setSaving(true);
    try {
      await api.createVenta(payload);
      if (typeof onReloadLots === "function") onReloadLots();
      onSaved();
    } catch (e: any) {
      setError(e?.message || "No se pudo generar la venta.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="Crear venta" onClose={onClose}>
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
                Precio{" "}
                {money(
                  selectedLote.precioListaNumber ??
                    selectedLote.precioNumber,
                )}
              </span>
            </div>
          ) : (
            <p className="reserva-lote-vacio">
              Elegí el lote para continuar.
            </p>
          )}
        </section>

        <section className="reserva-form-section">
          <h3>3. Datos de la venta y plan de pago</h3>

          {hayReserva ? (
            <div className="venta-aviso venta-aviso-verde">
              Esta venta proviene de una reserva. Seña registrada:{" "}
              <strong>{money(reserva?.monto ?? 0)}</strong>.
            </div>
          ) : null}

          <div className="reserva-form-grid">
            <Field
              label="Fecha de la venta"
              type="date"
              value={fechaVenta}
              onChange={(event) => setFechaVenta(event.target.value)}
              error={
                !fechaVenta ? "La fecha de la venta es obligatoria." : undefined
              }
            />
            <Field
              label="Entrega (US$)"
              placeholder="Ej: 1000"
              inputMode="numeric"
              value={entrega}
              onChange={(event) => setEntrega(event.target.value)}
            />
            <SelectField
              label="Tipo de plan"
              placeholder="Elegí plan de pago"
              options={opcionesPlanes}
              value={planesPagoId ? String(planesPagoId) : ""}
              onChange={(event) =>
                setPlanesPagoId(
                  event.target.value ? Number(event.target.value) : null,
                )
              }
            />
          </div>

          {avisoAnticipo && !calculo.cumpleAnticipo ? (
            <div className="venta-aviso venta-aviso-amarillo">
              El plan requiere un anticipo de{" "}
              <strong>{money(calculo.anticipoRequerido)}</strong>. La reserva
              más la entrega suman{" "}
              <strong>{money(calculo.totalAnticipo)}</strong>; faltan{" "}
              <strong>{money(calculo.faltaAnticipo)}</strong> para poder generar
              la venta.
            </div>
          ) : null}

          {planDetalle ? (
            <div className="reserva-plan-datos">
              <div>
                <span>Cantidad de cuotas</span>
                <strong>{calculo.cantidadCuotas}</strong>
              </div>
              <div>
                <span>Intereses aplicables</span>
                <strong>{calculo.interesPct}%</strong>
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
                <span>Anticipo requerido</span>
                <strong>{money(calculo.anticipoRequerido)}</strong>
              </div>
              <div>
                <span>Seña de reserva</span>
                <strong>{money(calculo.senaReserva)}</strong>
              </div>
              <div>
                <span>Entrega</span>
                <strong>{money(calculo.entrega)}</strong>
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
            {saving ? "Generando..." : "Generar venta"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default VentaFormModal;
