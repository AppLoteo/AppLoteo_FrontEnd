// @ts-nocheck
import { useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Search, Trash2, X } from "lucide-react";
import Button from "../components/Button.tsx";
import * as api from "../lib/api.ts";
import { canonicalRole } from "../lib/roles.ts";
import "./Users.css";

// Solo numeros (DNI y telefono)
const soloNumeros = (s) => String(s ?? "").replace(/[^0-9]/g, "");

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
  const [query, setQuery] = useState("");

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
      ["ADMIN", "VENTAS", "COBRANZA", "REPORTES"].includes(
        canonicalRole(r.nombre),
      ),
    );
  }, [roles]);

  const visibles = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return usuarios;
    return usuarios.filter((u) =>
      `${u.nombre} ${u.apellido} ${u.dni} ${u.email} ${rolLabel(u.role)}`
        .toLowerCase()
        .includes(q),
    );
  }, [usuarios, query]);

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

      <div className="users-search">
        <Search className="users-search-icon" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por nombre, DNI, mail o rol"
          className="users-search-input"
        />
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
        <div className="users-modal-overlay" onClick={() => setToDelete(null)}>
          <div
            className="users-modal users-modal-small"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="users-modal-title">Eliminar usuario</h3>
            <p className="users-modal-sub">
              ¿Seguro que querés eliminar a {toDelete.nombre}{" "}
              {toDelete.apellido}? Esta acción no se puede deshacer.
            </p>
            <div className="users-modal-actions">
              <Button variant="outline" onClick={() => setToDelete(null)}>
                Cancelar
              </Button>
              <Button variant="danger" onClick={eliminar}>
                Eliminar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// =====================================================
// MODAL CREAR / EDITAR USUARIO
// =====================================================

function UserModal({ title, roles, usuario, onClose, onSaved }) {
  const editando = !!usuario;

  const [form, setForm] = useState({
    nombre: usuario?.nombre || "",
    apellido: usuario?.apellido || "",
    dni: usuario?.dni || "",
    email: usuario?.email || "",
    telefono: usuario?.telefono || "",
    roleId: usuario?.roleId || roles?.[0]?.id || "",
    password: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (k) => (e) => {
    const val = e.target.value;
    setForm((f) => ({
      ...f,
      [k]: k === "dni" || k === "telefono" ? soloNumeros(val) : val,
    }));
  };

  const guardar = async () => {
    setError("");
    if (!form.nombre.trim() || !form.apellido.trim()) {
      setError("Nombre y apellido son obligatorios.");
      return;
    }
    if (form.dni.trim().length < 5) {
      setError("Ingresá un DNI válido (al menos 5 números).");
      return;
    }
    if (!form.email.trim()) {
      setError("El mail es obligatorio.");
      return;
    }
    if (!form.roleId) {
      setError("Seleccioná un rol.");
      return;
    }
    if (!editando && form.password.trim().length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres.");
      return;
    }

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
      setError(err?.message || "No se pudo guardar el usuario.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="users-modal-overlay" onClick={onClose}>
      <div className="users-modal" onClick={(e) => e.stopPropagation()}>
        <div className="users-modal-head">
          <h3 className="users-modal-title">{title}</h3>
          <button type="button" className="users-action" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="users-form">
          <label className="users-field">
            <span>Nombre *</span>
            <input
              className="users-input"
              value={form.nombre}
              onChange={set("nombre")}
            />
          </label>
          <label className="users-field">
            <span>Apellido *</span>
            <input
              className="users-input"
              value={form.apellido}
              onChange={set("apellido")}
            />
          </label>
          <label className="users-field">
            <span>DNI * (sin puntos)</span>
            <input
              className="users-input"
              value={form.dni}
              onChange={set("dni")}
              inputMode="numeric"
            />
          </label>
          <label className="users-field">
            <span>Teléfono</span>
            <input
              className="users-input"
              value={form.telefono}
              onChange={set("telefono")}
              inputMode="numeric"
            />
          </label>
          <label className="users-field users-field-full">
            <span>Mail *</span>
            <input
              className="users-input"
              value={form.email}
              onChange={set("email")}
              type="email"
            />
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
                      onChange={() =>
                        setForm((f) => ({ ...f, roleId: r.id }))
                      }
                    />
                    <span>{rolLabel(r.nombre)}</span>
                  </label>
                );
              })}
              {roles.length === 0 && (
                <small>No hay roles disponibles.</small>
              )}
            </div>
          </div>

          <label className="users-field users-field-full">
            <span>
              {editando
                ? "Contraseña (dejar vacío para no cambiarla)"
                : "Contraseña * (mínimo 6 caracteres)"}
            </span>
            <input
              className="users-input"
              value={form.password}
              onChange={set("password")}
              type="text"
            />
          </label>
        </div>

        {error && <div className="users-alert">{error}</div>}

        <div className="users-modal-actions">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={guardar}>
            {saving ? "Guardando…" : editando ? "Guardar cambios" : "Crear usuario"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default Users;
