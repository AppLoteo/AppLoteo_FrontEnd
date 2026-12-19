import Button from "./Button.tsx";
import Modal from "./Modal.tsx";
import { money, moneyUp, moneyAdaptive, moneyPrecise } from "../lib/reservas.ts";
import { ESTADO_LABEL } from "../lib/ventas.ts";
import type { VentaItem } from "../lib/ventas.ts";
import { formatDate } from "../lib/date.ts";
import "./VentaDetalleModal.css";

interface VentaDetalleModalProps {
  venta: VentaItem;
  onClose: () => void;
}

function VentaDetalleModal({ venta, onClose }: VentaDetalleModalProps) {
  const claseEstado = `dashboard-detalle-badge-${venta.estado.toLowerCase()}`;

  return (
    <Modal title={`Venta #${venta.id}`} onClose={onClose}>
      <div className="dashboard-detalle">
        <div className="dashboard-detalle-estado">
          <span className={`dashboard-detalle-badge ${claseEstado}`}>
            {ESTADO_LABEL[venta.estado] ?? venta.estado}
          </span>
        </div>

        <div className="dashboard-detalle-grid">
          <div>
            <span className="dashboard-detalle-k">Cliente</span>
            <strong className="dashboard-detalle-v">
              {venta.clienteNombre || "-"}
            </strong>
          </div>
          <div>
            <span className="dashboard-detalle-k">DNI</span>
            <strong className="dashboard-detalle-v">
              {venta.clienteDni || "-"}
            </strong>
          </div>
          <div>
            <span className="dashboard-detalle-k">Loteo</span>
            <strong className="dashboard-detalle-v">
              {venta.loteoNombre || "-"}
            </strong>
          </div>
          <div>
            <span className="dashboard-detalle-k">Manzana</span>
            <strong className="dashboard-detalle-v">
              {venta.manzanaNombre || "-"}
            </strong>
          </div>
          <div>
            <span className="dashboard-detalle-k">Lote</span>
            <strong className="dashboard-detalle-v">
              {venta.loteNombre || "-"}
            </strong>
          </div>
          <div>
            <span className="dashboard-detalle-k">Plan de pago</span>
            <strong className="dashboard-detalle-v">
              {venta.planNombre || "Sin plan registrado"}
            </strong>
          </div>
          <div>
            <span className="dashboard-detalle-k">Fecha de venta</span>
            <strong className="dashboard-detalle-v">
              {formatDate(venta.fechaVenta) || "-"}
            </strong>
          </div>
        </div>

        <div className="dashboard-detalle-seccion">
          <h3 className="dashboard-detalle-titulo">Importes</h3>
          <div className="dashboard-detalle-grid">
            <div>
              <span className="dashboard-detalle-k">Precio de lista</span>
              <strong className="dashboard-detalle-v">
                {money(venta.precioLista)}
              </strong>
            </div>
            <div>
              <span className="dashboard-detalle-k">Bonificación</span>
              <strong className="dashboard-detalle-v">
                {money(venta.bonificacionImporte)} (
                {venta.bonificacionPorcentaje}%)
              </strong>
            </div>
            <div>
              <span className="dashboard-detalle-k">Precio final</span>
              <strong className="dashboard-detalle-v">
                {money(venta.precioFinal)}
              </strong>
            </div>
            <div>
              <span className="dashboard-detalle-k">
                Anticipo registrado
              </span>
              <strong className="dashboard-detalle-v">
                {money(venta.anticipo)}
              </strong>
            </div>
            <div>
              <span className="dashboard-detalle-k">Entrega</span>
              <strong className="dashboard-detalle-v">
                {money(venta.entrega)}
              </strong>
            </div>
            <div>
              <span className="dashboard-detalle-k">Importe financiado</span>
              <strong className="dashboard-detalle-v">
                {money(venta.importeFinanciado)}
              </strong>
            </div>
            <div>
              <span className="dashboard-detalle-k">Intereses aplicables</span>
              <strong className="dashboard-detalle-v">{venta.interes}%</strong>
            </div>
            <div>
              <span className="dashboard-detalle-k">Importe de intereses</span>
              <strong className="dashboard-detalle-v">
                {moneyAdaptive(venta.importeInteres)}
              </strong>
            </div>
            <div>
              <span className="dashboard-detalle-k">Cantidad de cuotas</span>
              <strong className="dashboard-detalle-v">
                {venta.cantidadCuotas}
              </strong>
            </div>
            <div>
              <span className="dashboard-detalle-k">Valor de cuota</span>
              <strong className="dashboard-detalle-v">
                {moneyPrecise(venta.valorCuota)}
              </strong>
            </div>
          </div>
        </div>

        {venta.garantes.length > 0 ? (
          <div className="dashboard-detalle-seccion">
            <h3 className="dashboard-detalle-titulo">Garantes</h3>
            {venta.garantes.map((garante, index) => (
              <div key={index} className="dashboard-detalle-grid">
                <div>
                  <span className="dashboard-detalle-k">
                    Garante {index + 1}
                  </span>
                  <strong className="dashboard-detalle-v">
                    {`${garante.nombre} ${garante.apellido}`.trim() || "-"}
                  </strong>
                </div>
                <div>
                  <span className="dashboard-detalle-k">DNI</span>
                  <strong className="dashboard-detalle-v">
                    {garante.dni || "-"}
                  </strong>
                </div>
                <div>
                  <span className="dashboard-detalle-k">Teléfono</span>
                  <strong className="dashboard-detalle-v">
                    {garante.telefono || "-"}
                  </strong>
                </div>
                <div>
                  <span className="dashboard-detalle-k">Dirección</span>
                  <strong className="dashboard-detalle-v">
                    {garante.direccion || "-"}
                  </strong>
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {venta.boletoUrl ? (
          <div className="dashboard-detalle-seccion">
            <h3 className="dashboard-detalle-titulo">Boleto</h3>
            <a href={venta.boletoUrl} target="_blank" rel="noreferrer">
              Ver boleto adjunto
            </a>
          </div>
        ) : null}

        <div className="dashboard-detalle-seccion">
          <h3 className="dashboard-detalle-titulo">Cuotas</h3>
          {venta.cuotas.length === 0 ? (
            <p className="dashboard-detalle-nota">
              Esta venta todavía no tiene cuotas generadas.
            </p>
          ) : (
            <div className="venta-cuotas-wrap">
              <table className="venta-cuotas-table">
                <thead>
                  <tr>
                    <th>Cuota</th>
                    <th>Vencimiento</th>
                    <th>Importe</th>
                    <th>Saldo</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {venta.cuotas.map((cuota) => (
                    <tr key={cuota.id ?? cuota.numero}>
                      <td data-label="Cuota">{cuota.numero}</td>
                      <td data-label="Vencimiento">
                        {formatDate(cuota.fechaVencimiento) || "-"}
                      </td>
                      <td data-label="Importe">{moneyPrecise(cuota.importe)}</td>
                      <td data-label="Saldo">{moneyPrecise(cuota.saldo)}</td>
                      <td data-label="Estado">{cuota.estado}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="dashboard-detalle-acciones">
          <Button type="button" variant="outline" onClick={onClose}>
            Cerrar
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default VentaDetalleModal;
