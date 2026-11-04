// @ts-nocheck
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  CircleDollarSign,
  ClipboardList,
  MapPinned,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { cn } from "../lib/utils.ts";
import * as api from "../lib/api.ts";
import Button from "../components/Button.tsx";
import StatCard from "../components/StatCard.tsx";
import Modal from "../components/Modal.tsx";
import LoteDetalleModal from "../components/LoteDetalleModal.tsx";
import "./Dashboard.css";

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

// Normaliza un texto para comparar loteos sin distinguir mayúsculas.
const normalize = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase();

// Normaliza la letra de manzana (quita el prefijo "Manzana ").
const blockOf = (name) =>
  String(name ?? "")
    .trim()
    .replace(/^manzana\s+/i, "")
    .trim();

// "Libre" -> "Disponible" para mostrar; el resto queda igual.
const estadoLabel = (status) => {
  const s = String(status || "").trim().toLowerCase();

  if (s === "libre" || s === "disponible") return "Disponible";
  if (s === "reservado") return "Reservado";
  if (s === "vendido") return "Vendido";

  return "Disponible";
};

function Dashboard({
  setView,
  user,
  manzanas: manzanasAll = [],
  lots: lotsAll = [],
  loteos = [],
}) {
  const manzanasRef = useRef<HTMLDivElement>(null);

  // Lote abierto en el modal de detalle.
  const [loteDetalle, setLoteDetalle] = useState(null);

  // Planes de pago cargados en la base (contado / 24 / 60 / 120 / etc.).
  const [planes, setPlanes] = useState([]);
  useEffect(() => {
    let cancel = false;
    (async () => {
      try {
        const data = await api.getPlanes();
        if (!cancel) setPlanes((data || []).map(api.mapPlan));
      } catch {
        if (!cancel) setPlanes([]);
      }
    })();
    return () => {
      cancel = true;
    };
  }, []);

  // Selector LOCAL e independiente del Resumen General.
  // Por defecto "Todos los loteos" (cadena vacía).
  const [localLoteo, setLocalLoteo] = useState("");

  // Manzanas y lotes según el loteo elegido en ESTE selector local.
  const manzanas = useMemo(() => {
    if (!localLoteo) return manzanasAll;
    return manzanasAll.filter(
      (m) => normalize(m.loteo) === normalize(localLoteo),
    );
  }, [manzanasAll, localLoteo]);

  const lots = useMemo(() => {
    if (!localLoteo) return lotsAll;
    return lotsAll.filter(
      (l) => normalize(l.loteo) === normalize(localLoteo),
    );
  }, [lotsAll, localLoteo]);

  /*
   * =========================================
   * FECHA ACTUAL
   * =========================================
   */
  const fechaActual = new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  const fechaFormateada =
    fechaActual.charAt(0).toUpperCase() + fechaActual.slice(1);

  /*
   * =========================================
   * LOTES AGRUPADOS POR MANZANA
   * =========================================
   */
  const lotesPorBlock = useMemo(() => {
    const map = {};

    for (const l of lots) {
      const b = String(l.block || "").trim();

      if (!map[b]) map[b] = [];

      map[b].push(l);
    }

    // Ordenamos por código de lote dentro de cada manzana.
    for (const b of Object.keys(map)) {
      map[b].sort((a, c) =>
        String(a.id).localeCompare(String(c.id), "es", {
          numeric: true,
        }),
      );
    }

    return map;
  }, [lots]);

  /*
   * =========================================
   * MANZANA SELECCIONADA
   * =========================================
   */
  const bloquesDisponibles = useMemo(
    () => manzanas.map((m) => blockOf(m.name)),
    [manzanas],
  );

  const [manzanaSeleccionada, setManzanaSeleccionada] = useState("");

  // Si cambia el loteo o la lista de manzanas,
  // seleccionamos la primera manzana válida.
  useEffect(() => {
    if (
      bloquesDisponibles.length > 0 &&
      !bloquesDisponibles.includes(manzanaSeleccionada)
    ) {
      setManzanaSeleccionada(bloquesDisponibles[0]);
    }

    if (
      bloquesDisponibles.length === 0 &&
      manzanaSeleccionada !== ""
    ) {
      setManzanaSeleccionada("");
    }
  }, [bloquesDisponibles, manzanaSeleccionada]);

  /*
   * =========================================
   * ESTADÍSTICAS
   * =========================================
   */
  const stats = useMemo(() => {
    let disp = 0;
    let res = 0;
    let vend = 0;

    for (const l of lots) {
      const e = estadoLabel(l.status);

      if (e === "Disponible") disp++;
      else if (e === "Reservado") res++;
      else if (e === "Vendido") vend++;
    }

    return {
      disp,
      res,
      vend,
      total: lots.length,
    };
  }, [lots]);

  /*
   * =========================================
   * CARRUSEL DE MANZANAS
   * =========================================
   */
  const moverManzanas = (direccion) => {
    if (!manzanasRef.current) return;

    const container = manzanasRef.current;
    const tarjeta = container.querySelector(
      ".dashboard-manzana-button",
    );

    const anchoTarjeta =
      tarjeta?.getBoundingClientRect().width ?? 180;

    const estilos = window.getComputedStyle(container);
    const gap =
      parseFloat(estilos.columnGap || estilos.gap) || 12;

    container.scrollBy({
      left: direccion * (anchoTarjeta + gap),
      behavior: "smooth",
    });
  };

  /*
   * =========================================
   * CLASE DEL LOTE SEGÚN ESTADO
   * =========================================
   */
  const getLoteClass = (status) => {
    const e = estadoLabel(status);

    if (e === "Disponible") {
      return "dashboard-lote dashboard-lote-disponible";
    }

    if (e === "Reservado") {
      return "dashboard-lote dashboard-lote-reservado";
    }

    if (e === "Vendido") {
      return "dashboard-lote dashboard-lote-vendido";
    }

    return "dashboard-lote";
  };

  // Lotes de la manzana seleccionada.
  const lotesSeleccionados =
    lotesPorBlock[manzanaSeleccionada] ?? [];

  const cantidadLotes = lotesSeleccionados.length;

  // Manzana actual para el modal.
  const manzanaActual = useMemo(
    () =>
      manzanas.find(
        (m) => blockOf(m.name) === manzanaSeleccionada,
      ) || null,
    [manzanas, manzanaSeleccionada],
  );

  // Manzana del lote abierto en el modal.
  const manzanaDelLote = useMemo(() => {
    if (!loteDetalle) return null;

    return (
      manzanas.find(
        (m) => blockOf(m.name) === String(loteDetalle.block),
      ) || manzanaActual
    );
  }, [loteDetalle, manzanas, manzanaActual]);

  return (
    <div className="dashboard-container">
      {/* ENCABEZADO */}
      <div>
        <p className="dashboard-element-4">
          {fechaFormateada}
        </p>

        <h1 className="dashboard-element-5">
          ¡Bienvenido, {user?.nombre?.trim() || "usuario"}!
        </h1>

        {/* SELECTOR DE LOTEO (local e independiente) */}
        {loteos.length > 0 && (
          <label className="dashboard-loteo-selector">
            <span className="dashboard-loteo-selector-label">
              Seleccionar loteo
            </span>

            <select
              value={localLoteo}
              onChange={(e) => setLocalLoteo(e.target.value)}
              className="dashboard-loteo-selector-input"
            >
              <option value="">Todos los loteos</option>
              {loteos.map((loteo) => (
                <option key={loteo} value={loteo}>
                  {loteo}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {/* ESTADÍSTICAS */}
      <div className="dashboard-element-7">
        <StatCard
          label="Lotes disponibles"
          value={String(stats.disp)}
          detail={`De ${stats.total} lotes totales`}
          icon={MapPinned}
        />

        <StatCard
          label="Lotes reservados"
          value={String(stats.res)}
          detail={
            localLoteo ? `Loteo ${localLoteo}` : "Todos los loteos"
          }
          icon={ClipboardList}
          tone="gold"
        />

        <StatCard
          label="Lotes vendidos"
          value={String(stats.vend)}
          detail={
            localLoteo ? `Loteo ${localLoteo}` : "Todos los loteos"
          }
          icon={CircleDollarSign}
        />

        <StatCard
          label="Lotes totales"
          value={String(stats.total)}
          detail={
            localLoteo
              ? `Loteo ${localLoteo}`
              : "Todos los loteos"
          }
          icon={BarChart3}
          tone="dark"
        />
      </div>

      {/* LOTES POR MANZANA
          Solo se muestra cuando hay un loteo específico seleccionado.
          Con "Todos los loteos" esta sección queda oculta. */}
      {localLoteo ? (
      <div className="dashboard-element-8">
        <div className="dashboard-element-9">
          <div className="dashboard-element-10">
            <div>
              <h2 className="dashboard-element-11">
                Lotes por manzana
              </h2>

              <p className="dashboard-element-12">
                Distribución actual del proyecto
              </p>
            </div>

            <Button
              variant="ghost"
              onClick={() => setView("lotes")}
            >
              Ver lotes →
            </Button>
          </div>

          {/* REFERENCIAS */}
          <div className="dashboard-element-13">
            <span className="dashboard-element-14">
              <i className="dashboard-element-15" />
              Disponible
            </span>

            <span className="dashboard-element-16">
              <i className="dashboard-element-17" />
              Reservado
            </span>

            <span className="dashboard-element-18">
              <i className="dashboard-element-19" />
              Vendido
            </span>
          </div>

          {/* CARRUSEL DE MANZANAS */}
          {manzanas.length === 0 ? (
            <p className="dashboard-empty">
              Este loteo todavía no tiene manzanas cargadas.
            </p>
          ) : (
            <div className="dashboard-manzanas-wrapper">
              <button
                type="button"
                className="dashboard-manzanas-arrow dashboard-manzanas-arrow-left"
                onClick={() => moverManzanas(-1)}
                aria-label="Manzana anterior"
              >
                <ChevronLeft size={17} />
              </button>

              <div
                ref={manzanasRef}
                className="dashboard-manzanas-carousel"
              >
                {manzanas.map((manzana) => {
                  const block = blockOf(manzana.name);

                  const cantidad = (
                    lotesPorBlock[block] ?? []
                  ).length;

                  return (
                    <button
                      key={block}
                      type="button"
                      onClick={() =>
                        setManzanaSeleccionada(block)
                      }
                      className={cn(
                        "dashboard-manzana-button",
                        manzanaSeleccionada === block &&
                          "dashboard-manzana-button-active",
                      )}
                    >
                      <span>Manzana</span>
                      <strong>{block}</strong>
                      <small>{cantidad} lotes</small>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                className="dashboard-manzanas-arrow dashboard-manzanas-arrow-right"
                onClick={() => moverManzanas(1)}
                aria-label="Siguiente manzana"
              >
                <ChevronRight size={17} />
              </button>
            </div>
          )}

          {/* LOTES DE LA MANZANA SELECCIONADA */}
          <div className="dashboard-lotes-selected">
            <div className="dashboard-lotes-selected-header">
              <div>
                <span>Lotes de</span>

                <strong>
                  Manzana {manzanaSeleccionada || "—"}
                </strong>
              </div>

              <span>{cantidadLotes} lotes</span>
            </div>

            {cantidadLotes === 0 ? (
              <p className="dashboard-empty">
                No hay lotes cargados en esta manzana.
              </p>
            ) : (
              <div className="dashboard-element-25">
                {lotesSeleccionados.map((lote) => {
                  const vendido =
                    estadoLabel(lote.status) === "Vendido";

                  return (
                    <button
                      key={`${manzanaSeleccionada}-${lote.id}`}
                      type="button"
                      onClick={() => setLoteDetalle(lote)}
                      className={getLoteClass(lote.status)}
                      title={
                        vendido && lote.comprador
                          ? `Vendido a ${lote.comprador}`
                          : lote.id
                      }
                    >
                      <span className="dashboard-lote-label">
                        Lote
                      </span>

                      <strong className="dashboard-lote-number">
                        {lote.id}
                      </strong>

                      <span className="dashboard-lote-status">
                        {estadoLabel(lote.status)}
                      </span>

                      {vendido && lote.comprador ? (
                        <span className="dashboard-lote-comprador">
                          {lote.comprador}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
      ) : null}

      {/* MODAL DE DETALLE DEL LOTE (componente compartido con Lotes) */}
      {loteDetalle && (
        <LoteDetalleModal
          lote={loteDetalle}
          planes={planes}
          manzana={manzanaDelLote}
          loteoName={localLoteo}
          onClose={() => setLoteDetalle(null)}
          onGoToLotes={() => setView("lotes")}
        />
      )}
    </div>
  );
}

export default Dashboard;
