import { normalizeText } from "./reservas.ts";
import type { PlanPagoItem } from "./reservas.ts";

export type VentaEstado = "ACTIVA" | "CANCELADA" | "FINALIZADA";

export interface CuotaItem {
  id: number;
  numero: number;
  fechaVencimiento: string;
  importe: number;
  saldo: number;
  estado: string;
}

export interface GaranteItem {
  nombre: string;
  apellido: string;
  dni: string;
  telefono: string;
  direccion: string;
}

export interface VentaItem {
  id: number;
  compradorId: number | null;
  clienteNombre: string;
  clienteDni: string;
  loteId: number | null;
  loteNombre: string;
  manzanaNombre: string;
  loteoNombre: string;
  planPagoId: number | null;
  planNombre: string;
  reservaId: number | null;
  estado: VentaEstado;
  fechaVenta: string;
  precioLista: number;
  bonificacionPorcentaje: number;
  bonificacionImporte: number;
  precioFinal: number;
  anticipo: number;
  entrega: number;
  importeAFinanciar: number;
  importeFinanciado: number;
  importeTotalAPagar: number;
  cantidadCuotas: number;
  interes: number;
  importeInteres: number;
  valorCuota: number;
  garantes: GaranteItem[];
  boletoUrl: string;
  cuotas: CuotaItem[];
}

export const ESTADO_LABEL: Record<VentaEstado, string> = {
  ACTIVA: "Activa",
  CANCELADA: "Cancelada",
  FINALIZADA: "Finalizada",
};

export const ESTADO_OPTIONS: { value: VentaEstado | ""; label: string }[] = [
  { value: "", label: "Todos los estados" },
  { value: "ACTIVA", label: "Activa" },
  { value: "FINALIZADA", label: "Finalizada" },
  { value: "CANCELADA", label: "Cancelada" },
];

const redondear = (valor: number): number =>
  Math.round((Number(valor) || 0) * 100) / 100;

export const roundUp2 = (valor: number): number => {
  const n = Number(valor);
  if (!Number.isFinite(n)) return 0;
  return Math.ceil(n * 100 - 1e-9) / 100;
};

export interface CalculoVenta {
  precioLista: number;
  cantidadCuotas: number;
  interesPct: number;
  importeInteres: number;
  bonificacionPorcentaje: number;
  bonificacionImporte: number;
  precioFinal: number;
  anticipoRequerido: number;
  senaReserva: number;
  entrega: number;
  totalAnticipo: number;
  importeAFinanciar: number;
  importeFinanciado: number;
  importeTotalAPagar: number;
  valorCuota: number;
  faltaAnticipo: number;
  cumpleAnticipo: boolean;
  financiacionValida: boolean;
  esPlanSinCuotas: boolean;
  cubreTotalSinCuotas: boolean;
}

export const calcularVenta = (
  precioLista: number,
  plan: PlanPagoItem | null,
  senaReserva: number,
  entrega: number,
): CalculoVenta => {
  const precio = Number(precioLista || 0);
  const bonificacionPorcentaje = Number(plan?.bonificaciones || 0);
  const bonificacionImporte = redondear(
    (precio * bonificacionPorcentaje) / 100,
  );
  const precioFinal = redondear(precio - bonificacionImporte);
  const anticipoRequerido = redondear(Number(plan?.anticipo || 0));
  const sena = redondear(Number(senaReserva || 0));
  const entregaNum = redondear(Number(entrega || 0));
  const totalAnticipo = redondear(sena + entregaNum);
  const importeAFinanciarRaw = precioFinal - sena - entregaNum;
  const importeAFinanciar = redondear(Math.max(0, importeAFinanciarRaw));
  const interesPct = Number(plan?.interes || 0);
  const importeInteres = roundUp2(
    (importeAFinanciar * interesPct) / 100,
  );
  const importeFinanciado = roundUp2(importeAFinanciar + importeInteres);
  const importeTotalAPagar = roundUp2(precioFinal + importeInteres);
  const cantidadCuotas = Number(plan?.cantidadCuotas || 0);
  const faltaAnticipo = redondear(
    Math.max(0, anticipoRequerido - totalAnticipo),
  );
  const esPlanSinCuotas = Boolean(plan) && cantidadCuotas <= 0;
  // Precio de lista - Bonificación + Interés = Entrega + Seña de reserva
  const cubreTotalSinCuotas =
    esPlanSinCuotas && Math.abs(importeTotalAPagar - totalAnticipo) < 0.01;
  return {
    precioLista: redondear(precio),
    cantidadCuotas,
    interesPct,
    importeInteres,
    bonificacionPorcentaje,
    bonificacionImporte,
    precioFinal,
    anticipoRequerido,
    senaReserva: sena,
    entrega: entregaNum,
    totalAnticipo,
    importeAFinanciar,
    importeFinanciado,
    importeTotalAPagar,
    valorCuota:
      cantidadCuotas > 0
        ? roundUp2(importeFinanciado / cantidadCuotas)
        : 0,
    faltaAnticipo,
    cumpleAnticipo:
      anticipoRequerido <= 0 || totalAnticipo + 0.001 >= anticipoRequerido,
    financiacionValida:
      importeAFinanciarRaw >= 0 && (cantidadCuotas > 0 || cubreTotalSinCuotas),
    esPlanSinCuotas,
    cubreTotalSinCuotas,
  };
};

export const filtrarVentas = (
  ventas: VentaItem[],
  filtros: { dni: string; cliente: string; lote: string; estado: string },
): VentaItem[] =>
  ventas.filter((v) => {
    const dni = normalizeText(filtros.dni);
    const cliente = normalizeText(filtros.cliente);
    const lote = normalizeText(filtros.lote);
    if (dni && !normalizeText(v.clienteDni).includes(dni)) return false;
    if (cliente && !normalizeText(v.clienteNombre).includes(cliente))
      return false;
    if (
      lote &&
      !normalizeText(
        `${v.loteNombre} ${v.manzanaNombre} ${v.loteoNombre}`,
      ).includes(lote)
    )
      return false;
    if (filtros.estado && v.estado !== filtros.estado) return false;
    return true;
  });
