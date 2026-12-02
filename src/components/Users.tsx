// @ts-nocheck
import { useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import Button from "../components/Button.tsx";
import * as api from "../lib/api.ts";
import { canonicalRole } from "../lib/roles.ts";
import { useDialogBehavior } from "../lib/useDialogBehavior.ts";
import "./Users.css";

// Solo numeros (DNI y telefono)
const soloNumeros = (s) => String(s ?? "").replace(/[^0-9]/g, "");

const normalizarBusqueda = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

const initials = (nombre, apellido) => {
  const a = String(nombre || "").trim()[0] || "";
  const b = String(apellido || "").trim()[0] || "";
  return (a + b).toUpperCase() || "US";
};

// Etiqueta linda para el rol
const rolLabel = (role) => {
  const r = canonicalRole(role);
  if (r === "ADMIN") return "Administrador";
  if (r === "VENTAS") return "Ventas";
  if (r === "COBRANZA") return "Cobranza";
  if (r === "VENTAS_COBRANZA") return "Ventas/Cobranza";
  if (r === "CLIENTE") return "Cliente";
  if (r === "REPORTES") return "Reportes";
  return role || "-";
};

function Users({ setView }: { setView: (view: string) => void }) {
  const [usuarios, setUsuarios] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [filtroNombre, setFiltroNombre] = useState("");
  const [filtroDni, setFiltroDni] = useState("");
  const [filtroTelefono, setFiltroTelefono] = useState("");
  const [filtroEmail, setFiltroEmail] = useState("");
  const [filtroRol, setFiltroRol] = useState("");

  // modal crear / editar  (null = cerrado)
  const [editing, setEditing] = useState(null);
  const [showCreate, setShowCreate] = useState(false);

  // confirmar eliminar
  const [toDelete, setToDelete] = useState(null);

  const reload = async () => {
    setLoading(true);
    setError("");
    try {
      const [us, rs] = await Promise.all([api.getUsuarios(), api.getRoles()]);
      setUsuarios(us.map(api.mapUsuario));
      setRoles(rs);
    } catch (err) {
      setError(
        err?.message ||
          "No se pudieron cargar los usuarios. Verificá que el backend esté encendido.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reload();
  }, []);

  // Roles que se pueden asignar desde acá (los operativos)
  const rolesAsignables = useMemo(() => {
    return roles.filter((r) =>
      ["ADMIN", "VENTAS", "VENTAS_COBRANZA", "COBRANZA", "REPORTES"].includes(
        canonicalRole(r.nombre),
      ),
    );
  }, [roles]);

  const opcionesRol = useMemo(() => {
    const valores = new Set([
      "ADMIN",
      "VENTAS",
      "VENTAS_COBRANZA",
      "COBRANZA",
      "REPORTES",
      "CLIENTE",
    ]);
    usuarios.forEach((u) => {
      const rol = canonicalRole(u.role);
      if (rol) valores.add(rol);
    });
    roles.forEach((r) => {
      const rol = canonicalRole(r.nombre);
      if (rol) valores.add(rol);
    });
    return [...valores]
      .sort((a, b) => rolLabel(a).localeCompare(rolLabel(b), "es"))
      .map((value) => ({ value, label: rolLabel(value) }));
  }, [usuarios, roles]);

  const visibles = useMemo(() => {
    const nombre = normalizarBusqueda(filtroNombre);
    const dni = soloNumeros(filtroDni);
    const telefono = soloNumeros(filtroTelefono);
    const email = normalizarBusqueda(filtroEmail);
    return usuarios.filter((u) => {
      if (
        nombre &&
        !normalizarBusqueda(`${u.nombre} ${u.apellido}`).includes(nombre)
      )
        return false;
      if (dni && !soloNumeros(u.dni).includes(dni)) return false;
      if (
        telefono &&
        !soloNumeros(`${u.telefono ?? ""} ${u.telefono2 ?? ""}`).includes(
          telefono,
        )
      )
        return false;
      if (
        email &&
        !normalizarBusqueda(`${u.email ?? ""} ${u.email2 ?? ""}`).includes(email)
      )
        return false;
      if (filtroRol && canonicalRole(u.role) !== filtroRol) return false;
      return true;
    });
  }, [usuarios, filtroNombre, filtroDni, filtroTelefono, filtroEmail, filtroRol]);

  const limpiarFiltros = () => {
    setFiltroNombre("");
    setFiltroDni("");
    setFiltroTelefono("");
    setFiltroEmail("");
    setFiltroRol("");
  };

  const eliminar = async () => {
    if (!toDelete) return;
    setError("");
    setOk("");
    try {
      await api.deleteUsuario(toDelete.id);
      setToDelete(null);
      setOk("Usuario eliminado.");
      await reload();
    } catch (err) {
      setToDelete(null);
      setError(
        err?.message ||
          "No se pudo eliminar el usuario (puede tener ventas o cobros asociados).",
      );
    }
  };

  return (
    <div className="users-container">
      {/* ******************************
      **********************************
      PARA CUANDO SE VAYA A SUBIR EN UN HOSTING
      BORRAR LOS COMENTARIOS ACÁ Y EN EL IMPORT PARA QUE SE MUESTRE EL MODAL EN CONSTRUCCION
      Y COMENTAR TODO EL RESTO DEL CODIGO
      
      import SectionInConstruction from "../components/SectionInConstruction.js";

      <SectionInConstruction />
      
      */}

      <div className="users-head">
        <div>
          <p className="users-eyebrow">Personas del sistema</p>
          <h1 className="users-title">Usuarios</h1>
          <p className="users-sub">
            Creá y administrá los usuarios operativos (administrador, ventas,
            cobranza y reportes).
          </p>
        </div>

        <Button onClick={() => setShowCreate(true)}>
          <Plus className="users-icon" />
          Crear usuario
        </Button>
      </div>

      {error && <div className="users-alert">{error}</div>}
      {ok && <div className="users-ok">{ok}</div>}

      <div className="users-filters">
        <label className="users-filter-field">
          <span>Nombre y apellido</span>
          <input
            value={filtroNombre}
            onChange={(e) => setFiltroNombre(e.target.value)}
            placeholder="Nombre y apellido"
          />
        </label>
        <label className="users-filter-field">
          <span>DNI</span>
          <input
            value={filtroDni}
            onChange={(e) => setFiltroDni(soloNumeros(e.target.value).slice(0, 8))}
            placeholder="Sin puntos"
            inputMode="numeric"
          />
        </label>
        <label className="users-filter-field">
          <span>Teléfono</span>
          <input
            value={filtroTelefono}
            onChange={(e) => setFiltroTelefono(soloNumeros(e.target.value))}
            placeholder="Teléfono"
            inputMode="numeric"
          />
        </label>
        <label className="users-filter-field">
          <span>Mail</span>
          <input
            type="email"
            value={filtroEmail}
            onChange={(e) => setFiltroEmail(e.target.value)}
            placeholder="Correo electrónico"
          />
        </label>
        <label className="users-filter-field">
          <span>Rol</span>
          <select
            value={filtroRol}
            onChange={(e) => setFiltroRol(e.target.value)}
          >
            <option value="">Todos los roles</option>
            {opcionesRol.map((rol) => (
              <option key={rol.value} value={rol.value}>
                {rol.label}
              </option>
            ))}
          </select>
        </label>
        <Button type="button" variant="outline" onClick={limpiarFiltros}>
          Limpiar filtros
        </Button>
      </div>

      <div className="users-result-count">
        {visibles.length} resultado(s)
      </div>

      <div className="users-list">
        {loading && <div className="users-empty">Cargando usuarios…</div>}

        {!loading && visibles.length === 0 && (
          <div className="users-empty">No hay usuarios para mostrar.</div>
        )}

        {!loading &&
          visibles.map((u) => (
            <div key={u.id} className="users-row">
              <div className="users-row-main">
                <span className="users-avatar">
                  {initials(u.nombre, u.apellido)}
                </span>
                <div>
                  <strong className="users-name">
                    {u.nombre} {u.apellido}
                  </strong>
                  <span className="users-meta">
                    DNI {u.dni} · {u.email || "sin mail"}
                  </span>
                </div>
              </div>

              <span className="users-role">{rolLabel(u.role)}</span>

              <div className="users-actions">
                <button
                  type="button"
                  className="users-action"
                  title="Editar"
                  onClick={() => setEditing(u)}
                >
                  <Pencil size={18} />
                </button>
                <button
                  type="button"
                  className="users-action users-action-danger"
                  title="Eliminar"
                  onClick={() => setToDelete(u)}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
          ))}
      </div>

      {/* ============ MODAL CREAR ============ */}
      {showCreate && (
        <UserModal
          title="Crear usuario"
          roles={rolesAsignables}
          usuarios={usuarios}
          onClose={() => setShowCreate(false)}
          onSaved={async () => {
            setShowCreate(false);
            setOk("Usuario creado.");
            await reload();
          }}
        />
      )}

      {/* ============ MODAL EDITAR ============ */}
      {editing && (
        <UserModal
          title="Editar usuario"
          roles={rolesAsignables}
          usuario={editing}
          usuarios={usuarios}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            setOk("Cambios guardados.");
            await reload();
          }}
        />
      )}

      {/* ============ CONFIRMAR ELIMINAR ============ */}
      {toDelete && (
        <ConfirmDeleteUserModal
          usuario={toDelete}
          onConfirm={eliminar}
          onClose={() => setToDelete(null)}
        />
      )}
    </div>
  );
}

// =====================================================
// MODAL CREAR / EDITAR USUARIO
// =====================================================

function ConfirmDeleteUserModal({ usuario, onConfirm, onClose }) {
  useDialogBehavior(onClose);

  return (
    <div
      className="users-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Eliminar usuario"
      onClick={onClose}
    >
      <div
        className="users-modal users-modal-small"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="users-modal-head">
          <h3 className="users-modal-title">Eliminar usuario</h3>
          <button
            type="button"
            className="users-action"
            aria-label="Cerrar"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
        <p className="users-modal-sub">
          ¿Seguro que querés eliminar a {usuario.nombre} {usuario.apellido}? Esta
          acción no se puede deshacer.
        </p>
        <div className="users-modal-actions">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            Eliminar
          </Button>
        </div>
      </div>
    </div>
  );
}

function UserModal({ title, roles, usuario, usuarios = [], onClose, onSaved }) {
  const editando = !!usuario;
  useDialogBehavior(onClose);

  const [form, setForm] = useState({
    nombre: usuario?.nombre || "",
    apellido: usuario?.apellido || "",
    dni: usuario?.dni || "",
    email: usuario?.email || "",
    telefono: usuario?.telefono || "",
    roleId: usuario ? usuario.roleId : "",
    password: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState({});

  const set = (k) => (e) => {
    const val = e.target.value;
    const limpio = soloNumeros(val);
    const limitado =
      k === "dni"
        ? limpio.slice(0, 8)
        : k === "telefono"
          ? limpio.slice(0, 14)
          : val;

    setForm((f) => ({ ...f, [k]: limitado }));
    setErrors((prev) => {
      if (!prev[k]) return prev;
      const next = { ...prev };
      delete next[k];
      return next;
    });
  };

  const validar = () => {
    const next = {};
    const nombre = form.nombre.trim();
    const apellido = form.apellido.trim();
    const dni = form.dni.trim();
    const telefono = form.telefono.trim();
    const email = form.email.trim();
    const password = form.password.trim();

    if (!nombre) next.nombre = "Ingresá el nombre.";
    else if (nombre.length < 2 || nombre.length > 120)
      next.nombre = "El nombre debe tener entre 2 y 120 caracteres.";

    if (!apellido) next.apellido = "Ingresá el apellido.";
    else if (apellido.length < 2 || apellido.length > 120)
      next.apellido = "El apellido debe tener entre 2 y 120 caracteres.";

    if (!dni) next.dni = "Ingresá el DNI.";
    else if (!/^\d{7,8}$/.test(dni))
      next.dni = "El DNI debe tener entre 7 y 8 números.";
    else if (
      usuarios.some(
        (u) =>
          String(u.id) !== String(usuario?.id) && soloNumeros(u.dni) === dni,
      )
    )
      next.dni = "Ya existe un usuario con ese DNI.";

    if (!telefono) next.telefono = "Ingresá el teléfono.";
    else if (!/^\d{8,14}$/.test(telefono))
      next.telefono = "El teléfono debe tener entre 8 y 14 números.";

    if (!email) next.email = "Ingresá el mail.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      next.email = "Ingresá un mail válido.";
    else if (
      usuarios.some(
        (u) =>
          String(u.id) !== String(usuario?.id) &&
          String(u.email ?? "")
            .trim()
            .toLowerCase() === email.toLowerCase(),
      )
    )
      next.email = "Ya existe un usuario con ese mail.";

    if (!form.roleId) next.roleId = "Seleccioná un rol.";

    if (!editando) {
      if (!password) next.password = "Ingresá una contraseña.";
      else if (password.length < 6)
        next.password = "La contraseña debe tener al menos 6 caracteres.";
    } else if (password && password.length < 6) {
      next.password = "La contraseña debe tener al menos 6 caracteres.";
    }

    return next;
  };

  const formValido = Object.keys(validar()).length === 0 && !saving;

  // Asocia mensajes del backend con el campo que corresponde.
  const mapBackendError = (raw) => {
    const message = String(raw ?? "");
    const lower = message.toLowerCase();
    const next = {};

    const add = (field) => {
      next[field] = next[field] ? `${next[field]} ${message}` : message;
    };

    if (lower.includes("dni")) add("dni");
    if (
      lower.includes("correo") ||
      lower.includes("mail") ||
      lower.includes("email")
    )
      add("email");
    if (lower.includes("teléfono") || lower.includes("telefono"))
      add("telefono");
    if (lower.includes("apellido")) add("apellido");
    if (lower.includes("nombre")) add("nombre");
    if (lower.includes("contraseña") || lower.includes("password"))
      add("password");
    if (lower.includes("roleid") || /\brol\b/.test(lower)) add("roleId");

    return next;
  };

  const guardar = async () => {
    const nextErrors = validar();
    setErrors(nextErrors);
    setError("");
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      if (editando) {
        const payload = {
          nombre: form.nombre.trim(),
          apellido: form.apellido.trim(),
          dni: form.dni.trim(),
          email: form.email.trim(),
          telefono: form.telefono.trim(),
          roleId: Number(form.roleId),
        };
        if (form.password.trim().length >= 6)
          payload.password = form.password.trim();
        await api.updateUsuario(usuario.id, payload);
      } else {
        await api.createUsuario({
          nombre: form.nombre.trim(),
          apellido: form.apellido.trim(),
          dni: form.dni.trim(),
          email: form.email.trim(),
          telefono: form.telefono.trim(),
          roleId: Number(form.roleId),
          password: form.password.trim(),
        });
      }
      await onSaved();
    } catch (err) {
      const message = err?.message || "No se pudo guardar el usuario.";
      const mapped = mapBackendError(message);
      setErrors(mapped);
      if (Object.keys(mapped).length === 0) setError(message);
    } finally {
      setSaving(false);
    }
  };

  const inputClass = (field) =>
    `users-input${errors[field] ? " users-input-error" : ""}`;

  const fieldError = (field) =>
    errors[field] ? (
      <span className="users-field-error">{errors[field]}</span>
    ) : null;

  return (
    <div
      className="users-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div className="users-modal" onClick={(e) => e.stopPropagation()}>
        <div className="users-modal-head">
          <h3 className="users-modal-title">{title}</h3>
          <button
            type="button"
            className="users-action"
            aria-label="Cerrar"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="users-form">
          <label className="users-field">
            <span>Nombre *</span>
            <input
              className={inputClass("nombre")}
              value={form.nombre}
              onChange={set("nombre")}
              aria-invalid={!!errors.nombre}
            />
            {fieldError("nombre")}
          </label>
          <label className="users-field">
            <span>Apellido *</span>
            <input
              className={inputClass("apellido")}
              value={form.apellido}
              onChange={set("apellido")}
              aria-invalid={!!errors.apellido}
            />
            {fieldError("apellido")}
          </label>
          <label className="users-field">
            <span>DNI * (sin puntos)</span>
            <input
              className={inputClass("dni")}
              value={form.dni}
              onChange={set("dni")}
              inputMode="numeric"
              aria-invalid={!!errors.dni}
            />
            {fieldError("dni")}
          </label>
          <label className="users-field">
            <span>Teléfono *</span>
            <input
              className={inputClass("telefono")}
              value={form.telefono}
              onChange={set("telefono")}
              inputMode="numeric"
              aria-invalid={!!errors.telefono}
            />
            {fieldError("telefono")}
          </label>
          <label className="users-field users-field-full">
            <span>Mail *</span>
            <input
              className={inputClass("email")}
              value={form.email}
              onChange={set("email")}
              type="email"
              aria-invalid={!!errors.email}
            />
            {fieldError("email")}
          </label>

          <div className="users-field users-field-full">
            <span>Rol *</span>
            <div className="users-role-options">
              {roles.map((r) => {
                const checked = String(form.roleId) === String(r.id);
                return (
                  <label key={r.id} className="users-role-option">
                    <input
                      type="radio"
                      name="roleId"
                      checked={checked}
                      onChange={() => setForm((f) => ({ ...f, roleId: r.id }))}
                    />
                    <span>{rolLabel(r.nombre)}</span>
                  </label>
                );
              })}
              {roles.length === 0 && <small>No hay roles disponibles.</small>}
            </div>
            {fieldError("roleId")}
          </div>

          <label className="users-field users-field-full">
            <span>
              {editando
                ? "Contraseña (dejar vacío para no cambiarla)"
                : "Contraseña * (mínimo 6 caracteres)"}
            </span>
            <input
              className={inputClass("password")}
              value={form.password}
              onChange={set("password")}
              type="text"
              aria-invalid={!!errors.password}
            />
            {fieldError("password")}
          </label>
        </div>

        {error && <div className="users-alert">{error}</div>}

        <div className="users-modal-actions">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={guardar} disabled={!formValido}>
            {saving
              ? "Guardando…"
              : editando
                ? "Guardar cambios"
                : "Crear usuario"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default Users;
