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
  importeFinanciado: number;
  cantidadCuotas: number;
  interes: number;
  importeInteres: number;
  valorCuota: number;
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

const truncar = (valor: number): number =>
  Math.trunc((Number(valor) || 0) * 100) / 100;

export interface CalculoVenta {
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
  importeFinanciado: number;
  importeTotalFinanciado: number;
  valorCuota: number;
  faltaAnticipo: number;
  cumpleAnticipo: boolean;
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
  const importeFinanciado = redondear(
    Math.max(0, precioFinal - totalAnticipo),
  );
  const interesPct = Number(plan?.interes || 0);
  const importeInteres = redondear((importeFinanciado * interesPct) / 100);
  const importeTotalFinanciado = redondear(
    importeFinanciado + importeInteres,
  );
  const cantidadCuotas = Number(plan?.cantidadCuotas || 0);
  const faltaAnticipo = redondear(
    Math.max(0, anticipoRequerido - totalAnticipo),
  );
  return {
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
    importeFinanciado,
    importeTotalFinanciado,
    valorCuota:
      cantidadCuotas > 0
        ? truncar(importeTotalFinanciado / cantidadCuotas)
        : 0,
    faltaAnticipo,
    cumpleAnticipo:
      anticipoRequerido <= 0 || totalAnticipo + 0.001 >= anticipoRequerido,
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
