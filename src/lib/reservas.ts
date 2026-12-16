export type ReservaEstado = "ACTIVA" | "VENCIDA" | "CONVERTIDA" | "CANCELADA";

export interface PlanPagoItem {
  id: number;
  nombre: string;
  cantidadCuotas: number;
  interes: number;
  bonificaciones: number;
  anticipo: number;
}

export interface ClienteItem {
  id: number;
  nombre: string;
  apellido: string;
  dni: string;
  email?: string;
  telefono?: string;
}

export interface LoteItem {
  _id: number;
  id: string;
  block: string;
  loteo: string;
  estado: string;
  precioListaNumber: number;
  precioNumber: number;
}

export interface ReservaItem {
  id: number;
  clienteId: number;
  clienteNombre: string;
  clienteDni: string;
  loteId: number;
  loteNombre: string;
  manzanaNombre: string;
  loteoNombre: string;
  monto: number;
  precioLote: number;
  valorVentaRestante: number;
  fechaReserva: string;
  vencimiento: string | null;
  observaciones: string;
  estado: ReservaEstado;
  planesPagoId: number | null;
  planesPago: PlanPagoItem | null;
  cantidadCuotas: number;
  interes: number;
  importeInteres: number;
  bonificacionImporte: number;
  bonificacionPorcentaje: number;
  anticipo: number;
  importeFinanciado: number;
  valorCuota: number;
  importeTotalAPagar: number;
}

export const ESTADO_LABEL: Record<ReservaEstado, string> = {
  ACTIVA: "En curso",
  VENCIDA: "Vencida",
  CONVERTIDA: "Vendida",
  CANCELADA: "Cancelada",
};

export const ESTADO_OPTIONS: { value: ReservaEstado | ""; label: string }[] = [
  { value: "", label: "Todos los estados" },
  { value: "ACTIVA", label: "En curso" },
  { value: "VENCIDA", label: "Vencida" },
  { value: "CANCELADA", label: "Cancelada" },
  { value: "CONVERTIDA", label: "Vendida" },
];

export const normalizeText = (value: unknown): string =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const formatMoney = (value: unknown, decimals: number): string => {
  const n = Number(value || 0);
  try {
    return n.toLocaleString("es-AR", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  } catch {
    return `US$${n}`;
  }
};

export const money = (value: unknown): string => formatMoney(value, 0);

export const moneyPrecise = (value: unknown): string =>
  formatMoney(value, 2);

export const roundUp2 = (value: number): number => {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.ceil(n * 100 - 1e-9) / 100;
};

export const moneyUp = (value: unknown): string =>
  formatMoney(roundUp2(Number(value || 0)), 2);

export const moneyAdaptive = (value: unknown): string => {
  const n = Number(value || 0);
  const hasDecimals = Math.abs(n - Math.round(n)) > 0.000001;
  return formatMoney(n, hasDecimals ? 2 : 0);
};

export const toNumber = (value: unknown): number => {
  const raw = String(value ?? "").trim().replace(",", ".");
  // Preserva signo negativo para poder validar y mostrar error (no convertir silenciosamente a positivo).
  const cleaned = raw.replace(/[^0-9.\-]/g, "");
  const normalized = cleaned.startsWith("-")
    ? "-" + cleaned.slice(1).replace(/-/g, "")
    : cleaned.replace(/-/g, "");
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
};

export { todayISO } from "./date.ts";

export interface CalculoPlan {
  cantidadCuotas: number;
  interes: number;
  importeInteres: number;
  bonificacionImporte: number;
  bonificacionPorcentaje: number;
  anticipo: number;
  importeFinanciado: number;
  valorCuota: number;
  importeTotalAPagar: number;
}

const redondear = (valor: number): number =>
  Math.round((Number(valor) || 0) * 100) / 100;

const truncar = (valor: number): number =>
  Math.trunc((Number(valor) || 0) * 100) / 100;

export const truncarDecimales = (valor: number): number => truncar(valor);

export const calcularPlan = (
  precioLista: number,
  montoReserva: number,
  plan: PlanPagoItem | null,
): CalculoPlan => {
  const precio = Number(precioLista || 0);
  const reserva = Number(montoReserva || 0);
  const bonificacionPorcentaje = Number(plan?.bonificaciones || 0);
  const bonificacionImporte = redondear(
    (precio * bonificacionPorcentaje) / 100,
  );
  const interes = Number(plan?.interes || 0);
  const anticipo = redondear(Number(plan?.anticipo || 0));
  const baseFinanciable = Math.max(
    0,
    precio - bonificacionImporte - anticipo - reserva,
  );
  const importeInteres = redondear((baseFinanciable * interes) / 100);
  const importeFinanciado = redondear(baseFinanciable + importeInteres);
  const cantidadCuotas = Number(plan?.cantidadCuotas || 0);
  return {
    cantidadCuotas,
    interes,
    importeInteres,
    bonificacionImporte,
    bonificacionPorcentaje,
    anticipo,
    importeFinanciado,
    valorCuota: cantidadCuotas > 0 ? truncar(importeFinanciado / cantidadCuotas) : 0,
    importeTotalAPagar: redondear(
      reserva + anticipo + importeFinanciado,
    ),
  };
};

export const filtrarReservas = (
  reservas: ReservaItem[],
  filtros: { dni: string; cliente: string; lote: string; estado: string },
): ReservaItem[] =>
  reservas.filter((r) => {
    const dni = normalizeText(filtros.dni);
    const cliente = normalizeText(filtros.cliente);
    const lote = normalizeText(filtros.lote);
    if (dni && !normalizeText(r.clienteDni).includes(dni)) return false;
    if (cliente && !normalizeText(r.clienteNombre).includes(cliente)) return false;
    if (
      lote &&
      !normalizeText(`${r.loteNombre} ${r.manzanaNombre} ${r.loteoNombre}`).includes(
        lote,
      )
    )
      return false;
    if (filtros.estado && r.estado !== filtros.estado) return false;
    return true;
  });
