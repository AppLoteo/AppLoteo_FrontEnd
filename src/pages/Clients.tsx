// @ts-nocheck
import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  ArrowLeft,
  MessageCircle,
  Save,
  Pencil,
  Trash2,
  X,
} from "lucide-react";

import PageHeading from "../components/PageHeading.tsx";
import Button from "../components/Button.tsx";
import Modal from "../components/Modal.tsx";
import * as api from "../lib/api.ts";
import { formatDate } from "../lib/date.ts";
import { useDialogBehavior } from "../lib/useDialogBehavior.ts";

import "./Clients.css";

// Formatea un número como moneda USD.
const money = (n) => {
  const v = Number(n || 0);

  return v.toLocaleString("es-AR", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
};

const moneyUp = (n) => {
  const v = Math.ceil(Number(n || 0) * 100 - 1e-9) / 100;

  return v.toLocaleString("es-AR", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

// Iniciales del cliente.
const initials = (nombre, apellido) => {
  const a = String(nombre || "").trim()[0] || "";
  const b = String(apellido || "").trim()[0] || "";

  return (a + b).toUpperCase() || "CL";
};

// Solo números para DNI y teléfono.
const soloNumeros = (s) => String(s ?? "").replace(/[^0-9]/g, "");

const CUOTA_PAGADA = (estado) =>
  String(estado || "").toUpperCase() === "PAGADA";

function Clients() {
  const [filterNombre, setFilterNombre] = useState("");
  const [filterDni, setFilterDni] = useState("");
  const [filterTelefono, setFilterTelefono] = useState("");
  const [filterEmail, setFilterEmail] = useState("");
  const [filterLote, setFilterLote] = useState("");
  const [filterEstado, setFilterEstado] = useState("");
  const [clientes, setClientes] = useState([]);
  const [ventas, setVentas] = useState([]);
  const [cuotas, setCuotas] = useState([]);
  const [clienteRoleId, setClienteRoleId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [selected, setSelected] = useState(null);
  const [showCreate, setShowCreate] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const reload = async () => {
    setLoading(true);
    setLoadError("");

    try {
      const [usuarios, roles, vts, cts] = await Promise.all([
        api.getUsuarios(),
        api.getRoles(),
        api.getVentas(),
        api.getCuotas(),
      ]);

      const rolCliente = roles.find((r) => api.esRolCliente(r.nombre));

      setClienteRoleId(rolCliente?.id ?? null);

      const soloClientes = usuarios
        .map(api.mapUsuario)
        .filter((u) => api.esRolCliente(u.role))
        .sort((a, b) =>
          `${a.apellido ?? ""} ${a.nombre ?? ""}`.localeCompare(
            `${b.apellido ?? ""} ${b.nombre ?? ""}`,
            "es",
            { sensitivity: "base" },
          ),
        );

      setClientes(soloClientes);
      setVentas(Array.isArray(vts) ? vts : []);
      setCuotas(Array.isArray(cts) ? cts : []);
    } catch (err) {
      setLoadError(err?.message || "No se pudieron cargar los clientes.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reload();
  }, []);

  const cuotasByVenta = useMemo(() => {
    const map = new Map();

    for (const c of cuotas) {
      const vid = c.ventaId ?? c.venta?.id;
      if (vid == null) continue;

      if (!map.has(String(vid))) map.set(String(vid), []);
      map.get(String(vid)).push(c);
    }

    return map;
  }, [cuotas]);

  const ventasByComprador = useMemo(() => {
    const map = new Map();

    for (const v of ventas) {
      const cid = v.compradorId ?? v.comprador?.id;
      if (cid == null) continue;

      if (!map.has(String(cid))) map.set(String(cid), []);
      map.get(String(cid)).push(v);
    }

    return map;
  }, [ventas]);

  const resumenCliente = (clientId, ventaId = null) => {
    let vts = ventasByComprador.get(String(clientId)) || [];

    if (ventaId != null) {
      vts = vts.filter((v) => String(v.id) === String(ventaId));
    }

    let totalPagado = 0;
    let deuda = 0;
    let valorCuota = 0;
    let cuotasPagas = 0;
    let cuotasTotales = 0;
    let cuotasPendientes = 0;
    let proxima = null;
    let loteTexto = "";

    for (const v of vts) {
      totalPagado += Number(v.anticipo || 0);

      if (!loteTexto && v.lote) {
        const mz = v.lote.manzana?.nombre ? ` · ${v.lote.manzana.nombre}` : "";

        loteTexto = `${v.lote.nombre ?? ""}${mz}`.trim();
      }

      const cs = (cuotasByVenta.get(String(v.id)) || [])
        .slice()
        .sort((a, b) => Number(a.numero) - Number(b.numero));

      cuotasTotales += cs.length;

      for (const c of cs) {
        const importe = Number(c.importe || 0);
        const saldo = Number(c.saldo || 0);

        if (valorCuota === 0 && importe > 0) {
          valorCuota = importe;
        }

        totalPagado += Math.max(importe - saldo, 0);
        deuda += saldo;

        if (CUOTA_PAGADA(c.estado)) {
          cuotasPagas++;
        } else {
          cuotasPendientes++;

          if (!proxima) proxima = c;
        }
      }
    }

    return {
      lote: loteTexto || "Sin lote asignado",
      totalPagado,
      deuda,
      valorCuota,
      cuotasPagas,
      cuotasTotales,
      cuotasPendientes,
      proxima,
    };
  };

  // Normalizar texto para mejorar las búsquedas.
  const normalizarBusqueda = (valor) =>
    String(valor ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  const getEstadoCliente = (resumen) => {
    const pendientes = resumen.cuotasPendientes;

    if (pendientes === 0) {
      return { label: "Al día", className: "clients-status-paid" };
    }

    if (pendientes <= 4) {
      return { label: "Deudor", className: "clients-status-warning" };
    }

    return { label: "Moroso", className: "clients-status-overdue" };
  };

  const limpiarFiltros = () => {
    setFilterNombre("");
    setFilterDni("");
    setFilterTelefono("");
    setFilterEmail("");
    setFilterLote("");
    setFilterEstado("");
  };

  // Una fila por cliente y lote adquirido.
  const filasBase = useMemo(() => {
    const filas = [];

    for (const cliente of clientes) {
      const ventasCliente = ventasByComprador.get(String(cliente.id)) || [];

      if (ventasCliente.length === 0) {
        filas.push({
          cliente,
          ventaId: null,
          filaId: `${cliente.id}-sin-venta`,
        });

        continue;
      }

      for (const venta of ventasCliente) {
        filas.push({
          cliente,
          ventaId: venta.id,
          filaId: `${cliente.id}-venta-${venta.id}`,
        });
      }
    }

    return filas.map((fila) => ({
      ...fila,
      resumen: resumenCliente(fila.cliente.id, fila.ventaId),
    }));
  }, [clientes, ventasByComprador, cuotasByVenta]);

  // Lotes asignados presentes en las filas, para el select de filtro.
  const lotesDisponibles = useMemo(() => {
    const unicos = new Set(
      filasBase.map((fila) => fila.resumen.lote).filter(Boolean),
    );

    return [...unicos].sort((a, b) =>
      a.localeCompare(b, "es", { sensitivity: "base" }),
    );
  }, [filasBase]);

  const visibles = useMemo(() => {
    const nombre = normalizarBusqueda(filterNombre);
    const dni = soloNumeros(filterDni);
    const telefono = soloNumeros(filterTelefono);
    const email = normalizarBusqueda(filterEmail);

    return filasBase
      .filter(({ cliente, resumen }) => {
        if (nombre) {
          const texto = normalizarBusqueda(
            `${cliente.nombre} ${cliente.apellido}`,
          );

          if (!texto.includes(nombre)) return false;
        }

        if (dni && !soloNumeros(cliente.dni).includes(dni)) return false;

        if (telefono) {
          const tels = `${soloNumeros(cliente.telefono)} ${soloNumeros(
            cliente.telefono2,
          )}`;

          if (!tels.includes(telefono)) return false;
        }

        if (email) {
          const mails = normalizarBusqueda(
            `${cliente.email ?? ""} ${cliente.email2 ?? ""}`,
          );

          if (!mails.includes(email)) return false;
        }

        if (filterLote && resumen.lote !== filterLote) return false;

        if (filterEstado && getEstadoCliente(resumen).label !== filterEstado) {
          return false;
        }

        return true;
      })
      .sort((a, b) =>
        `${a.cliente.apellido ?? ""} ${a.cliente.nombre ?? ""}`.localeCompare(
          `${b.cliente.apellido ?? ""} ${b.cliente.nombre ?? ""}`,
          "es",
          { sensitivity: "base" },
        ),
      );
  }, [
    filasBase,
    filterNombre,
    filterDni,
    filterTelefono,
    filterEmail,
    filterLote,
    filterEstado,
  ]);

  const editarCliente = (cliente, ventaId = null) => {
    setSelected({ cliente, ventaId });
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;

    setDeleting(true);
    setDeleteError("");

    try {
      await api.deleteUsuario(deleteTarget.id);
      setDeleteTarget(null);
      await reload();
    } catch (err) {
      setDeleteError(
        err?.message ||
          "No se pudo eliminar el cliente. Verificá si tiene registros asociados.",
      );
    } finally {
      setDeleting(false);
    }
  };

  if (selected) {
    return (
      <ClientDetail
        cliente={selected.cliente}
        resumen={resumenCliente(selected.cliente.id, selected.ventaId)}
        onBack={() => setSelected(null)}
        onSaved={async () => {
          await reload();
          setSelected(null);
        }}
      />
    );
  }

  return (
    <div className="lots-container clients-container">
      <PageHeading
        title="Clientes"
        description="Consultá los clientes, sus lotes asignados y el estado de sus cuentas."
        action={
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="clients-element-plus" />
            Crear cliente
          </Button>
        }
      />

      <div className="lots-element-2">
        {loadError && <div className="clients-alert">{loadError}</div>}

        {/* FILTROS */}

        <div className="clients-filters">
          <div className="clients-filter-field">
            <label htmlFor="clients-filter-nombre">Nombre</label>

            <input
              id="clients-filter-nombre"
              type="text"
              value={filterNombre}
              onChange={(e) => setFilterNombre(e.target.value)}
              placeholder="Nombre o apellido"
              className="clients-filter-input"
            />
          </div>

          <div className="clients-filter-field">
            <label htmlFor="clients-filter-dni">DNI</label>

            <input
              id="clients-filter-dni"
              type="text"
              value={filterDni}
              onChange={(e) =>
                setFilterDni(soloNumeros(e.target.value).slice(0, 8))
              }
              placeholder="DNI"
              inputMode="numeric"
              className="clients-filter-input"
            />
          </div>

          <div className="clients-filter-field">
            <label htmlFor="clients-filter-telefono">Teléfono</label>

            <input
              id="clients-filter-telefono"
              type="text"
              value={filterTelefono}
              onChange={(e) =>
                setFilterTelefono(soloNumeros(e.target.value).slice(0, 14))
              }
              placeholder="Teléfono"
              inputMode="numeric"
              className="clients-filter-input"
            />
          </div>

          <div className="clients-filter-field">
            <label htmlFor="clients-filter-email">Mail</label>

            <input
              id="clients-filter-email"
              type="email"
              value={filterEmail}
              onChange={(e) => setFilterEmail(e.target.value)}
              placeholder="correo@ejemplo.com"
              className="clients-filter-input"
            />
          </div>

          <div className="clients-filter-field">
            <label htmlFor="clients-filter-lote">Lote</label>

            <select
              id="clients-filter-lote"
              value={filterLote}
              onChange={(e) => setFilterLote(e.target.value)}
            >
              <option value="">Todos los lotes</option>

              {lotesDisponibles.map((lote) => (
                <option key={lote} value={lote}>
                  {lote}
                </option>
              ))}
            </select>
          </div>

          <div className="clients-filter-field">
            <label htmlFor="clients-filter-estado">Estado</label>

            <select
              id="clients-filter-estado"
              value={filterEstado}
              onChange={(e) => setFilterEstado(e.target.value)}
            >
              <option value="">Todos los estados</option>
              <option value="Al día">Al día</option>
              <option value="Deudor">Deudor</option>
              <option value="Moroso">Moroso</option>
            </select>
          </div>

          <button
            type="button"
            className="clients-filter-clear"
            onClick={limpiarFiltros}
          >
            Limpiar filtros
          </button>
        </div>

        {/* RESUMEN */}

        <div className="lots-element-3">
          <div className="lots-results-info">
            <strong>{visibles.length}</strong>
            <span>
              {visibles.length === 1
                ? " cliente encontrado"
                : " clientes encontrados"}
            </span>
          </div>
        </div>

        {/* TABLA MOBILE */}

        <div className="lots-mobile-list">
          {loading && <p className="lots-element-26">Cargando clientes...</p>}

          {!loading &&
            visibles.map(({ cliente: c, resumen, filaId, ventaId }) => {
              const estado = getEstadoCliente(resumen);

              return (
                <div
                  key={filaId}
                  className="lots-element-11 clients-table-mobile"
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelected({ cliente: c, ventaId })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelected({ cliente: c, ventaId });
                    }
                  }}
                >
                  <div className="clients-mobile-header">
                    <strong>
                      {c.nombre} {c.apellido}
                    </strong>

                    <span className={estado.className}>{estado.label}</span>
                  </div>

                  <div className="clients-mobile-data">
                    <span>
                      <strong>Lote asignado</strong>
                      {resumen.lote}
                    </span>

                    <span>
                      <strong>Deuda</strong>
                      <b>{money(resumen.deuda)}</b>
                    </span>
                  </div>

                  <div className="clients-card-actions">
                    <button
                      type="button"
                      className="clients-icon-btn"
                      title="Modificar cliente"
                      aria-label="Modificar cliente"
                      onClick={(e) => {
                        e.stopPropagation();
                        editarCliente(c, ventaId);
                      }}
                    >
                      <Pencil className="clients-icon" />
                    </button>

                    <button
                      type="button"
                      className="clients-icon-btn clients-icon-btn-danger"
                      title="Eliminar cliente"
                      aria-label="Eliminar cliente"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(c);
                      }}
                    >
                      <Trash2 className="clients-icon" />
                    </button>
                  </div>
                </div>
              );
            })}

          {!loading && visibles.length === 0 && (
            <p className="lots-element-26">No se encontraron clientes.</p>
          )}
        </div>

        {/* TABLA DESKTOP */}

        <div className="lots-element-27 clients-desktop-table">
          <table className="lots-element-28">
            <thead className="lots-element-29">
              <tr>
                {["Nombre", "Lote asignado", "Estado", "Deuda", "Acciones"].map(
                  (h) => (
                    <th key={h}>{h}</th>
                  ),
                )}
              </tr>
            </thead>

            <tbody>
              {!loading &&
                visibles.map(({ cliente: c, resumen, filaId, ventaId }) => {
                  const estado = getEstadoCliente(resumen);

                  return (
                    <tr
                      key={filaId}
                      className="lots-element-31 lots-row-clickable"
                      onClick={() => setSelected({ cliente: c, ventaId })}
                    >
                      <td className="lots-element-32">
                        {c.nombre} {c.apellido}
                      </td>

                      <td className="lots-element-33">{resumen.lote}</td>

                      <td className="lots-element-36">
                        <span className={estado.className}>{estado.label}</span>
                      </td>

                      <td className="lots-element-35 clients-debt-cell">
                        {money(resumen.deuda)}
                      </td>
                      <td className="clients-actions-cell">
                        <div className="clients-card-actions">
                          <button
                            type="button"
                            className="clients-icon-btn"
                            title="Modificar cliente"
                            aria-label={`Modificar ${c.nombre} ${c.apellido}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              editarCliente(c, ventaId);
                            }}
                          >
                            <Pencil className="clients-icon" />
                          </button>

                          <button
                            type="button"
                            className="clients-icon-btn clients-icon-btn-danger"
                            title="Eliminar cliente"
                            aria-label={`Eliminar ${c.nombre} ${c.apellido}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteError("");
                              setDeleteTarget(c);
                            }}
                          >
                            <Trash2 className="clients-icon" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>

          {loading && <p className="lots-element-26">Cargando clientes...</p>}

          {!loading && visibles.length === 0 && (
            <p className="lots-element-26">No se encontraron clientes.</p>
          )}
        </div>
      </div>

      {/* CREAR CLIENTE */}

      {showCreate && (
        <CreateClientModal
          roleId={clienteRoleId}
          clientes={clientes}
          onClose={() => setShowCreate(false)}
          onCreated={async () => {
            setShowCreate(false);
            await reload();
          }}
        />
      )}

      {/* ELIMINAR CLIENTE */}

      {deleteTarget && (
        <Modal
          title="Eliminar cliente"
          onClose={() => {
            if (!deleting) {
              setDeleteTarget(null);
              setDeleteError("");
            }
          }}
        >
          <div className="clients-delete-modal">
            <p>
              ¿Seguro que querés eliminar al cliente{" "}
              <strong>
                "{deleteTarget.nombre} {deleteTarget.apellido}"
              </strong>
              ?
            </p>

            <p className="clients-delete-modal-hint">
              Esta acción no se puede deshacer.
            </p>

            {deleteError && <p className="clients-alert">{deleteError}</p>}

            <div className="clients-form-actions">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteError("");
                }}
                disabled={deleting}
              >
                Cancelar
              </Button>

              <Button
                type="button"
                variant="danger"
                onClick={confirmDelete}
                disabled={deleting}
              >
                {deleting ? "Eliminando..." : "Eliminar"}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// DETALLE / EDICIÓN DE CLIENTE.
function ClientDetail({ cliente, resumen, onBack, onSaved }) {
  const [form, setForm] = useState({
    nombre: cliente.nombre || "",
    apellido: cliente.apellido || "",
    dni: cliente.dni || "",
    domicilio: cliente.domicilio || "",
    telefono: cliente.telefono || "",
    telefono2: cliente.telefono2 || "",
    email: cliente.email || "",
    email2: cliente.email2 || "",
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const set = (k) => (e) => {
    const val = e.target.value;

    const value =
      k === "dni"
        ? soloNumeros(val).slice(0, 8)
        : k === "telefono" || k === "telefono2"
          ? soloNumeros(val).slice(0, 14)
          : val;

    setForm((f) => ({
      ...f,
      [k]: value,
    }));

    setFieldErrors((current) => ({
      ...current,
      [k]: "",
    }));

    setError("");
  };

  // Validar formulario.
  const validarFormulario = () => {
    const errors = {};

    if (form.nombre.trim().length < 2) {
      errors.nombre = "El nombre debe tener al menos 2 caracteres.";
    }

    if (form.apellido.trim().length < 2) {
      errors.apellido = "El apellido debe tener al menos 2 caracteres.";
    }

    if (form.dni.length < 7 || form.dni.length > 8) {
      errors.dni = "El DNI debe tener entre 7 y 8 números.";
    }

    if (form.telefono.length < 8 || form.telefono.length > 14) {
      errors.telefono = "El teléfono debe tener entre 8 y 14 números.";
    }

    if (
      form.telefono2 &&
      (form.telefono2.length < 8 || form.telefono2.length > 14)
    ) {
      errors.telefono2 =
        "El teléfono secundario debe tener entre 8 y 14 números.";
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errors.email = "Ingresá un mail válido.";
    }

    if (
      form.email2.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email2.trim())
    ) {
      errors.email2 = "Ingresá un mail secundario válido.";
    }

    setFieldErrors(errors);

    return Object.keys(errors).length === 0;
  };

  // Guardar cambios.
  const guardar = async () => {
    if (saving) return;

    setError("");

    if (!validarFormulario()) return;

    setSaving(true);

    try {
      await api.updateUsuario(cliente.id, {
        nombre: form.nombre.trim(),
        apellido: form.apellido.trim(),
        dni: form.dni.trim(),
        telefono: form.telefono.trim(),
        telefono2: form.telefono2.trim() || null,
        email: form.email.trim(),
        email2: form.email2.trim() || null,
        domicilio: form.domicilio.trim() || null,
      });

      await onSaved();
    } catch (err) {
      const mensaje = String(err?.message || "").toLowerCase();

      if (
        mensaje.includes("dni") ||
        mensaje.includes("unique constraint") ||
        mensaje.includes("duplicate") ||
        mensaje.includes("duplicado")
      ) {
        setFieldErrors((current) => ({
          ...current,
          dni: "Ya existe un cliente registrado con este DNI.",
        }));
      } else {
        setError(err?.message || "No se pudieron guardar los cambios.");
      }
    } finally {
      setSaving(false);
    }
  };

  // Aviso por WhatsApp.
  const avisarWhatsapp = () => {
    const tel = soloNumeros(cliente.telefono);
    const prox = resumen.proxima;
    const nombre = cliente.nombre || "cliente";

    let texto;

    if (prox) {
      texto =
        `Hola ${nombre}, te recordamos que tenés la cuota N° ${prox.numero} ` +
        `con vencimiento el ${formatDate(prox.fechaVencimiento)} por ${money(prox.importe)}. ` +
        "¡Gracias!";
    } else {
      texto = `Hola ${nombre}, te recordamos el estado de tu cuenta. ¡Gracias!`;
    }

    const base = tel ? `https://wa.me/${tel}` : "https://wa.me/";

    window.open(
      `${base}?text=${encodeURIComponent(texto)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  // Campo reutilizable con error debajo del input.
  const renderField = (key, label, placeholder, options = {}) => (
    <label
      className={`clients-field ${options.full ? "clients-field-full" : ""}`}
      key={key}
    >
      <span className="clients-field-label">{label}</span>

      <input
        className={`clients-input ${
          fieldErrors[key] ? "clients-input-error" : ""
        }`}
        value={form[key]}
        onChange={set(key)}
        type={options.type || "text"}
        placeholder={placeholder}
        inputMode={options.inputMode}
        maxLength={options.maxLength}
        autoComplete={options.autoComplete}
        aria-invalid={Boolean(fieldErrors[key])}
      />

      {fieldErrors[key] && (
        <span className="clients-field-error">{fieldErrors[key]}</span>
      )}
    </label>
  );

  return (
    <div className="clients-container">
      <div className="clients-detail-top">
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft className="clients-element-plus" />
          Volver a clientes
        </Button>
      </div>

      <div className="clients-element-1">
        <div className="clients-detail-head">
          <span className="clients-element-9 clients-detail-avatar">
            {initials(form.nombre, form.apellido)}
          </span>

          <div>
            <strong className="clients-detail-name">
              {form.nombre} {form.apellido}
            </strong>

            <span className="clients-detail-sub">
              DNI {form.dni || "-"} · {resumen.lote}
            </span>
          </div>
        </div>

        <div className="clients-resumen">
          <div className="clients-resumen-card clients-resumen-pago">
            <span className="clients-resumen-label">Cuánto pagó</span>
            <strong className="clients-resumen-valor">
              {money(resumen.totalPagado)}
            </strong>
            <span className="clients-resumen-detalle">
              {resumen.cuotasPagas} de {resumen.cuotasTotales} cuota(s)
            </span>
          </div>

          <div className="clients-resumen-card clients-resumen-deuda">
            <span className="clients-resumen-label">Cuánto debe</span>
            <strong className="clients-resumen-valor">
              {moneyUp(resumen.deuda)}
            </strong>
            <span className="clients-resumen-detalle">Saldo pendiente</span>
          </div>

          <div className="clients-resumen-card clients-resumen-cuota">
            <span className="clients-resumen-label">Valor de la cuota</span>
            <strong className="clients-resumen-valor">
              {money(resumen.valorCuota)}
            </strong>
            <span className="clients-resumen-detalle">
              {resumen.proxima
                ? `Próx. vence ${formatDate(resumen.proxima.fechaVencimiento)}`
                : "Sin cuotas pendientes"}
            </span>
          </div>
        </div>

        <div className="clients-detail-wa">
          <Button variant="outline" onClick={avisarWhatsapp}>
            <MessageCircle className="clients-element-plus" />
            Avisar vencimiento por WhatsApp
          </Button>
        </div>

        <div className="clients-form">
          {renderField("nombre", "Nombre *", "Nombre", {
            autoComplete: "given-name",
          })}

          {renderField("apellido", "Apellido *", "Apellido", {
            autoComplete: "family-name",
          })}

          {renderField("dni", "DNI *", "DNI", {
            inputMode: "numeric",
            maxLength: 8,
          })}

          {renderField("domicilio", "Domicilio", "Opcional", {
            autoComplete: "street-address",
          })}

          {renderField("telefono", "Teléfono principal *", "Teléfono", {
            inputMode: "numeric",
            maxLength: 14,
            autoComplete: "tel",
          })}

          {renderField("telefono2", "Teléfono secundario", "Opcional", {
            inputMode: "numeric",
            maxLength: 14,
          })}

          {renderField("email", "Mail principal *", "correo@ejemplo.com", {
            type: "email",
            autoComplete: "email",
          })}

          {renderField("email2", "Mail secundario", "Opcional", {
            type: "email",
          })}
        </div>

        {error && (
          <div className="clients-alert" style={{ margin: "0 1.25rem 1rem" }}>
            {error}
          </div>
        )}

        <div className="clients-form-actions">
          <Button variant="outline" onClick={onBack} disabled={saving}>
            Cancelar
          </Button>

          <Button onClick={guardar} disabled={saving}>
            {saving ? "Guardando..." : "Guardar cambios"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// MODAL CREAR CLIENTE.
function CreateClientModal({ roleId, clientes = [], onClose, onCreated }) {
  useDialogBehavior(onClose);
  const [form, setForm] = useState({
    nombre: "",
    apellido: "",
    dni: "",
    domicilio: "",
    telefono: "",
    telefono2: "",
    email: "",
    email2: "",
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [intentoEnvio, setIntentoEnvio] = useState(false);

  const set = (k) => (e) => {
    const val = e.target.value;

    const value =
      k === "dni"
        ? soloNumeros(val).slice(0, 8)
        : k === "telefono" || k === "telefono2"
          ? soloNumeros(val)
          : val;

    const siguiente = { ...form, [k]: value };

    setForm(siguiente);

    setFieldErrors((current) => ({
      ...current,
      [k]: intentoEnvio ? validarCampo(k, siguiente) : "",
    }));

    setError("");
  };

  // Validación por campo (reutilizada por el blur y por obtenerErrores).
  const validarCampo = (key, values = form) => {
    switch (key) {
      case "nombre":
        return values.nombre.trim().length >= 2
          ? ""
          : "El nombre debe tener al menos 2 caracteres.";

      case "apellido":
        return values.apellido.trim().length >= 2
          ? ""
          : "El apellido debe tener al menos 2 caracteres.";

      case "dni": {
        if (values.dni.length < 7 || values.dni.length > 8) {
          return "El DNI debe tener entre 7 y 8 números.";
        }

        const dniExistente = clientes.some(
          (cliente) =>
            soloNumeros(cliente.dni) === values.dni.trim() &&
            values.dni.trim() !== "",
        );

        return dniExistente
          ? "Ya existe un cliente registrado con este DNI."
          : "";
      }

      case "telefono":
        return values.telefono.length >= 8 && values.telefono.length <= 14
          ? ""
          : "El teléfono debe tener entre 8 y 14 números.";

      case "telefono2":
        return !values.telefono2 ||
          (values.telefono2.length >= 8 && values.telefono2.length <= 14)
          ? ""
          : "El teléfono secundario debe tener entre 8 y 14 números.";

      case "email":
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())
          ? ""
          : "Ingresá un mail válido.";

      case "email2":
        return !values.email2.trim() ||
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email2.trim())
          ? ""
          : "Ingresá un mail secundario válido.";

      default:
        return "";
    }
  };

  // Validar formulario.
  const obtenerErrores = () => {
    const errors = {};

    ["nombre", "apellido", "dni", "telefono", "telefono2", "email", "email2"]
      .forEach((key) => {
        const mensaje = validarCampo(key);
        if (mensaje) errors[key] = mensaje;
      });

    return errors;
  };

  const validarFormulario = () => {
    const errors = obtenerErrores();
    setFieldErrors(errors);
    setIntentoEnvio(true);

    if (Object.keys(errors).length > 0) {
      const primero = Object.keys(errors)[0];
      document.getElementById(`cliente-${primero}`)?.focus();
      return false;
    }

    return true;
  };

  // Crear cliente.
  const crear = async () => {
    if (saving) return;

    setError("");

    if (!validarFormulario()) return;

    if (!roleId) {
      setError("No se encontró el rol Cliente en el sistema.");
      return;
    }

    setSaving(true);

    try {
      const datos = {
        roleId,
        nombre: form.nombre.trim(),
        apellido: form.apellido.trim(),
        dni: form.dni.trim(),
        domicilio: form.domicilio.trim() || null,
        telefono: form.telefono.trim(),
        telefono2: form.telefono2.trim() || null,
        email: form.email.trim(),
        email2: form.email2.trim() || null,
      };

      await api.createUsuario(datos);

      await onCreated();
    } catch (err) {
      const mensaje = String(err?.message || "").toLowerCase();

      if (
        mensaje.includes("dni") ||
        mensaje.includes("unique constraint") ||
        mensaje.includes("duplicate") ||
        mensaje.includes("duplicado")
      ) {
        setFieldErrors((current) => ({
          ...current,
          dni: "Ya existe un cliente registrado con este DNI.",
        }));
      } else {
        setError(
          err?.message || "No se pudo crear el cliente. Intentá nuevamente.",
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const renderField = (key, label, placeholder = "", options = {}) => (
    <label className="clients-field" key={key} htmlFor={`cliente-${key}`}>
      <span className="clients-field-label">{label}</span>

      <input
        id={`cliente-${key}`}
        className={`clients-input ${
          fieldErrors[key] ? "clients-input-error" : ""
        }`}
        value={form[key]}
        onChange={set(key)}
        onBlur={() => {
          setFieldErrors((current) => ({
            ...current,
            [key]: validarCampo(key),
          }));
        }}
        placeholder={placeholder}
        type={options.type || "text"}
        inputMode={options.inputMode}
        maxLength={options.maxLength}
        autoComplete={options.autoComplete}
        aria-invalid={Boolean(fieldErrors[key])}
        aria-describedby={
          fieldErrors[key] ? `cliente-${key}-error` : undefined
        }
      />

      {fieldErrors[key] && (
        <span
          id={`cliente-${key}-error`}
          className="clients-field-error"
          role="alert"
        >
          {fieldErrors[key]}
        </span>
      )}
    </label>
  );

  return (
    <div
      className="clients-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Crear cliente"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div className="clients-modal" onClick={(e) => e.stopPropagation()}>
        <div className="clients-modal-head">
          <h3 className="clients-modal-title">Crear cliente</h3>
          <button
            type="button"
            className="clients-modal-close"
            aria-label="Cerrar"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <p className="clients-modal-sub">
          Completá los datos para registrar un nuevo cliente.
        </p>

        <div className="clients-form">
          {renderField("nombre", "Nombre *", "Nombre", {
            autoComplete: "given-name",
          })}

          {renderField("apellido", "Apellido *", "Apellido", {
            autoComplete: "family-name",
          })}

          {renderField("dni", "DNI *", "DNI", {
            inputMode: "numeric",
            maxLength: 8,
          })}

          {renderField("domicilio", "Domicilio", "Opcional", {
            autoComplete: "street-address",
          })}

          {renderField("telefono", "Teléfono principal *", "Teléfono", {
            inputMode: "numeric",
            maxLength: 14,
            autoComplete: "tel",
          })}

          {renderField("telefono2", "Teléfono secundario", "Opcional", {
            inputMode: "numeric",
            maxLength: 14,
          })}

          {renderField("email", "Mail principal *", "correo@ejemplo.com", {
            type: "email",
            autoComplete: "email",
          })}

          {renderField("email2", "Mail secundario", "Opcional", {
            type: "email",
          })}
        </div>

        {error && <div className="clients-alert">{error}</div>}

        <div className="clients-form-actions">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>

          <Button onClick={crear} disabled={saving}>
            {saving ? "Creando..." : "Crear cliente"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default Clients;
