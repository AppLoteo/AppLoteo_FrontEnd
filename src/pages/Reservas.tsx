import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Eye, Pencil, Plus, Trash2 } from "lucide-react";

import Button from "../components/Button.tsx";
import ConfirmCancelModal from "../components/ConfirmCancelModal.tsx";
import PageHeading from "../components/PageHeading.tsx";
import ReservaDetalleModal from "../components/ReservaDetalleModal.tsx";
import ReservaFormModal from "../components/ReservaFormModal.tsx";
import SelectField from "../components/SelectField.tsx";
import * as api from "../lib/api.ts";
import { canCreateReserva, canModifyReserva } from "../lib/roles.ts";
import {
  ESTADO_LABEL,
  ESTADO_OPTIONS,
  filtrarReservas,
  money,
  normalizeText,
} from "../lib/reservas.ts";
import type {
  ClienteItem,
  LoteItem,
  PlanPagoItem,
  ReservaItem,
} from "../lib/reservas.ts";
import "./Reservas.css";

const PAGE_SIZE = 10;

interface ReservasProps {
  onReloadLots?: () => void;
  onVender?: (reserva: ReservaItem) => void;
  role?: string;
}

function Reservas({ onReloadLots, onVender, role }: ReservasProps) {
  const userRole = role ?? api.getStoredUser()?.role ?? "";
  const puedeCrear = canCreateReserva(userRole);
  const puedeModificar = canModifyReserva(userRole);

  const [reservas, setReservas] = useState<ReservaItem[]>([]);
  const [clientes, setClientes] = useState<ClienteItem[]>([]);
  const [lotes, setLotes] = useState<LoteItem[]>([]);
  const [planes, setPlanes] = useState<PlanPagoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");

  const [filtroDni, setFiltroDni] = useState("");
  const [filtroCliente, setFiltroCliente] = useState("");
  const [filtroLote, setFiltroLote] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("");
  const [page, setPage] = useState(1);

  const [formAbierta, setFormAbierta] = useState(false);
  const [reservaEditar, setReservaEditar] = useState<ReservaItem | null>(null);
  const [reservaDetalle, setReservaDetalle] = useState<ReservaItem | null>(null);
  const [reservaCancelar, setReservaCancelar] = useState<ReservaItem | null>(null);

  const cargarTodo = async () => {
    const [reservasRaw, usuarios, lotesRaw, planesRaw] = await Promise.all([
      api.getReservas(),
      api.getUsuarios(),
      api.getLotes({}),
      api.getPlanes(),
    ]);
    setReservas(reservasRaw.map(api.mapReserva));
    setClientes(
      usuarios
        .map(api.mapUsuario)
        .filter((u: any) => api.esRolCliente(u.role)) as ClienteItem[],
    );
    setLotes(lotesRaw.map(api.mapLote) as LoteItem[]);
    setPlanes(planesRaw.map(api.mapPlan) as PlanPagoItem[]);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await cargarTodo();
      } catch (e: any) {
        if (!cancelled)
          setError(e?.message || "No se pudieron cargar los datos.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const filtros = useMemo(
    () => ({
      dni: filtroDni,
      cliente: filtroCliente,
      lote: filtroLote,
      estado: filtroEstado,
    }),
    [filtroDni, filtroCliente, filtroLote, filtroEstado],
  );

  useEffect(() => {
    setPage(1);
  }, [filtroDni, filtroCliente, filtroLote, filtroEstado]);

  const filtradas = useMemo(
    () => filtrarReservas(reservas, filtros),
    [reservas, filtros],
  );
  const totalPages = Math.max(1, Math.ceil(filtradas.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visibles = filtradas.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const limpiarFiltros = () => {
    setFiltroDni("");
    setFiltroCliente("");
    setFiltroLote("");
    setFiltroEstado("");
  };

  const recargar = async () => {
    await cargarTodo();
    if (typeof onReloadLots === "function") onReloadLots();
  };

  const abrirCrear = () => {
    setError("");
    setOk("");
    setReservaEditar(null);
    setFormAbierta(true);
  };

  const abrirModificar = (reserva: ReservaItem) => {
    if (reserva.estado === "CANCELADA" || reserva.estado === "CONVERTIDA" || reserva.estado === "VENCIDA") return;
    setError("");
    setOk("");
    setReservaEditar(reserva);
    setFormAbierta(true);
  };

  const alGuardar = async () => {
    setFormAbierta(false);
    setReservaEditar(null);
    setOk(
      reservaEditar
        ? "La reserva se modificó correctamente."
        : "La reserva se registró correctamente.",
    );
    await recargar();
  };

  const cancelar = async (reserva: ReservaItem) => {
    setError("");
    setOk("");
    setReservaCancelar(null);
    try {
      await api.cancelarReserva(reserva.id);
      setOk("La reserva se canceló. El lote volvió a estar disponible.");
      await recargar();
    } catch (e: any) {
      setError(e?.message || "No se pudo cancelar la reserva.");
    }
  };

  const renderAccionesReserva = (r: ReservaItem) => (
    <div className="reservas-row-actions">
      <Button
        type="button"
        variant="ghost"
        className="reservas-action-icon"
        title="Ver datos de la reserva"
        aria-label="Ver datos de la reserva"
        onClick={(event) => {
          event.stopPropagation();
          setReservaDetalle(r);
        }}
      >
        <Eye className="reservas-icon" />
      </Button>
      {puedeModificar && r.estado !== "CANCELADA" && r.estado !== "CONVERTIDA" ? (
        <Button
          type="button"
          variant="ghost"
          className="reservas-action-icon"
          title={r.estado === "VENCIDA" ? "La reserva está vencida y no se puede modificar" : "Modificar reserva"}
          aria-label="Modificar reserva"
          disabled={r.estado === "VENCIDA"}
          onClick={(event) => {
            event.stopPropagation();
            if (r.estado === "VENCIDA") return;
            abrirModificar(r);
          }}
        >
          <Pencil className="reservas-icon" />
        </Button>
      ) : null}
      {(r.estado === "ACTIVA" || r.estado === "VENCIDA") && puedeCrear ? (
        <Button
          type="button"
          variant="ghost"
          className="reservas-action-icon reservas-action-icon-danger"
          title="Cancelar reserva"
          aria-label="Cancelar reserva"
          onClick={(event) => {
            event.stopPropagation();
            setReservaCancelar(r);
          }}
        >
          <Trash2 className="reservas-icon" />
        </Button>
      ) : null}
      {(r.estado === "ACTIVA" || r.estado === "VENCIDA") &&
      puedeCrear &&
      onVender ? (
        <Button
          type="button"
          variant="outline"
          className="reservas-action-vender"
          title={r.estado === "VENCIDA" ? "La reserva está vencida: renovala o cancelala antes de vender" : "Vender el lote reservado"}
          disabled={r.estado === "VENCIDA"}
          onClick={(event) => {
            event.stopPropagation();
            if (r.estado === "VENCIDA") return;
            onVender(r);
          }}
        >
          {r.estado === "VENCIDA" ? "Vencida" : "Vender"}
        </Button>
      ) : null}
    </div>
  );

  return (
    <section className="reservas-page">
      <PageHeading
        eyebrow="Gestión de lotes"
        title="Reservas"
        description="Consultá el historial de reservas, registrá nuevas reservas y gestioná su estado desde un único lugar."
        action={
          puedeCrear ? (
            <Button type="button" onClick={abrirCrear}>
              <Plus className="reservas-icon" /> Crear reserva
            </Button>
          ) : null
        }
      />

      {error ? (
        <div className="reservas-alert reservas-alert-error" role="alert">
          {error}
        </div>
      ) : null}
      {ok ? <div className="reservas-alert reservas-alert-ok">{ok}</div> : null}

      <div className="reservas-card">
        <div className="reservas-list-header">
          <h2 className="reservas-card-title">
            <CalendarClock className="reservas-icon" /> Historial de reservas
          </h2>
          <span className="reservas-count">{filtradas.length} resultado(s)</span>
        </div>

        <div className="reservas-filters">
          <label className="reservas-filter">
            <span>DNI del cliente</span>
            <input
              type="text"
              inputMode="numeric"
              maxLength={8}
              placeholder="Sin puntos"
              value={filtroDni}
              onChange={(event) =>
                setFiltroDni(event.target.value.replace(/\D/g, ""))
              }
            />
          </label>
          <label className="reservas-filter">
            <span>Nombre del cliente</span>
            <input
              type="text"
              placeholder="Nombre y apellido"
              value={filtroCliente}
              onChange={(event) => setFiltroCliente(event.target.value)}
            />
          </label>
          <label className="reservas-filter">
            <span>Nombre del lote</span>
            <input
              type="text"
              placeholder="Lote, manzana o loteo"
              value={filtroLote}
              onChange={(event) => setFiltroLote(event.target.value)}
            />
          </label>
          <SelectField
            label="Estado de la reserva"
            options={ESTADO_OPTIONS}
            value={filtroEstado}
            onChange={(event) => setFiltroEstado(event.target.value)}
          />
          <Button type="button" variant="outline" onClick={limpiarFiltros}>
            Limpiar filtros
          </Button>
        </div>

        {loading ? (
          <p className="reservas-empty">Cargando reservas...</p>
        ) : visibles.length === 0 ? (
          <p className="reservas-empty">
            No se encontraron reservas con los filtros seleccionados.
          </p>
        ) : (
          <>
            <div className="reservas-cards">
              {visibles.map((r) => (
                <article
                  key={r.id}
                  className="reservas-card-item"
                  onClick={() => setReservaDetalle(r)}
                >
                  <header className="reservas-card-head">
                    <div>
                      <strong>{r.clienteNombre}</strong>
                      <span className="reservas-sub">DNI {r.clienteDni}</span>
                    </div>

                    <span
                      className={`reservas-badge reservas-badge-${normalizeText(
                        r.estado,
                      )}`}
                    >
                      {ESTADO_LABEL[r.estado] ?? r.estado}
                    </span>
                  </header>

                  <p className="reservas-card-lote">
                    <strong>{r.loteNombre}</strong> · Mz {r.manzanaNombre} ·{" "}
                    {r.loteoNombre}
                  </p>

                  <dl className="reservas-card-data">
                    <div>
                      <dt>Importe</dt>
                      <dd>{money(r.monto)}</dd>
                    </div>

                    <div>
                      <dt>Vencimiento</dt>
                      <dd>{r.vencimiento || "Sin vencimiento"}</dd>
                    </div>
                  </dl>

                  <div className="reservas-card-actions">
                    {renderAccionesReserva(r)}
                  </div>
                </article>
              ))}
            </div>

            <div className="reservas-table-wrap">
              <table className="reservas-table">
                <thead>
                  <tr>
                    <th>Cliente</th>
                    <th>Lote</th>
                    <th>Estado</th>
                    <th>Importe</th>
                    <th>Vencimiento</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {visibles.map((r) => (
                    <tr
                      key={r.id}
                      className="reservas-row-clickable"
                      tabIndex={0}
                      onClick={() => setReservaDetalle(r)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          setReservaDetalle(r);
                        }
                      }}
                    >
                      <td>
                        <strong>{r.clienteNombre}</strong>
                        <div className="reservas-sub">DNI {r.clienteDni}</div>
                      </td>
                      <td>
                        <strong>{r.loteNombre}</strong>
                        <div className="reservas-sub">
                          Mz {r.manzanaNombre} · {r.loteoNombre}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`reservas-badge reservas-badge-${normalizeText(
                            r.estado,
                          )}`}
                        >
                          {ESTADO_LABEL[r.estado] ?? r.estado}
                        </span>
                      </td>
                      <td>{money(r.monto)}</td>
                      <td>{r.vencimiento || "Sin vencimiento"}</td>
                      <td>{renderAccionesReserva(r)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="reservas-pagination">
              <span>
                Página {currentPage} de {totalPages}
              </span>
              <div className="reservas-pagination-buttons">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage(currentPage + 1)}
                >
                  Siguiente
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {formAbierta ? (
        <ReservaFormModal
          clientes={clientes}
          lotes={lotes}
          planes={planes}
          reserva={reservaEditar}
          onClose={() => {
            setFormAbierta(false);
            setReservaEditar(null);
          }}
          onSaved={alGuardar}
          onReloadLots={onReloadLots}
        />
      ) : null}

      {reservaDetalle ? (
        <ReservaDetalleModal
          reserva={reservaDetalle}
          onClose={() => setReservaDetalle(null)}
        />
      ) : null}

      {reservaCancelar ? (
        <ConfirmCancelModal
          clienteNombre={reservaCancelar.clienteNombre}
          loteNombre={reservaCancelar.loteNombre}
          onConfirm={() => cancelar(reservaCancelar)}
          onClose={() => setReservaCancelar(null)}
        />
      ) : null}
    </section>
  );
}

export default Reservas;
