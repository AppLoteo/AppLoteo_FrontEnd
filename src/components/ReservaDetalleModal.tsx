import Button from "./Button.tsx";
import Modal from "./Modal.tsx";
import {
  ESTADO_LABEL,
  money,
  moneyAdaptive,
  moneyPrecise,
} from "../lib/reservas.ts";
import type { ReservaItem } from "../lib/reservas.ts";
import { formatDate } from "../lib/date.ts";
import "./ReservaDetalleModal.css";

interface ReservaDetalleModalProps {
  reserva: ReservaItem;
  onClose: () => void;
}

function ReservaDetalleModal({ reserva, onClose }: ReservaDetalleModalProps) {
  return (
    <Modal title={`Reserva #${reserva.id}`} onClose={onClose}>
      <div className="dashboard-detalle">
        <div className="dashboard-detalle-estado">
          <span
            className={`dashboard-detalle-badge dashboard-detalle-badge-${reserva.estado.toLowerCase()}`}
          >
            {ESTADO_LABEL[reserva.estado] ?? reserva.estado}
          </span>
        </div>

        <div className="dashboard-detalle-grid">
          <div>
            <span className="dashboard-detalle-k">Cliente</span>
            <strong className="dashboard-detalle-v">{reserva.clienteNombre}</strong>
          </div>
          <div>
            <span className="dashboard-detalle-k">DNI</span>
            <strong className="dashboard-detalle-v">{reserva.clienteDni}</strong>
          </div>
          <div>
            <span className="dashboard-detalle-k">Loteo</span>
            <strong className="dashboard-detalle-v">{reserva.loteoNombre || "-"}</strong>
          </div>
          <div>
            <span className="dashboard-detalle-k">Manzana</span>
            <strong className="dashboard-detalle-v">
              {reserva.manzanaNombre || "-"}
            </strong>
          </div>
          <div>
            <span className="dashboard-detalle-k">Lote</span>
            <strong className="dashboard-detalle-v">{reserva.loteNombre || "-"}</strong>
          </div>
          <div>
            <span className="dashboard-detalle-k">Plan de pago</span>
            <strong className="dashboard-detalle-v">
              {reserva.planesPago?.nombre ?? "Sin plan registrado"}
            </strong>
          </div>
        </div>

        <div className="dashboard-detalle-seccion">
          <h3 className="dashboard-detalle-titulo">Datos de la reserva</h3>
          <div className="dashboard-detalle-grid">
            <div>
              <span className="dashboard-detalle-k">Fecha de la reserva</span>
              <strong className="dashboard-detalle-v">
                {formatDate(reserva.fechaReserva) || "-"}
              </strong>
            </div>
            <div>
              <span className="dashboard-detalle-k">Vencimiento</span>
              <strong className="dashboard-detalle-v">
                {reserva.vencimiento || "Sin vencimiento"}
              </strong>
            </div>
            <div>
              <span className="dashboard-detalle-k">Importe de reserva</span>
              <strong className="dashboard-detalle-v">{money(reserva.monto)}</strong>
            </div>
            <div>
              <span className="dashboard-detalle-k">Precio del lote</span>
              <strong className="dashboard-detalle-v">
                {money(reserva.precioLote)}
              </strong>
            </div>
            <div>
              <span className="dashboard-detalle-k">Valor de venta restante</span>
              <strong className="dashboard-detalle-v">
                {money(reserva.valorVentaRestante)}
              </strong>
            </div>
            <div className="dashboard-detalle-full">
              <span className="dashboard-detalle-k">Observaciones</span>
              <strong className="dashboard-detalle-v">
                {reserva.observaciones || "Sin observaciones"}
              </strong>
            </div>
          </div>
        </div>

        {reserva.planesPago ? (
          <div className="dashboard-detalle-seccion">
            <h3 className="dashboard-detalle-titulo">Plan de pago</h3>
            <div className="dashboard-detalle-grid">
              <div>
                <span className="dashboard-detalle-k">Cantidad de cuotas</span>
                <strong className="dashboard-detalle-v">
                  {reserva.cantidadCuotas}
                </strong>
              </div>
              <div>
                <span className="dashboard-detalle-k">Intereses aplicables</span>
                <strong className="dashboard-detalle-v">{reserva.interes}%</strong>
              </div>
              <div>
                <span className="dashboard-detalle-k">Importe de intereses</span>
                <strong className="dashboard-detalle-v">
                  {moneyAdaptive(reserva.importeInteres)}
                </strong>
              </div>
              <div>
                <span className="dashboard-detalle-k">Bonificación</span>
                <strong className="dashboard-detalle-v">
                  {money(reserva.bonificacionImporte)} (
                  {reserva.bonificacionPorcentaje}%)
                </strong>
              </div>
              <div>
                <span className="dashboard-detalle-k">Anticipo</span>
                <strong className="dashboard-detalle-v">{money(reserva.anticipo)}</strong>
              </div>
              <div>
                <span className="dashboard-detalle-k">Importe financiado</span>
                <strong className="dashboard-detalle-v">
                  {money(reserva.importeFinanciado)}
                </strong>
              </div>
              <div>
                <span className="dashboard-detalle-k">Valor de cuota</span>
                <strong className="dashboard-detalle-v">
                  {moneyPrecise(reserva.valorCuota)}
                </strong>
              </div>
              <div>
                <span className="dashboard-detalle-k">Total a pagar</span>
                <strong className="dashboard-detalle-v">
                  {money(reserva.importeTotalAPagar)}
                </strong>
              </div>
            </div>
          </div>
        ) : null}

        <div className="dashboard-detalle-acciones">
          <Button type="button" variant="outline" onClick={onClose}>
            Cerrar
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default ReservaDetalleModal;
