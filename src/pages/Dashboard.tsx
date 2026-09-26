// @ts-nocheck
import { useRef, useState } from "react";
import {
  BarChart3,
  CircleDollarSign,
  ClipboardList,
  MapPinned,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { cn } from "../lib/utils.ts";
import Button from "../components/Button.tsx";
import StatCard from "../components/StatCard.tsx";
import "./Dashboard.css";

function Dashboard({ setView, manzanas }) {
  /*
   * =========================================
   * MANZANA SELECCIONADA
   * =========================================
   */

  const [manzanaSeleccionada, setManzanaSeleccionada] = useState("A");

  const manzanasRef = useRef<HTMLDivElement>(null);

  /*
   * =========================================
   * FECHA ACTUAL DINÁMICA
   * =========================================
   */
  const fechaActual = new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  // Capitalizamos la primera letra del día (ej: "miércoles" -> "Miércoles")
  const fechaFormateada =
    fechaActual.charAt(0).toUpperCase() + fechaActual.slice(1);

  /*
   * =========================================
   * CANTIDAD DE LOTES POR MANZANA
   * =========================================
   */

  const lotesPorManzana = {
    A: 27,
    B: 16,
    C: 30,
  };

  /*
   * =========================================
   * ESTADOS DE LOS LOTES
   *
   * Cada manzana tiene su propia distribución.
   *
   * A mantiene los estados originales.
   * B y C tienen otras combinaciones para
   * que representen loteos diferentes.
   * =========================================
   */

  const estadosPorManzana = {
    /*
     * MANZANA A
     * 27 lotes
     */
    A: [
      "Disponible",
      "Vendido",
      "Reservado",
      "Disponible",
      "Vendido",
      "Disponible",
      "Reservado",
      "Vendido",
      "Disponible",
      "Reservado",
      "Vendido",
      "Disponible",
      "Vendido",
      "Reservado",
      "Disponible",
      "Vendido",
      "Disponible",
      "Reservado",
      "Vendido",
      "Disponible",
      "Reservado",
      "Vendido",
      "Disponible",
      "Vendido",
      "Reservado",
      "Disponible",
      "Vendido",
    ],

    /*
     * MANZANA B
     * 16 lotes
     *
     * Distribución diferente.
     */
    B: [
      "Vendido",
      "Disponible",
      "Disponible",
      "Reservado",
      "Vendido",
      "Reservado",
      "Disponible",
      "Vendido",
      "Vendido",
      "Disponible",
      "Reservado",
      "Disponible",
      "Vendido",
      "Disponible",
      "Reservado",
      "Vendido",
    ],

    /*
     * MANZANA C
     * 30 lotes
     *
     * Distribución diferente a A y B.
     */
    C: [
      "Reservado",
      "Disponible",
      "Vendido",
      "Vendido",
      "Disponible",
      "Reservado",
      "Disponible",
      "Disponible",
      "Vendido",
      "Reservado",
      "Disponible",
      "Vendido",
      "Reservado",
      "Vendido",
      "Disponible",
      "Disponible",
      "Reservado",
      "Vendido",
      "Disponible",
      "Reservado",
      "Vendido",
      "Disponible",
      "Vendido",
      "Reservado",
      "Disponible",
      "Vendido",
      "Reservado",
      "Disponible",
      "Vendido",
      "Disponible",
    ],
  };

  /*
   * =========================================
   * MOVER CARRUSEL
   *
   * Las flechas solamente afectan al
   * carrusel de manzanas.
   * =========================================
   */

  const moverManzanas = (direccion) => {
    if (!manzanasRef.current) return;

    const container = manzanasRef.current;

    const tarjeta = container.querySelector(".dashboard-manzana-button");

    const anchoTarjeta = tarjeta?.getBoundingClientRect().width ?? 180;

    const estilos = window.getComputedStyle(container);

    const gap = parseFloat(estilos.columnGap || estilos.gap) || 12;

    container.scrollBy({
      left: direccion * (anchoTarjeta + gap),
      behavior: "smooth",
    });
  };

  /*
   * =========================================
   * SELECCIONAR MANZANA
   * =========================================
   */

  const seleccionarManzana = (block) => {
    setManzanaSeleccionada(block);
  };

  /*
   * =========================================
   * CLASE DEL LOTE SEGÚN ESTADO
   * =========================================
   */

  const getLoteClass = (estado) => {
    if (estado === "Disponible") {
      return "dashboard-lote dashboard-lote-disponible";
    }

    if (estado === "Reservado") {
      return "dashboard-lote dashboard-lote-reservado";
    }

    if (estado === "Vendido") {
      return "dashboard-lote dashboard-lote-vendido";
    }

    return "dashboard-lote";
  };

  /*
   * =========================================
   * CANTIDAD DE LOTES DE LA MANZANA ACTUAL
   * =========================================
   */

  const cantidadLotes = lotesPorManzana[manzanaSeleccionada] ?? 0;

  /*
   * =========================================
   * ESTADOS DE LA MANZANA ACTUAL
   * =========================================
   */

  const estadosActuales = estadosPorManzana[manzanaSeleccionada] ?? [];

  /*
   * =========================================
   * GENERAR LOTES DE LA MANZANA
   *
   * Cada lote recibe:
   *
   * 01
   * 02
   * 03
   * ...
   *
   * y su estado correspondiente.
   * =========================================
   */

  const lotesSeleccionados = Array.from(
    { length: cantidadLotes },
    (_, index) => {
      return {
        numero: String(index + 1).padStart(2, "0"),

        estado: estadosActuales[index] ?? "Disponible",
      };
    },
  );

  return (
    <div className="dashboard-container">
      {/* =========================================
          ENCABEZADO
      ========================================= */}

      <div>
        <p className="dashboard-element-4">{fechaFormateada}</p>

        <h1 className="dashboard-element-5">¡Bienvenido, Guillermo!</h1>

        <p className="dashboard-element-6">
          Acá tenés el pulso general de tu loteo.
        </p>
      </div>

      {/* =========================================
          ESTADÍSTICAS
      ========================================= */}

      <div className="dashboard-element-7">
        <StatCard
          label="Lotes disponibles"
          value="42"
          detail="De 96 lotes totales"
          icon={MapPinned}
        />

        <StatCard
          label="Lotes reservados"
          value="17"
          detail="+2 este mes"
          icon={ClipboardList}
          tone="gold"
        />

        <StatCard
          label="Lotes vendidos"
          value="31"
          detail="+4 este mes"
          icon={CircleDollarSign}
        />

        <StatCard
          label="Cobranza del mes"
          value="$8,4M"
          detail="82% del objetivo mensual"
          icon={BarChart3}
          tone="dark"
        />
      </div>

      {/* =========================================
          LOTES POR MANZANA
      ========================================= */}

      <div className="dashboard-element-8">
        <div className="dashboard-element-9">
          {/* =========================================
              HEADER
          ========================================= */}

          <div className="dashboard-element-10">
            <div>
              <h2 className="dashboard-element-11">Lotes por manzana</h2>

              <p className="dashboard-element-12">
                Distribución actual del proyecto
              </p>
            </div>

            <Button variant="ghost" onClick={() => setView("lotes")}>
              Ver lotes →
            </Button>
          </div>

          {/* =========================================
              REFERENCIAS
          ========================================= */}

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

          {/* =========================================
              CARRUSEL DE MANZANAS
          ========================================= */}

          <div className="dashboard-manzanas-wrapper">
            {/* FLECHA IZQUIERDA */}

            <button
              type="button"
              className="dashboard-manzanas-arrow dashboard-manzanas-arrow-left"
              onClick={() => moverManzanas(-1)}
              aria-label="Manzana anterior"
            >
              <ChevronLeft size={17} />
            </button>

            {/* CARRUSEL */}

            <div ref={manzanasRef} className="dashboard-manzanas-carousel">
              {manzanas.map((manzana) => {
                const block = manzana.name.replace("Manzana ", "");

                const cantidad = lotesPorManzana[block] ?? 0;

                return (
                  <button
                    key={block}
                    type="button"
                    onClick={() => seleccionarManzana(block)}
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

            {/* FLECHA DERECHA */}

            <button
              type="button"
              className="dashboard-manzanas-arrow dashboard-manzanas-arrow-right"
              onClick={() => moverManzanas(1)}
              aria-label="Siguiente manzana"
            >
              <ChevronRight size={17} />
            </button>
          </div>

          {/* =========================================
              LOTES DE LA MANZANA SELECCIONADA
          ========================================= */}

          <div className="dashboard-lotes-selected">
            {/* HEADER DE LOTES */}

            <div className="dashboard-lotes-selected-header">
              <div>
                <span>Lotes de</span>

                <strong>Manzana {manzanaSeleccionada}</strong>
              </div>

              <span>{cantidadLotes} lotes</span>
            </div>

            {/* =========================================
                GRID DE LOTES
            ========================================= */}

            <div className="dashboard-element-25">
              {lotesSeleccionados.map((lote) => (
                <button
                  key={`${manzanaSeleccionada}-${lote.numero}`}
                  type="button"
                  onClick={() => setView("lotes")}
                  className={getLoteClass(lote.estado)}
                >
                  <span className="dashboard-lote-label">Lote</span>

                  <strong className="dashboard-lote-number">
                    {lote.numero}
                  </strong>

                  <span className="dashboard-lote-status">{lote.estado}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
