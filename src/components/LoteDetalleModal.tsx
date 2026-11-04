// @ts-nocheck
import Modal from "./Modal.tsx";
import Button from "./Button.tsx";
import { cn } from "../lib/utils.ts";
import "../pages/Dashboard.css";

// Formatea un numero como moneda USD (dolares).
const money = (n) => {
  const v = Number(n || 0);
  try {
    return v.toLocaleString("es-AR", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    });
  } catch {
    return `$${v}`;
  }
};

const estadoLabel = (status) => {
  const s = String(status || "").trim().toLowerCase();
  if (s === "libre" || s === "disponible") return "Disponible";
  if (s === "reservado") return "Reservado";
  if (s === "vendido") return "Vendido";
  return "Disponible";
};

// Arma la lista de planes de pago a partir del PRECIO DE LISTA del lote y de
// los planes cargados en la base (contado / 24 / 60 / 120 / etc.).
//  - El importe de cada cuota = precio de lista / cantidad de cuotas.
//  - Si el plan NO tiene interes (0) se muestra "sin interes".
//  - Si tiene interes, se recalcula el total con ese % y se muestra el
//    importe de cada cuota con intereses, indicando el porcentaje.
//  - La bonificacion (si existe) es un descuento % sobre el precio de lista.
export const buildPlanes = (precioLista, planes) => {
  const base = Number(precioLista || 0);
  if (!Array.isArray(planes) || planes.length === 0 || base <= 0) return [];

  return planes.map((p) => {
    const cuotas = Number(p.cantidadCuotas || 0);
    const interes = Number(p.interes || 0);
    const bonif = Number(p.bonificaciones || 0);

    // Precio de lista con la bonificacion aplicada (si la hubiera).
    const baseConBonif =
      bonif > 0 ? Math.round(base * (1 - bonif / 100)) : base;
    const bonifTxt = bonif > 0 ? ` \u00b7 bonif. ${bonif}%` : "";

    // Plan contado (0 cuotas): se paga todo junto.
    if (cuotas <= 0) {
      return {
        label: p.nombre,
        valor: `${money(baseConBonif)} contado${bonifTxt}`,
      };
    }

    // Con cuotas: aplicamos el interes solo si es distinto de 0.
    const total =
      interes > 0
        ? Math.round(baseConBonif * (1 + interes / 100))
        : baseConBonif;
    const cuota = Math.round(total / cuotas);
    const interesTxt = interes > 0 ? `interes ${interes}%` : "sin interes";

    return {
      label: p.nombre,
      valor: `${cuotas} cuotas de ${money(cuota)} \u2014 total ${money(total)} (${interesTxt})${bonifTxt}`,
    };
  });
};

// Modal de detalle de un lote, compartido por el Resumen general y la
// seccion de Lotes. Muestra los datos del lote, los planes de pago
// calculados y (si corresponde) los datos de la manzana y del comprador.
function LoteDetalleModal({
  lote,
  planes = [],
  manzana = null,
  loteoName = "",
  onClose,
  onGoToLotes = null,
}) {
  if (!lote) return null;

  const precioLista = Number(
    lote.precioListaNumber ?? lote.precioNumber ?? 0,
  );
  const planesCalc = buildPlanes(precioLista, planes);
  const est = estadoLabel(lote.status);

  return (
    <Modal title={`Lote ${lote.id}`} onClose={onClose}>
      <div className="dashboard-detalle">
        <div className="dashboard-detalle-estado">
          <span
            className={cn(
              "dashboard-detalle-badge",
              est === "Disponible" && "dashboard-detalle-badge-disp",
              est === "Reservado" && "dashboard-detalle-badge-res",
              est === "Vendido" && "dashboard-detalle-badge-vend",
            )}
          >
            {est}
          </span>
        </div>

        <div className="dashboard-detalle-grid">
          <div>
            <span className="dashboard-detalle-k">Loteo</span>
            <strong className="dashboard-detalle-v">
              {lote.loteo || loteoName || "\u2014"}
            </strong>
          </div>

          <div>
            <span className="dashboard-detalle-k">Manzana</span>
            <strong className="dashboard-detalle-v">
              {manzana?.name || `Manzana ${lote.block}`}
            </strong>
          </div>

          <div>
            <span className="dashboard-detalle-k">Lote</span>
            <strong className="dashboard-detalle-v">{lote.id}</strong>
          </div>

          <div>
            <span className="dashboard-detalle-k">Parcela</span>
            <strong className="dashboard-detalle-v">
              {lote.parcela || "\u2014"}
            </strong>
          </div>

          <div>
            <span className="dashboard-detalle-k">Medidas</span>
            <strong className="dashboard-detalle-v">
              {lote.largo && lote.ancho
                ? `${lote.largo} x ${lote.ancho} m`
                : lote.area || "\u2014"}
            </strong>
          </div>

          <div>
            <span className="dashboard-detalle-k">Precio de lista</span>
            <strong className="dashboard-detalle-v">
              {precioLista > 0 ? money(precioLista) : lote.price || "\u2014"}
            </strong>
          </div>

          <div className="dashboard-detalle-full">
            <span className="dashboard-detalle-k">Servicios</span>
            <strong className="dashboard-detalle-v">
              {lote.service || "Sin servicios"}
            </strong>
          </div>
        </div>

        <div className="dashboard-detalle-seccion">
          <h3 className="dashboard-detalle-titulo">Planes de pago</h3>
          <div className="dashboard-detalle-planes">
            {planesCalc.length > 0 ? (
              planesCalc.map((p) => (
                <div className="dashboard-detalle-plan" key={p.label}>
                  <span className="dashboard-detalle-k">{p.label}</span>
                  <strong className="dashboard-detalle-v">{p.valor}</strong>
                </div>
              ))
            ) : (
              <p className="dashboard-detalle-nota">
                No hay planes de pago cargados o el lote no tiene precio de
                lista.
              </p>
            )}
          </div>
        </div>

        {manzana && (
          <div className="dashboard-detalle-seccion">
            <h3 className="dashboard-detalle-titulo">Datos de la manzana</h3>
            <div className="dashboard-detalle-grid">
              <div>
                <span className="dashboard-detalle-k">Circunscripción</span>
                <strong className="dashboard-detalle-v">
                  {manzana.circunscripcion || "\u2014"}
                </strong>
              </div>
              <div>
                <span className="dashboard-detalle-k">Sección</span>
                <strong className="dashboard-detalle-v">
                  {manzana.seccion || "\u2014"}
                </strong>
              </div>
              <div>
                <span className="dashboard-detalle-k">Quinta/Chacra</span>
                <strong className="dashboard-detalle-v">
                  {manzana.quinta || "\u2014"}
                </strong>
              </div>
              <div>
                <span className="dashboard-detalle-k">Parcela manzana</span>
                <strong className="dashboard-detalle-v">
                  {manzana.parcela || "\u2014"}
                </strong>
              </div>
            </div>
          </div>
        )}

        {est === "Vendido" && (
          <div className="dashboard-detalle-seccion">
            <h3 className="dashboard-detalle-titulo">Datos del cliente</h3>
            {lote.comprador || lote.compradorDni ? (
              <div className="dashboard-detalle-grid">
                <div>
                  <span className="dashboard-detalle-k">Comprador</span>
                  <strong className="dashboard-detalle-v">
                    {lote.comprador || "\u2014"}
                  </strong>
                </div>
                <div>
                  <span className="dashboard-detalle-k">DNI</span>
                  <strong className="dashboard-detalle-v">
                    {lote.compradorDni || "\u2014"}
                  </strong>
                </div>
                <div>
                  <span className="dashboard-detalle-k">Teléfono 1</span>
                  <strong className="dashboard-detalle-v">
                    {lote.compradorTelefono1 || "\u2014"}
                  </strong>
                </div>
                {lote.compradorTelefono2 ? (
                  <div>
                    <span className="dashboard-detalle-k">Teléfono 2</span>
                    <strong className="dashboard-detalle-v">
                      {lote.compradorTelefono2}
                    </strong>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="dashboard-detalle-nota">
                Este lote figura como vendido pero todavía no tiene cargado
                el cliente comprador.
              </p>
            )}
          </div>
        )}

        <div className="dashboard-detalle-acciones">
          <Button type="button" variant="outline" onClick={onClose}>
            Cerrar
          </Button>
          {onGoToLotes && (
            <Button type="button" onClick={onGoToLotes}>
              Ir a Lotes
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}

export default LoteDetalleModal;
