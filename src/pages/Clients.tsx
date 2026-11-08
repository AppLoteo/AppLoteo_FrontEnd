// @ts-nocheck
import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  ArrowLeft,
  MessageCircle,
  Save,
  Pencil,
  Trash2,
} from "lucide-react";

import PageHeading from "../components/PageHeading.tsx";
import Button from "../components/Button.tsx";
import Modal from "../components/Modal.tsx";
import * as api from "../lib/api.ts";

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
  const [query, setQuery] = useState("");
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

  // Cargar datos del backend.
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
      setLoadError(
        err?.message ||
          "No se pudieron cargar los clientes. Verificá que el backend esté encendido.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reload();
  }, []);

  // Agrupar cuotas por venta.
  const cuotasByVenta = useMemo(() => {
    const map = new Map();

    for (const c of cuotas) {
      const vid = c.ventaId ?? c.venta?.id;

      if (vid == null) continue;

      if (!map.has(vid)) {
        map.set(vid, []);
      }

      map.get(vid).push(c);
    }

    return map;
  }, [cuotas]);

  // Agrupar ventas por comprador.
  const ventasByComprador = useMemo(() => {
    const map = new Map();

    for (const v of ventas) {
      const cid = v.compradorId ?? v.comprador?.id;

      if (cid == null) continue;

      if (!map.has(cid)) {
        map.set(cid, []);
      }

      map.get(cid).push(v);
    }

    return map;
  }, [ventas]);

  // Resumen de cuenta por cliente y lote.
  const resumenCliente = (clientId, ventaId = null) => {
    let vts = ventasByComprador.get(clientId) || [];

    if (ventaId != null) {
      vts = vts.filter((v) => String(v.id) === String(ventaId));
    }

    let totalPagado = 0;
    let deuda = 0;
    let valorCuota = 0;
    let cuotasPagas = 0;
    let cuotasTotales = 0;
    let proxima = null;
    let loteTexto = "";

    for (const v of vts) {
      totalPagado += Number(v.anticipo || 0);

      if (!loteTexto && v.lote) {
        const mz = v.lote.manzana?.nombre ? ` · ${v.lote.manzana.nombre}` : "";

        loteTexto = `${v.lote.nombre ?? ""}${mz}`.trim();
      }

      const cs = (cuotasByVenta.get(v.id) || [])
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
        } else if (!proxima) {
          proxima = c;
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
      proxima,
    };
  };

  // Clientes visibles: una fila por cada lote adquirido.
  const visibles = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filas = [];

    for (const cliente of clientes) {
      const ventasCliente = ventasByComprador.get(cliente.id) || [];

      if (ventasCliente.length === 0) {
        filas.push({
          cliente,
          ventaId: null,
          loteTexto: "Sin lote asignado",
          filaId: `${cliente.id}-sin-venta`,
        });

        continue;
      }

      for (const venta of ventasCliente) {
        const mz = venta.lote?.manzana?.nombre
          ? ` · ${venta.lote.manzana.nombre}`
          : "";

        const loteTexto = venta.lote
          ? `${venta.lote.nombre ?? ""}${mz}`.trim()
          : "Sin lote asignado";

        filas.push({
          cliente,
          ventaId: venta.id,
          loteTexto,
          filaId: `${cliente.id}-venta-${venta.id}`,
        });
      }
    }

    const filtradas = filas.filter(({ cliente, loteTexto }) =>
      `${cliente.nombre} ${cliente.apellido} ${cliente.dni} ${cliente.email} ${loteTexto}`
        .toLowerCase()
        .includes(q),
    );

    return filtradas.sort((a, b) =>
      `${a.cliente.apellido ?? ""} ${a.cliente.nombre ?? ""}`.localeCompare(
        `${b.cliente.apellido ?? ""} ${b.cliente.nombre ?? ""}`,
        "es",
        { sensitivity: "base" },
      ),
    );
  }, [clientes, ventasByComprador, query]);

  // Abrir detalle del cliente.
  const editarCliente = (cliente, ventaId = null) => {
    setSelected({
      cliente,
      ventaId,
    });
  };

  // Confirmar eliminación.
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

  // Mostrar detalle del cliente seleccionado.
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

  // Lista principal de clientes.
  return (
    <div className="clients-container">
      <PageHeading
        title="Clientes"
        description="Accedé al perfil, estado de cuenta y lote adjudicado."
        action={
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="clients-element-plus" />
            Crear cliente
          </Button>
        }
      />

      {loadError && <div className="clients-alert">{loadError}</div>}

      <div className="clients-element-1">
        <div className="clients-element-2">
          <div className="clients-element-3">
            <Search className="clients-element-4" />

            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por DNI (sin puntos), nombre o mail"
              className="clients-element-5"
            />
          </div>
        </div>

        <div className="clients-element-6">
          {loading && <div className="clients-empty">Cargando clientes…</div>}

          {!loading && visibles.length === 0 && (
            <div className="clients-empty">No hay clientes para mostrar.</div>
          )}

          {!loading &&
            visibles.map(({ cliente: c, loteTexto, filaId, ventaId }) => {
              const r = resumenCliente(c.id, ventaId);

              return (
                <div
                  key={filaId}
                  className="clients-element-7"
                  role="button"
                  tabIndex={0}
                  aria-label={`Ver detalle de ${c.nombre} ${c.apellido} - ${loteTexto}`}
                  onClick={() =>
                    setSelected({
                      cliente: c,
                      ventaId,
                      loteTexto,
                    })
                  }
                  onKeyDown={(e) => {
                    if (
                      e.target !== e.currentTarget ||
                      (e.key !== "Enter" && e.key !== " ")
                    ) {
                      return;
                    }

                    e.preventDefault();

                    setSelected({
                      cliente: c,
                      ventaId,
                      loteTexto,
                    });
                  }}
                >
                  <div className="clients-element-8">
                    <span className="clients-element-9">
                      {initials(c.nombre, c.apellido)}
                    </span>

                    <span className="clients-name-info">
                      <strong className="clients-element-10">
                        {c.nombre} {c.apellido}
                      </strong>

                      <span className="clients-element-11">
                        DNI {c.dni} · {loteTexto}
                      </span>
                    </span>
                  </div>

                  <div className="clients-element-12">
                    <span className="clients-payment">
                      <strong className="clients-element-13">
                        {money(r.totalPagado)}
                      </strong>

                      <span className="clients-element-14">Pagado</span>
                    </span>

                    <span className="clients-payment">
                      <strong className="clients-element-13 clients-deuda">
                        {money(r.deuda)}
                      </strong>

                      <span className="clients-element-14">Debe</span>
                    </span>

                    <div
                      className="clients-card-actions"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="clients-icon-btn"
                        aria-label={`Modificar ${c.nombre} ${c.apellido}`}
                        title="Modificar"
                        onClick={() => editarCliente(c, ventaId)}
                      >
                        <Pencil className="clients-icon" />
                      </button>

                      <button
                        type="button"
                        className="clients-icon-btn clients-icon-btn-danger"
                        aria-label={`Eliminar ${c.nombre} ${c.apellido}`}
                        title="Eliminar"
                        onClick={() => {
                          setDeleteError("");
                          setDeleteTarget(c);
                        }}
                      >
                        <Trash2 className="clients-icon" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
        </div>
      </div>

      {/* Modal para crear clientes. */}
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

      {/* Modal para eliminar clientes. */}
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
    telefono: cliente.telefono || "",
    telefono2: cliente.telefono2 || "",
    email: cliente.email || "",
    email2: cliente.email2 || "",
    domicilio: cliente.domicilio || "",
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (k) => (e) => {
    const val = e.target.value;

    setForm((f) => ({
      ...f,
      [k]:
        k === "dni" || k === "telefono" || k === "telefono2"
          ? soloNumeros(val)
          : val,
    }));
  };

  // Guardar cambios.
  const guardar = async () => {
    setError("");

    if (
      !form.nombre.trim() ||
      !form.apellido.trim() ||
      !form.dni.trim() ||
      !form.telefono.trim() ||
      !form.email.trim()
    ) {
      setError("Completá nombre, apellido, DNI, teléfono y mail.");
      return;
    }

    if (form.dni.length < 7 || form.dni.length > 8) {
      setError("El DNI debe tener entre 7 y 8 números.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError("Ingresá un correo electrónico válido.");
      return;
    }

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
      setError(err?.message || "No se pudieron guardar los cambios.");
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
        `con vencimiento el ${prox.fechaVencimiento} por ${money(prox.importe)}. ` +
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
              {money(resumen.deuda)}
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
                ? `Próx. vence ${resumen.proxima.fechaVencimiento}`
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
          {[
            ["nombre", "Nombre"],
            ["apellido", "Apellido"],
            ["dni", "DNI"],
            ["telefono", "Teléfono"],
            ["telefono2", "Teléfono 2"],
            ["email", "Mail"],
            ["email2", "Mail 2"],
            ["domicilio", "Domicilio"],
          ].map(([key, label]) => (
            <label
              className={`clients-field ${
                key === "email" || key === "email2" || key === "domicilio"
                  ? "clients-field-full"
                  : ""
              }`}
              key={key}
            >
              <span className="clients-field-label">{label}</span>

              <input
                className="clients-input"
                value={form[key]}
                onChange={set(key)}
                type={key.startsWith("email") ? "email" : "text"}
                placeholder={label}
              />
            </label>
          ))}
        </div>

        {error && <div className="clients-alert">{error}</div>}

        <div className="clients-form-actions">
          <Button variant="outline" onClick={onBack} disabled={saving}>
            Cancelar
          </Button>

          <Button onClick={guardar} disabled={saving}>
            <Save className="clients-element-plus" />
            {saving ? "Guardando..." : "Guardar cambios"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// MODAL CREAR CLIENTE.
function CreateClientModal({ roleId, clientes = [], onClose, onCreated }) {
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

  const set = (k) => (e) => {
    const val = e.target.value;

    const value =
      k === "dni"
        ? soloNumeros(val).slice(0, 8)
        : k === "telefono" || k === "telefono2"
          ? soloNumeros(val)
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

    const dniExistente = clientes.some(
      (cliente) =>
        soloNumeros(cliente.dni) === form.dni.trim() && form.dni.trim() !== "",
    );

    if (dniExistente) {
      errors.dni = "Ya existe un cliente registrado con este DNI.";
    }

    setFieldErrors(errors);

    return Object.keys(errors).length === 0;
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
    <label className="clients-field" key={key}>
      <span className="clients-field-label">{label}</span>

      <input
        className={`clients-input ${
          fieldErrors[key] ? "clients-input-error" : ""
        }`}
        value={form[key]}
        onChange={set(key)}
        placeholder={placeholder}
        type={options.type || "text"}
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
    <div
      className="clients-modal-overlay"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div className="clients-modal" onClick={(e) => e.stopPropagation()}>
        <h3 className="clients-modal-title">Crear cliente</h3>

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
