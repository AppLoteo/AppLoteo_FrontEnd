// @ts-nocheck
import Modal from "./Modal.tsx";
import Button from "./Button.tsx";
import { cn } from "../lib/utils.ts";
import "../pages/Dashboard.css";

// Formatea un número como moneda USD.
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
  const s = String(status || "")
    .trim()
    .toLowerCase();

  if (s === "libre" || s === "disponible") return "Disponible";
  if (s === "reservado") return "Reservado";
  if (s === "vendido") return "Vendido";

  return "Disponible";
};

// Construye los planes de pago.

export const buildPlanes = (precioLista, planes = [], lote = null) => {
  const base = Number(precioLista || 0);

  if (base <= 0) return [];

  // Si existen planes configurados en el sistema,
  // utilizamos esos planes.
  if (Array.isArray(planes) && planes.length > 0) {
    return planes.map((p) => {
      const cuotas = Number(p.cantidadCuotas || 0);
      const interes = Number(p.interes || 0);
      const bonif = Number(p.bonificaciones || 0);

      const baseConBonif =
        bonif > 0 ? Math.round(base * (1 - bonif / 100)) : base;

      const bonifTxt = bonif > 0 ? ` · bonif. ${bonif}%` : "";

      if (cuotas <= 0) {
        return {
          label: p.nombre,
          valor: `${money(baseConBonif)} contado${bonifTxt}`,
        };
      }

      const total =
        interes > 0
          ? Math.round(baseConBonif * (1 + interes / 100))
          : baseConBonif;

      const cuota = Math.round(total / cuotas);

      const interesTxt = interes > 0 ? `interés ${interes}%` : "sin interés";

      return {
        label: p.nombre,
        valor: `${cuotas} cuotas de ${money(cuota)} - total ${money(total)} (${interesTxt})${bonifTxt}`,
      };
    });
  }

  // Si no hay planes configurados, usamos los intereses
  // cargados directamente en el lote.

  const linea = (label, cuotas, interes) => {
    if (interes == null || interes === "") {
      return {
        label,
        valor: "No informado",
      };
    }

    const i = Number(interes);

    if (!Number.isFinite(i) || i < 0) {
      return {
        label,
        valor: "No informado",
      };
    }

    const total = Math.round(base * (1 + i / 100));
    const cuota = cuotas > 0 ? Math.round(total / cuotas) : 0;

    const interesTxt = i > 0 ? `interés ${i}%` : "sin interés";

    return {
      label,
      valor:
        cuotas > 0
          ? `${cuotas} cuotas de ${money(cuota)} - total ${money(total)} (${interesTxt})`
          : `${money(total)} (${interesTxt})`,
    };
  };

  return [
    {
      label: "Precio contado",
      valor: money(base),
    },
    linea("Plan 24 cuotas", 24, lote?.interes24),
    linea("Plan 24 cuotas + cancelación", 24, lote?.interes24Cancelacion),
    linea("Plan 60 cuotas", 60, lote?.interes60),
    linea("Plan 120 cuotas", 120, lote?.interes120),

    ...(String(lote?.planOtroNombre || "").trim()
      ? [linea(lote.planOtroNombre.trim(), 0, lote?.interesOtro)]
      : []),
  ];
};

function LoteDetalleModal({
  lote,
  planes = [],
  manzana = null,
  loteoName = "",
  onClose,
  onGoToLotes = null,
}) {
  if (!lote) return null;

  const precioLista = Number(lote.precioListaNumber ?? lote.precioNumber ?? 0);

  const planesCalc = buildPlanes(precioLista, planes);
  const est = estadoLabel(lote.status);

  // Datos de las calles.
  const callePrincipal = lote.calle_1 ?? lote.direccion ?? null;

  const entreCalle1 = lote.calle_2 ?? lote.entre_calle_1 ?? null;

  const entreCalle2 = lote.calle_3 ?? lote.entre_calle_2 ?? null;

  // Datos de contacto del comprador.
  const telefono1 = lote.compradorTelefono1 ?? lote.comprador?.telefono ?? null;

  const telefono2 =
    lote.compradorTelefono2 ??
    lote.comprador?.telefono2 ??
    lote.telefono2 ??
    null;

  return (
    <Modal title={`Lote ${lote.id}`} onClose={onClose}>
      <div className="dashboard-detalle">
        {/* ESTADO */}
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

        {/* DATOS DEL LOTE */}
        <div className="dashboard-detalle-grid">
          <div>
            <span className="dashboard-detalle-k">Loteo</span>
            <strong className="dashboard-detalle-v">
              {lote.loteo || loteoName || "-"}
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
              {lote.parcela || "-"}
            </strong>
          </div>

          <div>
            <span className="dashboard-detalle-k">Medidas</span>
            <strong className="dashboard-detalle-v">
              {lote.largo && lote.ancho
                ? `${lote.largo} x ${lote.ancho} m`
                : lote.area || "-"}
            </strong>
          </div>

          <div>
            <span className="dashboard-detalle-k">Precio de lista</span>
            <strong className="dashboard-detalle-v">
              {precioLista > 0 ? money(precioLista) : lote.price || "-"}
            </strong>
          </div>

          <div className="dashboard-detalle-full">
            <span className="dashboard-detalle-k">Servicios</span>
            <strong className="dashboard-detalle-v">
              {lote.service || "Sin servicios"}
            </strong>
          </div>
        </div>

        {/* UBICACIÓN DEL LOTE */}
        {/* UBICACIÓN DEL LOTE */}
        <div className="dashboard-detalle-seccion">
          <h3 className="dashboard-detalle-titulo">Ubicación del lote</h3>

          <div className="dashboard-detalle-grid">
            <div>
              <span className="dashboard-detalle-k">Calle principal</span>
              <strong className="dashboard-detalle-v">
                {callePrincipal || "-"}
              </strong>
            </div>

            <div>
              <span className="dashboard-detalle-k">
                {entreCalle2 ? "Entre" : "Esquina"}
              </span>
              <strong className="dashboard-detalle-v">
                {entreCalle1 || "-"}
                {entreCalle2 && (
                  <>
                    {" y "}
                    {entreCalle2}
                  </>
                )}
              </strong>
            </div>
          </div>
        </div>

        {/* PLANES DE PAGO */}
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

        {/* DATOS DE LA MANZANA */}
        {manzana && (
          <div className="dashboard-detalle-seccion">
            <h3 className="dashboard-detalle-titulo">Datos de la manzana</h3>

            <div className="dashboard-detalle-grid">
              <div>
                <span className="dashboard-detalle-k">Circunscripción</span>
                <strong className="dashboard-detalle-v">
                  {manzana.circunscripcion || "-"}
                </strong>
              </div>

              <div>
                <span className="dashboard-detalle-k">Sección</span>
                <strong className="dashboard-detalle-v">
                  {manzana.seccion || "-"}
                </strong>
              </div>

              <div>
                <span className="dashboard-detalle-k">Quinta/Chacra</span>
                <strong className="dashboard-detalle-v">
                  {manzana.quinta || "-"}
                </strong>
              </div>

              <div>
                <span className="dashboard-detalle-k">Parcela manzana</span>
                <strong className="dashboard-detalle-v">
                  {manzana.parcela || "-"}
                </strong>
              </div>
            </div>
          </div>
        )}

        {/* DATOS DEL CLIENTE */}
        {est === "Vendido" && (
          <div className="dashboard-detalle-seccion">
            <h3 className="dashboard-detalle-titulo">Datos del cliente</h3>

            {lote.comprador || lote.compradorDni ? (
              <div className="dashboard-detalle-grid">
                <div>
                  <span className="dashboard-detalle-k">Comprador</span>
                  <strong className="dashboard-detalle-v">
                    {lote.comprador || "-"}
                  </strong>
                </div>

                <div>
                  <span className="dashboard-detalle-k">DNI</span>
                  <strong className="dashboard-detalle-v">
                    {lote.compradorDni || "-"}
                  </strong>
                </div>

                <div>
                  <span className="dashboard-detalle-k">Teléfono 1</span>
                  <strong className="dashboard-detalle-v">
                    {telefono1 || "-"}
                  </strong>
                </div>

                <div>
                  <span className="dashboard-detalle-k">Teléfono 2</span>
                  <strong className="dashboard-detalle-v">
                    {telefono2 || "-"}
                  </strong>
                </div>
              </div>
            ) : (
              <p className="dashboard-detalle-nota">
                Este lote figura como vendido pero todavía no tiene cargado el
                cliente comprador.
              </p>
            )}
          </div>
        )}

        {/* ACCIONES */}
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
