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

  // Cliente seleccionado para ver o editar.
  const [selected, setSelected] = useState(null);

  // Modal para crear clientes.
  const [showCreate, setShowCreate] = useState(false);

  // Eliminación.
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  // Carga de datos del backend.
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
          `${a.apellido ?? ""} ${a.nombre ?? ""}`
            .trim()
            .localeCompare(
              `${b.apellido ?? ""} ${b.nombre ?? ""}`.trim(),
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

  // Cuotas agrupadas por venta.
  const cuotasByVenta = useMemo(() => {
    const map = new Map();

    for (const c of cuotas) {
      const vid = c.ventaId ?? c.venta?.id;

      if (vid == null) continue;

      if (!map.has(vid)) map.set(vid, []);

      map.get(vid).push(c);
    }

    return map;
  }, [cuotas]);

  // Ventas agrupadas por comprador.
  const ventasByComprador = useMemo(() => {
    const map = new Map();

    for (const v of ventas) {
      const cid = v.compradorId ?? v.comprador?.id;

      if (cid == null) continue;

      if (!map.has(cid)) map.set(cid, []);

      map.get(cid).push(v);
    }

    return map;
  }, [ventas]);

  // Resumen de cuenta por cliente.
  const resumenCliente = (clientId) => {
    const vts = ventasByComprador.get(clientId) || [];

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
          cuotasPagas += 1;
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

  // Búsqueda de clientes.
  const visibles = useMemo(() => {
    const q = query.trim().toLowerCase();

    if (!q) return clientes;

    return clientes.filter((c) =>
      `${c.nombre} ${c.apellido} ${c.dni} ${c.email}`.toLowerCase().includes(q),
    );
  }, [clientes, query]);

  // Abrir detalle del cliente.
  const editarCliente = (cliente) => {
    setSelected(cliente);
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

  // Si hay un cliente seleccionado, mostramos su detalle.
  if (selected) {
    return (
      <ClientDetail
        cliente={selected}
        resumen={resumenCliente(selected.id)}
        onBack={() => setSelected(null)}
        onSaved={async () => {
          await reload();
          setSelected(null);
        }}
      />
    );
  }

  // Lista de clientes.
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
            visibles.map((c) => {
              const r = resumenCliente(c.id);

              return (
                <div
                  key={c.id}
                  className="clients-element-7"
                  role="button"
                  tabIndex={0}
                  aria-label={`Ver detalle de ${c.nombre} ${c.apellido}`}
                  onClick={() => setSelected(c)}
                  onKeyDown={(e) => {
                    if (
                      e.target !== e.currentTarget ||
                      (e.key !== "Enter" && e.key !== " ")
                    ) {
                      return;
                    }

                    e.preventDefault();
                    setSelected(c);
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
                        DNI {c.dni} · {r.lote}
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
                        onClick={() => editarCliente(c)}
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

      {showCreate && (
        <CreateClientModal
          roleId={clienteRoleId}
          onClose={() => setShowCreate(false)}
          onCreated={async () => {
            setShowCreate(false);
            await reload();
          }}
        />
      )}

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
  const [ok, setOk] = useState("");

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

  // Guardar cambios del cliente.
  const guardar = async () => {
    setError("");
    setOk("");

    if (
      !form.nombre.trim() ||
      !form.apellido.trim() ||
      !form.dni.trim() ||
      !form.telefono.trim() ||
      !form.email.trim()
    ) {
      setError(
        "Completá todos los campos (nombre, apellido, DNI, teléfono y mail).",
      );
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

      setOk("Cambios guardados.");
      await onSaved();
    } catch (err) {
      setError(err?.message || "No se pudieron guardar los cambios.");
    } finally {
      setSaving(false);
    }
  };

  // Aviso por WhatsApp de la próxima cuota.
  const avisarWhatsapp = () => {
    const tel = soloNumeros(cliente.telefono);
    const prox = resumen.proxima;
    const nombre = cliente.nombre || "cliente";

    let texto;

    if (prox) {
      texto =
        `Hola ${nombre}, te recordamos que tenés la cuota N° ${prox.numero} ` +
        `con vencimiento el ${prox.fechaVencimiento} por ${money(prox.importe)}. ` +
        `¡Gracias!`;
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

        {/* Resumen del estado de cuenta. */}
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

            <span className="clients-resumen-detalle">saldo pendiente</span>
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

        {/* Formulario editable. */}
        <div className="clients-form">
          <label className="clients-field">
            <span className="clients-field-label">Nombre</span>

            <input
              className="clients-input"
              value={form.nombre}
              onChange={set("nombre")}
              placeholder="Nombre"
            />
          </label>

          <label className="clients-field">
            <span className="clients-field-label">Apellido</span>

            <input
              className="clients-input"
              value={form.apellido}
              onChange={set("apellido")}
              placeholder="Apellido"
            />
          </label>

          <label className="clients-field">
            <span className="clients-field-label">DNI</span>

            <input
              className="clients-input"
              value={form.dni}
              minLength={7}
              maxLength={8}
              onChange={set("dni")}
              inputMode="numeric"
              placeholder="DNI sin puntos"
            />
          </label>

          <label className="clients-field">
            <span className="clients-field-label">Teléfono</span>

            <input
              className="clients-input"
              value={form.telefono}
              minLength={8}
              maxLength={14}
              onChange={set("telefono")}
              inputMode="numeric"
              placeholder="Teléfono"
            />
          </label>

          <label className="clients-field">
            <span className="clients-field-label">Teléfono 2</span>

            <input
              className="clients-input"
              value={form.telefono2}
              maxLength={14}
              onChange={set("telefono2")}
              inputMode="numeric"
              placeholder="Opcional"
            />
          </label>

          <label className="clients-field clients-field-full">
            <span className="clients-field-label">Mail</span>

            <input
              className="clients-input"
              value={form.email}
              onChange={set("email")}
              type="email"
              placeholder="correo@ejemplo.com"
            />
          </label>

          <label className="clients-field clients-field-full">
            <span className="clients-field-label">Mail 2</span>

            <input
              className="clients-input"
              value={form.email2}
              onChange={set("email2")}
              type="email"
              placeholder="Opcional"
            />
          </label>

          <label className="clients-field clients-field-full">
            <span className="clients-field-label">Domicilio</span>

            <input
              className="clients-input"
              value={form.domicilio}
              onChange={set("domicilio")}
              placeholder="Domicilio (opcional)"
            />
          </label>
        </div>

        {error && <div className="clients-alert">{error}</div>}

        {ok && <div className="clients-ok">{ok}</div>}

        <div className="clients-form-actions">
          <Button variant="outline" onClick={onBack} disabled={saving}>
            Cancelar
          </Button>

          <Button onClick={guardar} disabled={saving}>
            <Save className="clients-element-plus" />
            {saving ? "Guardando…" : "Guardar cambios"}
          </Button>
        </div>
      </div>
    </div>
  );
}
// MODAL CREAR CLIENTE.
function CreateClientModal({ roleId, onClose, onCreated }) {
  const [form, setForm] = useState({
    nombre: "",
    apellido: "",
    dni: "",
    telefono: "",
    telefono2: "",
    email: "",
    email2: "",
    domicilio: "",
    password: "",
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

  // Validaciones del formulario.
  const validarFormulario = () => {
    const errors = {};

    if (form.nombre.trim().length < 2) {
      errors.nombre = "El nombre debe tener al menos 2 caracteres.";
    }

    if (form.apellido.trim().length < 2) {
      errors.apellido = "El apellido debe tener al menos 2 caracteres.";
    }

    if (!form.dni.trim()) {
      errors.dni = "El DNI es obligatorio.";
    } else if (form.dni.length < 7) {
      errors.dni = "El DNI debe tener al menos 7 números.";
    } else if (form.dni.length > 8) {
      errors.dni = "El DNI no puede tener más de 8 números.";
    }

    if (!form.telefono.trim()) {
      errors.telefono = "Ingresá el teléfono.";
    } else if (form.telefono.length < 8 || form.telefono.length > 14) {
      errors.telefono = "El teléfono debe tener entre 8 y 14 números.";
    }

    if (!form.email.trim()) {
      errors.email = "Ingresá el correo electrónico.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errors.email = "Ingresá un correo electrónico válido.";
    }

    if (
      form.email2.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email2.trim())
    ) {
      errors.email2 = "Ingresá un correo electrónico válido.";
    }

    if (
      form.telefono2.trim() &&
      (form.telefono2.length < 8 || form.telefono2.length > 14)
    ) {
      errors.telefono2 = "El teléfono debe tener entre 8 y 14 números.";
    }

    if (form.password.trim() && form.password.trim().length < 6) {
      errors.password = "La contraseña debe tener al menos 6 caracteres.";
    }

    setFieldErrors(errors);

    return Object.keys(errors).length === 0;
  };

  // Crear cliente en el backend.
  const crear = async () => {
    setError("");

    if (saving) return;

    if (!validarFormulario()) return;

    if (!roleId) {
      setError(
        "No se encontró el rol Cliente en el sistema. Verificá que estén cargados los datos iniciales.",
      );
      return;
    }

    setSaving(true);

    try {
      const datos = {
        roleId,
        nombre: form.nombre.trim(),
        apellido: form.apellido.trim(),
        dni: form.dni.trim(),
        telefono: form.telefono.trim(),
        telefono2: form.telefono2.trim() || null,
        email: form.email.trim(),
        email2: form.email2.trim() || null,
        domicilio: form.domicilio.trim() || null,
      };

      // Si se ingresa contraseña, se envía.
      // Si queda vacía, el backend genera una provisoria.
      if (form.password.trim()) {
        datos.password = form.password.trim();
      }

      await api.createUsuario(datos);

      await onCreated();
    } catch (err) {
      setError(
        err?.message ||
          "No se pudo crear el cliente. Revisá los datos e intentá nuevamente.",
      );
    } finally {
      setSaving(false);
    }
  };

  const errorInputClass = (field) =>
    fieldErrors[field] ? " clients-input-error" : "";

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
          <label className="clients-field">
            <span className="clients-field-label">Nombre *</span>

            <input
              className={`clients-input${errorInputClass("nombre")}`}
              value={form.nombre}
              onChange={set("nombre")}
              autoComplete="given-name"
              aria-invalid={Boolean(fieldErrors.nombre)}
              aria-describedby={
                fieldErrors.nombre ? "create-nombre-error" : undefined
              }
            />

            {fieldErrors.nombre && (
              <span id="create-nombre-error" className="clients-field-error">
                {fieldErrors.nombre}
              </span>
            )}
          </label>

          <label className="clients-field">
            <span className="clients-field-label">Apellido *</span>

            <input
              className={`clients-input${errorInputClass("apellido")}`}
              value={form.apellido}
              onChange={set("apellido")}
              autoComplete="family-name"
              aria-invalid={Boolean(fieldErrors.apellido)}
              aria-describedby={
                fieldErrors.apellido ? "create-apellido-error" : undefined
              }
            />

            {fieldErrors.apellido && (
              <span id="create-apellido-error" className="clients-field-error">
                {fieldErrors.apellido}
              </span>
            )}
          </label>

          <label className="clients-field">
            <span className="clients-field-label">
              DNI * (sin puntos, máximo 8 números)
            </span>

            <input
              className={`clients-input${errorInputClass("dni")}`}
              value={form.dni}
              onChange={set("dni")}
              inputMode="numeric"
              minLength={7}
              maxLength={8}
              required
              aria-invalid={Boolean(fieldErrors.dni)}
              aria-describedby={
                fieldErrors.dni ? "create-dni-error" : undefined
              }
            />

            {fieldErrors.dni && (
              <span id="create-dni-error" className="clients-field-error">
                {fieldErrors.dni}
              </span>
            )}
          </label>

          <label className="clients-field">
            <span className="clients-field-label">Teléfono *</span>

            <input
              className={`clients-input${errorInputClass("telefono")}`}
              value={form.telefono}
              onChange={set("telefono")}
              minLength={8}
              maxLength={14}
              inputMode="numeric"
              autoComplete="tel"
              aria-invalid={Boolean(fieldErrors.telefono)}
              aria-describedby={
                fieldErrors.telefono ? "create-telefono-error" : undefined
              }
            />

            {fieldErrors.telefono && (
              <span id="create-telefono-error" className="clients-field-error">
                {fieldErrors.telefono}
              </span>
            )}
          </label>

          <label className="clients-field">
            <span className="clients-field-label">Teléfono 2</span>

            <input
              className={`clients-input${errorInputClass("telefono2")}`}
              value={form.telefono2}
              onChange={set("telefono2")}
              maxLength={14}
              inputMode="numeric"
              autoComplete="tel"
              placeholder="Opcional"
              aria-invalid={Boolean(fieldErrors.telefono2)}
              aria-describedby={
                fieldErrors.telefono2 ? "create-telefono2-error" : undefined
              }
            />

            {fieldErrors.telefono2 && (
              <span id="create-telefono2-error" className="clients-field-error">
                {fieldErrors.telefono2}
              </span>
            )}
          </label>

          <label className="clients-field clients-field-full">
            <span className="clients-field-label">Correo electrónico *</span>

            <input
              className={`clients-input${errorInputClass("email")}`}
              value={form.email}
              onChange={set("email")}
              type="email"
              autoComplete="email"
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={
                fieldErrors.email ? "create-email-error" : undefined
              }
            />

            {fieldErrors.email && (
              <span id="create-email-error" className="clients-field-error">
                {fieldErrors.email}
              </span>
            )}
          </label>

          <label className="clients-field clients-field-full">
            <span className="clients-field-label">Correo electrónico 2</span>

            <input
              className={`clients-input${errorInputClass("email2")}`}
              value={form.email2}
              onChange={set("email2")}
              type="email"
              autoComplete="email"
              placeholder="Opcional"
              aria-invalid={Boolean(fieldErrors.email2)}
              aria-describedby={
                fieldErrors.email2 ? "create-email2-error" : undefined
              }
            />

            {fieldErrors.email2 && (
              <span id="create-email2-error" className="clients-field-error">
                {fieldErrors.email2}
              </span>
            )}
          </label>

          <label className="clients-field clients-field-full">
            <span className="clients-field-label">Domicilio</span>

            <input
              className="clients-input"
              value={form.domicilio}
              onChange={set("domicilio")}
              autoComplete="street-address"
              placeholder="Opcional"
            />
          </label>

          <label className="clients-field clients-field-full">
            <span className="clients-field-label">
              Contraseña (opcional, mínimo 6 caracteres)
            </span>

            <input
              className={`clients-input${errorInputClass("password")}`}
              value={form.password}
              onChange={set("password")}
              type="password"
              autoComplete="new-password"
              placeholder="Si la dejás vacía se genera automáticamente"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={
                fieldErrors.password ? "create-password-error" : undefined
              }
            />

            {fieldErrors.password && (
              <span id="create-password-error" className="clients-field-error">
                {fieldErrors.password}
              </span>
            )}
          </label>
        </div>

        {error && <div className="clients-alert">{error}</div>}

        <div className="clients-form-actions">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>

          <Button onClick={crear} disabled={saving}>
            {saving ? "Creando…" : "Crear cliente"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default Clients;
