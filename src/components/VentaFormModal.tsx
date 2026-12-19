import { useEffect, useMemo, useRef, useState } from "react";

import * as api from "../lib/api.ts";
import {
  money,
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
import { scrollToFirstError } from "../lib/formErrors.ts";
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

type GaranteForm = {
  nombre: string;
  apellido: string;
  dni: string;
  telefono: string;
  direccion: string;
};
type GaranteErrors = Partial<Record<keyof GaranteForm, string>>;

const NOMBRE_REGEX = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$/;
const soloLetras = (value: string) =>
  value.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]/g, "").slice(0, 50);
const soloDigitos = (value: string, max: number) =>
  value.replace(/\D/g, "").slice(0, max);
const toCents = (value: number) => Math.round((Number(value) + Number.EPSILON) * 100);
const diffMoneyLabel = (actual: number, esperado: number) => {
  const diff = toCents(actual) - toCents(esperado);
  if (diff === 0) return "";
  const abs = Math.abs(diff) / 100;
  return diff < 0 ? `Falta ${moneyPrecise(abs)}.` : `Excede ${moneyPrecise(abs)}.`;
};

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
  const ventaDesdeReserva = Boolean(reserva);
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
  const [filtroLote, setFiltroLote] = useState("");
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
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [garanteErrors, setGaranteErrors] = useState<Record<string, GaranteErrors>>({});
  const [garantes, setGarantes] = useState<GaranteForm[]>([]);
  const [boleto, setBoleto] = useState<{
    url: string;
    filename: string;
  } | null>(null);
  const [boletoUploading, setBoletoUploading] = useState(false);
  const errorRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const validarGarante = (g: GaranteForm): GaranteErrors => {
    const e: GaranteErrors = {};
    const nombre = g.nombre.trim();
    const apellido = g.apellido.trim();
    const dni = g.dni.trim();
    const telefono = g.telefono.trim();
    const direccion = g.direccion.trim();
    if (!nombre) e.nombre = "El nombre es obligatorio.";
    else if (nombre.length > 50) e.nombre = "El nombre debe tener hasta 50 caracteres.";
    else if (!NOMBRE_REGEX.test(nombre)) e.nombre = "El nombre solo puede contener letras.";

    if (!apellido) e.apellido = "El apellido es obligatorio.";
    else if (apellido.length > 50) e.apellido = "El apellido debe tener hasta 50 caracteres.";
    else if (!NOMBRE_REGEX.test(apellido)) e.apellido = "El apellido solo puede contener letras.";

    if (!dni) e.dni = "El DNI es obligatorio.";
    else if (!/^\d{7,8}$/.test(dni)) e.dni = "El DNI debe tener entre 7 y 8 dígitos.";

    if (!telefono) e.telefono = "El teléfono es obligatorio.";
    else if (!/^\d{8,15}$/.test(telefono)) e.telefono = "El teléfono debe tener entre 8 y 15 dígitos.";

    if (!direccion) e.direccion = "La dirección es obligatoria.";
    else if (direccion.length > 50) e.direccion = "La dirección debe tener hasta 50 caracteres.";
    return e;
  };

  const actualizarGarante = (index: number, field: keyof GaranteForm, value: string) => {
    let nextValue = value;
    if (field === "nombre" || field === "apellido") nextValue = soloLetras(value);
    if (field === "dni") nextValue = soloDigitos(value, 8);
    if (field === "telefono") nextValue = soloDigitos(value, 15);
    if (field === "direccion") nextValue = value.slice(0, 50);
    setGarantes((prev) =>
      prev.map((g, i) => (i === index ? { ...g, [field]: nextValue } : g)),
    );
    setGaranteErrors((prev) => {
      const row = prev[index];
      if (!row?.[field]) return prev;
      const nextRow = { ...row };
      delete nextRow[field];
      return { ...prev, [index]: nextRow };
    });
  };

  const agregarGarante = () => {
    if (garantes.length >= 2) return;
    setGarantes((prev) => [
      ...prev,
      { nombre: "", apellido: "", dni: "", telefono: "", direccion: "" },
    ]);
  };

  const quitarGarante = (index: number) => {
    setGarantes((prev) => prev.filter((_, i) => i !== index));
    setGaranteErrors((prev) => {
      const next: Record<string, GaranteErrors> = {};
      Object.entries(prev).forEach(([k, v]) => {
        const n = Number(k);
        if (n < index) next[String(n)] = v;
        if (n > index) next[String(n - 1)] = v;
      });
      return next;
    });
  };

  const seleccionarBoleto = async (event: any) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const permitidos = ["application/pdf", "image/jpeg", "image/png"];
    if (!permitidos.includes(file.type)) {
      setError("El boleto debe ser PDF, JPG o PNG.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("El boleto no puede superar los 5 MB.");
      return;
    }
    setError("");
    setBoletoUploading(true);
    try {
      const subido = await api.uploadFile(file);
      if (!subido.url) throw new Error("El servidor no devolvió la URL.");
      setBoleto({ url: subido.url, filename: subido.filename || file.name });
    } catch (e: any) {
      setError(e?.message || "No se pudo subir el boleto.");
    } finally {
      setBoletoUploading(false);
    }
  };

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
        (l) =>
          normalizeText(l.estado) === "disponible" ||
          l._id === loteId ||
          l._id === reserva?.loteId,
      ),
    [lotes, loteId, reserva],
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
  }, [lotesDisponibles, filtroLoteo, filtroManzana, filtroLote, selectedLote]);

  const pickerLotes = useMemo(
    () =>
      lotesFiltrados.map((l) => ({
        id: l._id,
        title: `Lote ${l.id}`,
        subtitle: `Mz ${getBlockName(l.block)} · ${l.loteo}`,
        meta: `Precio ${money(l.precioListaNumber ?? l.precioNumber ?? 0)}`,
      })),
    [lotesFiltrados],
  );

  const precioLote = selectedLote
    ? Number(selectedLote.precioListaNumber ?? selectedLote.precioNumber ?? 0)
    : 0;
  const entregaNum = toNumber(entrega);
  const entregaNegativa = String(entrega).trim().startsWith("-");
  const entregaExcedePrecio = precioLote > 0 && entregaNum > precioLote;
  const calculo = calcularVenta(
    precioLote,
    planDetalle,
    reserva?.monto ?? 0,
    entregaNum,
  );
  const hayReserva = Boolean(reserva);
  const avisoAnticipo =
    !calculo.esPlanSinCuotas && calculo.anticipoRequerido > 0;
  const avisoPlanSinCuotas =
    Boolean(planDetalle) &&
    loteId &&
    precioLote > 0 &&
    calculo.esPlanSinCuotas &&
    !calculo.cubreTotalSinCuotas;
  const importeEsperadoValidacion =
    calculo.esPlanSinCuotas ? calculo.importeTotalAPagar : calculo.anticipoRequerido;
  const importeIngresadoValidacion = calculo.totalAnticipo;
  const diferenciaValidacionLabel =
    Boolean(planDetalle) && loteId && precioLote > 0 && importeEsperadoValidacion > 0
      ? diffMoneyLabel(importeIngresadoValidacion, importeEsperadoValidacion)
      : "";
  const opcionesPlanes = planes.map((p) => ({
    value: String(p.id),
    label: p.nombre,
  }));

  const guardar = async () => {
    setError("");
    const nextErrors: Record<string, string> = {};
    if (!clienteId)
      nextErrors.cliente = "Seleccioná un cliente para la venta.";
    if (!loteId) {
      nextErrors.lote = "Seleccioná un lote para la venta.";
    } else if (precioLote <= 0) {
      nextErrors.lote = "El lote seleccionado no tiene un precio válido.";
    }
    if (!fechaVenta)
      nextErrors.fechaVenta = "La fecha de la venta es obligatoria.";
    if (!planesPagoId) {
      nextErrors.plan = "Seleccioná un plan de pago.";
    } else if (!calculo.esPlanSinCuotas && calculo.cantidadCuotas <= 0) {
      nextErrors.plan =
        "El plan seleccionado no tiene una cantidad de cuotas válida.";
    }
    if (entregaNegativa) {
      nextErrors.entrega = "La entrega no puede ser negativa.";
    } else if (entregaExcedePrecio) {
      nextErrors.entrega = "La entrega no puede superar el precio del lote.";
    } else if (loteId && precioLote > 0 && planesPagoId) {
      if (calculo.esPlanSinCuotas) {
        if (!calculo.cubreTotalSinCuotas) {
          nextErrors.entrega =
            "Falta completar el monto total del precio del inmueble. La suma de la entrega y la seña de reserva debe cubrir el importe total a pagar.";
        }
      } else if (!calculo.financiacionValida) {
        nextErrors.entrega = "La suma de reserva y entrega no puede superar el precio final del lote.";
      } else if (!calculo.cumpleAnticipo) {
        nextErrors.entrega =
          `La reserva más la entrega deben cubrir el anticipo del plan. ${diffMoneyLabel(calculo.totalAnticipo, calculo.anticipoRequerido) || `Faltan ${moneyPrecise(calculo.faltaAnticipo)}.`}`;
      }
    }

    const nextGaranteErrors: Record<string, GaranteErrors> = {};
    garantes.forEach((g, index) => {
      const errs = validarGarante(g);
      if (Object.keys(errs).length > 0) nextGaranteErrors[String(index)] = errs;
    });

    setErrors(nextErrors);
    setGaranteErrors(nextGaranteErrors);
    if (Object.keys(nextErrors).length > 0 || Object.keys(nextGaranteErrors).length > 0) {
      setTimeout(() => scrollToFirstError(".reserva-form"), 0);
      return;
    }

    const garantesCargados = garantes.map((g) => ({
      nombre: g.nombre.trim(),
      apellido: g.apellido.trim(),
      dni: g.dni.trim(),
      telefono: g.telefono.trim(),
      direccion: g.direccion.trim(),
    }));

    const payload = {
      compradorId: clienteId,
      loteId,
      planPagoId: planesPagoId,
      reservaId: reserva?.id ?? null,
      entrega: toNumber(entrega),
      fechaVenta,
      garante1: garantesCargados[0] ?? null,
      garante2: garantesCargados[1] ?? null,
      boletoUrl: boleto?.url ?? null,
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
          <div className="reserva-form-error" role="alert" ref={errorRef}>
            {error}
          </div>
        ) : null}

        <section className="reserva-form-section">
          <h3>1. Cliente</h3>
          {ventaDesdeReserva && selectedCliente ? (
            <div className="reserva-lote-seleccionado">
              <strong>{`${selectedCliente.nombre} ${selectedCliente.apellido}`.trim()}</strong>
              <span>DNI {selectedCliente.dni}</span>
              {selectedCliente.email || selectedCliente.telefono ? (
                <span>{selectedCliente.email || selectedCliente.telefono}</span>
              ) : null}
            </div>
          ) : (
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
          )}
        </section>

        <section className="reserva-form-section">
          <h3>2. Lote</h3>
          {ventaDesdeReserva && selectedLote ? (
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
            <PaginatedPicker
              title="Lotes disponibles"
              items={pickerLotes}
              selectedId={loteId}
              onSelect={(id) => {
                if (ventaDesdeReserva) return;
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
                  placeholder: "Buscar por número de lote",
                  inputMode: "numeric",
                },
              ]}
              emptyLabel="No se encontraron lotes con esos filtros."
            />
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
              onChange={(event) => {
                setFechaVenta(event.target.value);
                clearFieldError("fechaVenta");
              }}
              error={errors.fechaVenta}
            />
            <Field
              label="Entrega (US$)"
              placeholder="Ej: 1000"
              inputMode="numeric"
              value={entrega}
              onChange={(event) => {
                setEntrega(event.target.value);
                clearFieldError("entrega");
              }}
              error={
                errors.entrega ||
                (entregaNegativa
                  ? "La entrega no puede ser negativa."
                  : entregaExcedePrecio
                    ? "La entrega no puede superar el precio del lote."
                    : undefined)
              }
            />
            <SelectField
              label="Tipo de plan"
              placeholder="Elegí plan de pago"
              options={opcionesPlanes}
              value={planesPagoId ? String(planesPagoId) : ""}
              error={errors.plan}
              onChange={(event) => {
                setPlanesPagoId(
                  event.target.value ? Number(event.target.value) : null,
                );
                clearFieldError("plan");
              }}
            />
          </div>

          {avisoAnticipo && !calculo.cumpleAnticipo ? (
            <div className="venta-aviso venta-aviso-amarillo">
              El plan requiere un anticipo de{" "}
              <strong>{moneyPrecise(calculo.anticipoRequerido)}</strong>. La reserva
              más la entrega suman{" "}
              <strong>{moneyPrecise(calculo.totalAnticipo)}</strong>.{" "}
              <strong>{diferenciaValidacionLabel || `Falta ${moneyPrecise(calculo.faltaAnticipo)}.`}</strong>
            </div>
          ) : null}

          {avisoPlanSinCuotas ? (
            <div className="venta-aviso venta-aviso-amarillo">
              Falta completar el monto total del precio del inmueble. La suma de
              la entrega y la seña de reserva debe cubrir el importe total a
              pagar ({moneyPrecise(calculo.importeTotalAPagar)}).{" "}
              <strong>{diferenciaValidacionLabel}</strong>
            </div>
          ) : null}

          {Boolean(planDetalle) && loteId && precioLote > 0 && diferenciaValidacionLabel && calculo.cumpleAnticipo && !avisoPlanSinCuotas ? (
            <div className={`venta-aviso ${diferenciaValidacionLabel.startsWith("Excede") ? "venta-aviso-amarillo" : "venta-aviso-verde"}`}>
              La reserva más la entrega suman <strong>{moneyPrecise(calculo.totalAnticipo)}</strong>. {diferenciaValidacionLabel}
            </div>
          ) : null}

          {planDetalle ? (
            <div className="reserva-plan-datos venta-plan-datos">
              <div>
                <span>Precio de lista</span>
                <strong>{money(calculo.precioLista)}</strong>
              </div>
              <div>
                <span>Bonificación</span>
                <strong>
                  {money(calculo.bonificacionImporte)} (
                  {calculo.bonificacionPorcentaje}%)
                </strong>
              </div>
              <div>
                <span>Interés</span>
                <strong>
                  {money(calculo.importeInteres)} ({calculo.interesPct}%)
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
                <span>Importe a financiar</span>
                <strong>{money(calculo.importeAFinanciar)}</strong>
              </div>
              <div>
                <span>Cantidad de cuotas</span>
                <strong>{calculo.cantidadCuotas}</strong>
              </div>
              <div>
                <span>Importe total a pagar</span>
                <strong>{money(calculo.importeTotalAPagar)}</strong>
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

        <section className="reserva-form-section">
          <h3>4. Garante(s)</h3>
          {garantes.length === 0 ? (
            <p className="venta-garante-empty">
              Podés agregar hasta 2 garantes (opcional).
            </p>
          ) : null}
          {garantes.map((garante, index) => (
            <div key={index} className="venta-garante">
              <div className="venta-garante-head">
                <strong>Garante {index + 1}</strong>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => quitarGarante(index)}
                >
                  Quitar
                </Button>
              </div>
              <div className="reserva-form-grid">
                <Field
                  label="Nombre"
                  value={garante.nombre}
                  maxLength={50}
                  onChange={(event) =>
                    actualizarGarante(index, "nombre", event.target.value)
                  }
                  error={garanteErrors[String(index)]?.nombre}
                />
                <Field
                  label="Apellido"
                  value={garante.apellido}
                  maxLength={50}
                  onChange={(event) =>
                    actualizarGarante(index, "apellido", event.target.value)
                  }
                  error={garanteErrors[String(index)]?.apellido}
                />
                <Field
                  label="DNI"
                  inputMode="numeric"
                  value={garante.dni}
                  maxLength={8}
                  onChange={(event) =>
                    actualizarGarante(index, "dni", event.target.value)
                  }
                  error={garanteErrors[String(index)]?.dni}
                />
                <Field
                  label="Teléfono"
                  inputMode="numeric"
                  value={garante.telefono}
                  maxLength={15}
                  onChange={(event) =>
                    actualizarGarante(index, "telefono", event.target.value)
                  }
                  error={garanteErrors[String(index)]?.telefono}
                />
                <Field
                  label="Dirección"
                  value={garante.direccion}
                  maxLength={50}
                  onChange={(event) =>
                    actualizarGarante(index, "direccion", event.target.value)
                  }
                  error={garanteErrors[String(index)]?.direccion}
                />
              </div>
            </div>
          ))}
          {garantes.length < 2 ? (
            <Button type="button" variant="outline" onClick={agregarGarante}>
              Agregar garante
            </Button>
          ) : null}
        </section>

        <section className="reserva-form-section">
          <h3>5. Boleto</h3>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            style={{ display: "none" }}
            onChange={seleccionarBoleto}
          />
          {boleto ? (
            <div className="venta-boleto">
              <span>{boleto.filename}</span>
              <div className="venta-boleto-actions">
                <a href={boleto.url} target="_blank" rel="noreferrer">
                  Ver
                </a>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Reemplazar
                </button>
                <button type="button" onClick={() => setBoleto(null)}>
                  Quitar
                </button>
              </div>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={boletoUploading}
            >
              {boletoUploading ? "Subiendo..." : "Adjuntar boleto"}
            </Button>
          )}
        </section>

        <div className="reserva-form-actions">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={guardar}
          >
            {saving ? "Generando..." : "Generar venta"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default VentaFormModal;
