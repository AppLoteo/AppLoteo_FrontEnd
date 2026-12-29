import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Eye, Plus, Receipt } from "lucide-react";

import Button from "../components/Button.tsx";
import PageHeading from "../components/PageHeading.tsx";
import SelectField from "../components/SelectField.tsx";
import VentaDetalleModal from "../components/VentaDetalleModal.tsx";
import VentaFormModal from "../components/VentaFormModal.tsx";
import * as api from "../lib/api.ts";
import { formatDate } from "../lib/date.ts";
import { canCreateReserva } from "../lib/roles.ts";
import { money, normalizeText } from "../lib/reservas.ts";
import type {
  ClienteItem,
  LoteItem,
  PlanPagoItem,
  ReservaItem,
} from "../lib/reservas.ts";
import {
  ESTADO_LABEL,
  ESTADO_OPTIONS,
  filtrarVentas,
} from "../lib/ventas.ts";
import type { VentaItem } from "../lib/ventas.ts";
import "./Sales.css";

const PAGE_SIZE = 10;

interface SalesProps {
  onReloadLots?: () => void;
  role?: string;
}

function Sales({ onReloadLots, role }: SalesProps) {
  const userRole = role ?? api.getStoredUser()?.role ?? "";
  const puedeCrear = canCreateReserva(userRole);

  const [searchParams, setSearchParams] = useSearchParams();
  const [ventas, setVentas] = useState<VentaItem[]>([]);
  const [clientes, setClientes] = useState<ClienteItem[]>([]);
  const [lotes, setLotes] = useState<LoteItem[]>([]);
  const [planes, setPlanes] = useState<PlanPagoItem[]>([]);
  const [reservas, setReservas] = useState<ReservaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");

  const [filtroDni, setFiltroDni] = useState("");
  const [filtroCliente, setFiltroCliente] = useState("");
  const [filtroLote, setFiltroLote] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("");
  const [page, setPage] = useState(1);

  const [formAbierta, setFormAbierta] = useState(false);
  const [reservaInicial, setReservaInicial] = useState<ReservaItem | null>(null);
  const [clienteInicial, setClienteInicial] = useState<number | null>(null);
  const [loteInicial, setLoteInicial] = useState<number | null>(null);
  const [ventaDetalle, setVentaDetalle] = useState<VentaItem | null>(null);
  const autoAbierto = useRef(false);

  const cargarTodo = async () => {
    const [ventasRaw, usuarios, lotesRaw, planesRaw, reservasRaw] =
      await Promise.all([
        api.getVentas(),
        api.getUsuarios(),
        api.getLotes({}),
        api.getPlanes(),
        api.getReservas(),
      ]);
    setVentas(ventasRaw.map(api.mapVenta));
    setClientes(
      usuarios
        .map(api.mapUsuario)
        .filter((u: any) => api.esRolCliente(u.role)) as ClienteItem[],
    );
    setLotes(lotesRaw.map(api.mapLote) as LoteItem[]);
    setPlanes(planesRaw.map(api.mapPlan) as PlanPagoItem[]);
    setReservas(reservasRaw.map(api.mapReserva) as ReservaItem[]);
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

  // Si llegamos desde "Vender" en Reservas, abrimos el formulario con
  // la reserva ya cargada (cliente, lote y plan precargados).
  useEffect(() => {
    if (loading || autoAbierto.current) return;
    const reservaIdParam = Number(searchParams.get("reservaId") || 0);
    const clienteIdParam = Number(searchParams.get("clienteId") || 0);
    const loteIdParam = Number(searchParams.get("loteId") || 0);
    if (!reservaIdParam && !clienteIdParam && !loteIdParam) return;

    autoAbierto.current = true;
    const reserva =
      reservas.find((r) => r.id === reservaIdParam) ?? null;
    setReservaInicial(reserva);
    setClienteInicial(reserva?.clienteId ?? (clienteIdParam || null));
    setLoteInicial(reserva?.loteId ?? (loteIdParam || null));
    setFormAbierta(true);
    setSearchParams({}, { replace: true });
  }, [loading, reservas, searchParams, setSearchParams]);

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
    () => filtrarVentas(ventas, filtros),
    [ventas, filtros],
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
    setReservaInicial(null);
    setClienteInicial(null);
    setLoteInicial(null);
    setFormAbierta(true);
  };

  const cerrarForm = () => {
    setFormAbierta(false);
    setReservaInicial(null);
    setClienteInicial(null);
    setLoteInicial(null);
  };

  const alGuardar = async () => {
    cerrarForm();
    setOk("La venta se registró correctamente.");
    await recargar();
  };

  const abrirDetalle = async (venta: VentaItem) => {
    try {
      const raw = await api.getCuotasDeVenta(venta.id);
      const cuotas = raw.map((c: any) => ({
        id: c.id,
        numero: Number(c.numero || 0),
        fechaVencimiento: c.fechaVencimiento ?? "",
        importe: Number(c.importe || 0),
        saldo: Number(c.saldo || 0),
        estado: c.estado ?? "PENDIENTE",
      }));
      setVentaDetalle({ ...venta, cuotas });
    } catch {
      setVentaDetalle(venta);
    }
  };

  return (
    <section className="reservas-page">
      <PageHeading
        eyebrow="Gestión de lotes"
        title="Ventas"
        description="Consultá el historial de ventas, sus importes y el detalle de las cuotas generadas."
        action={
          puedeCrear ? (
            <Button type="button" onClick={abrirCrear}>
              <Plus className="reservas-icon" /> Crear venta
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
            <Receipt className="reservas-icon" /> Historial de ventas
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
            label="Estado de la venta"
            options={ESTADO_OPTIONS}
            value={filtroEstado}
            onChange={(event) => setFiltroEstado(event.target.value)}
          />
          <Button type="button" variant="outline" onClick={limpiarFiltros}>
            Limpiar filtros
          </Button>
        </div>

        {loading ? (
          <p className="reservas-empty">Cargando ventas...</p>
        ) : visibles.length === 0 ? (
          <p className="reservas-empty">
            No se encontraron ventas con los filtros seleccionados.
          </p>
        ) : (
          <>
            <div className="reservas-cards">
              {visibles.map((v) => (
                <article
                  key={v.id}
                  className="reservas-card-item"
                  onClick={() => abrirDetalle(v)}
                >
                  <header className="reservas-card-head">
                    <div>
                      <strong>{v.clienteNombre || "-"}</strong>
                      <span className="reservas-sub">
                        DNI {v.clienteDni || "-"}
                      </span>
                    </div>

                    <span
                      className={`reservas-badge reservas-badge-${normalizeText(
                        v.estado,
                      )}`}
                    >
                      {ESTADO_LABEL[v.estado] ?? v.estado}
                    </span>
                  </header>

                  <p className="reservas-card-lote">
                    <strong>{v.loteNombre || "-"}</strong> · Mz{" "}
                    {v.manzanaNombre || "-"} · {v.loteoNombre || "-"}
                  </p>

                  <dl className="reservas-card-data">
                    <div>
                      <dt>Financiado</dt>
                      <dd>
                        {money(v.importeFinanciado)} · {v.cantidadCuotas}{" "}
                        cuota(s)
                      </dd>
                    </div>

                    <div>
                      <dt>Fecha</dt>
                      <dd>{formatDate(v.fechaVenta) || "-"}</dd>
                    </div>
                  </dl>

                  <div className="reservas-card-actions">
                    <Button
                      type="button"
                      variant="ghost"
                      title="Ver detalle de la venta"
                      aria-label="Ver detalle de la venta"
                      onClick={(event) => {
                        event.stopPropagation();
                        abrirDetalle(v);
                      }}
                    >
                      <Eye className="reservas-icon" />
                      Ver detalle
                    </Button>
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
                    <th>Financiado</th>
                    <th>Fecha</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {visibles.map((v) => (
                    <tr
                      key={v.id}
                      className="reservas-row-clickable"
                      tabIndex={0}
                      onClick={() => abrirDetalle(v)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          abrirDetalle(v);
                        }
                      }}
                    >
                      <td>
                        <strong>{v.clienteNombre || "-"}</strong>
                        <div className="reservas-sub">
                          DNI {v.clienteDni || "-"}
                        </div>
                      </td>
                      <td>
                        <strong>{v.loteNombre || "-"}</strong>
                        <div className="reservas-sub">
                          Mz {v.manzanaNombre || "-"} ·{" "}
                          {v.loteoNombre || "-"}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`reservas-badge reservas-badge-${normalizeText(
                            v.estado,
                          )}`}
                        >
                          {ESTADO_LABEL[v.estado] ?? v.estado}
                        </span>
                      </td>
                      <td>
                        <strong>{money(v.importeFinanciado)}</strong>
                        <div className="reservas-sub">
                          {v.cantidadCuotas} cuota(s)
                        </div>
                      </td>
                      <td>{formatDate(v.fechaVenta) || "-"}</td>
                      <td>
                        <div className="reservas-row-actions">
                          <Button
                            type="button"
                            variant="ghost"
                            className="reservas-action-icon"
                            title="Ver detalle de la venta"
                            aria-label="Ver detalle de la venta"
                            onClick={(event) => {
                              event.stopPropagation();
                              abrirDetalle(v);
                            }}
                          >
                            <Eye className="reservas-icon" />
                          </Button>
                        </div>
                      </td>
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
        <VentaFormModal
          clientes={clientes}
          lotes={lotes}
          planes={planes}
          reserva={reservaInicial}
          initialClienteId={clienteInicial}
          initialLoteId={loteInicial}
          onClose={cerrarForm}
          onSaved={alGuardar}
          onReloadLots={onReloadLots}
        />
      ) : null}

      {ventaDetalle ? (
        <VentaDetalleModal
          venta={ventaDetalle}
          onClose={() => setVentaDetalle(null)}
        />
      ) : null}
    </section>
  );
}

export default Sales;
