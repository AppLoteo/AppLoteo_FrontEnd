// @ts-nocheck

import { useEffect, useState } from "react";
import { LogOut } from "lucide-react";
import { cn } from "../lib/utils.ts";
import Button from "../components/Button.tsx";
import * as api from "../lib/api.ts";
import "./Profile.css";

const soloDigitosDni = (valor: any) =>
  String(valor ?? "")
    .replace(/\D/g, "")
    .slice(0, 8);

const fmtDni = (valor: any) => {
  const limpio = soloDigitosDni(valor);
  return limpio.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
};

function Profile({ user = {}, client = false, onBack, onLogout }) {
  const [form, setForm] = useState({
    nombre: "",
    apellido: "",
    email: "",
    telefono: "",
    dni: "",
  });

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Detectar correctamente el rol del usuario autenticado.
  const roleName =
    user?.role?.nombre ??
    user?.role?.name ??
    user?.role ??
    user?.roleName ??
    "";

  const isAdmin = !client && String(roleName).trim().toUpperCase() === "ADMIN";
  const formValido =
    isAdmin &&
    !!user?.id &&
    !saving &&
    form.nombre.trim().length > 0 &&
    form.apellido.trim().length > 0 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) &&
    soloDigitosDni(form.dni).length >= 7 &&
    soloDigitosDni(form.telefono).length >= 8;

  // Cargar los datos del administrador.
  useEffect(() => {
    setForm({
      nombre: user?.nombre ?? user?.name ?? "",
      apellido: user?.apellido ?? "",
      email: user?.email ?? "",
      telefono: user?.telefono ?? user?.phone ?? "",
      dni: soloDigitosDni(user?.dni ?? ""),
    });

    setMessage("");
    setError("");
  }, [user?.id]);

  const fullName =
    [form.nombre, form.apellido].filter(Boolean).join(" ") || "Mi perfil";

  const initials = fullName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  // Actualizar inputs.
  const updateField = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setMessage("");
    setError("");
  };

  // Guardar cambios del administrador.
  const handleSave = async (event) => {
    event?.preventDefault();

    if (!isAdmin) {
      setError("Solo los administradores pueden modificar su perfil.");
      return;
    }

    if (!user?.id) {
      setError("No se encontró el ID del administrador.");
      return;
    }

    const payload = {
      nombre: form.nombre.trim(),
      apellido: form.apellido.trim(),
      email: form.email.trim(),
      telefono: form.telefono.trim(),
      dni: soloDigitosDni(form.dni),
    };

    try {
      setSaving(true);
      setMessage("");
      setError("");

      const updated = await api.updateUsuario(user.id, payload);
      const savedUser = updated?.data ?? updated;

      const finalUser = {
        ...user,
        ...savedUser,
        ...payload,
      };

      api.setStoredUser(finalUser);

      setForm({
        nombre: finalUser.nombre ?? "",
        apellido: finalUser.apellido ?? "",
        email: finalUser.email ?? "",
        telefono: finalUser.telefono ?? "",
        dni: soloDigitosDni(finalUser.dni),
      });

      setMessage("Los cambios se guardaron correctamente.");
    } catch (err) {
      setError(err?.message || "No se pudieron guardar los cambios.");
    } finally {
      setSaving(false);
    }
  };

  // Volver a la pantalla anterior.
  const handleBack = () => {
    if (saving) return;

    if (typeof onBack === "function") {
      onBack();
    }
  };

  return (
    <div className={cn("profile-grid", client && "profile-client")}>
      <div className="profile-element-0">
        <div>
          <p className="profile-element-1">Cuenta personal</p>

          <h1 className="profile-element-2">Mi perfil</h1>

          <p className="profile-element-3">
            Información de acceso y datos del titular.
          </p>
        </div>

        {client && (
          <Button type="button" variant="outline" onClick={onLogout}>
            <LogOut className="profile-element-4" />
            Salir
          </Button>
        )}
      </div>

      <div className="profile-element-5">
        <div className="profile-element-6">
          <span className="profile-element-7">{initials || "US"}</span>

          <h2 className="profile-element-8">{fullName}</h2>

          <p className="profile-element-9">
            {client
              ? `Titular del lote ${
                  user?.lote?.nombre ?? user?.loteNombre ?? "asignado"
                }`
              : roleName || "Administrador del proyecto"}
          </p>

          <div className="profile-element-10">
            <span className="profile-element-11">
              <span className="profile-element-12">DNI</span>
              <strong>{fmtDni(form.dni) || "No registrado"}</strong>
            </span>

            <span className="profile-element-13">
              <span className="profile-element-14">Email</span>
              <strong>{form.email || "No registrado"}</strong>
            </span>
          </div>
        </div>

        <div className="profile-element-15">
          <h2 className="profile-element-16">Datos de la cuenta</h2>

          <form className="profile-element-17" onSubmit={handleSave}>
            <label className="profile-field">
              <span>Nombre</span>
              <input
                type="text"
                value={form.nombre}
                onChange={(e) => updateField("nombre", e.target.value)}
                autoComplete="given-name"
                readOnly={!isAdmin}
                required
              />
            </label>

            <label className="profile-field">
              <span>Apellido</span>
              <input
                type="text"
                value={form.apellido}
                onChange={(e) => updateField("apellido", e.target.value)}
                autoComplete="family-name"
                readOnly={!isAdmin}
                required
              />
            </label>

            <label className="profile-field">
              <span>Correo electrónico</span>
              <input
                type="email"
                value={form.email}
                onChange={(e) => updateField("email", e.target.value)}
                autoComplete="email"
                readOnly={!isAdmin}
                required
              />
            </label>

            <label className="profile-field">
              <span>Teléfono</span>
              <input
                type="tel"
                value={form.telefono}
                onChange={(e) => updateField("telefono", e.target.value)}
                autoComplete="tel"
                readOnly={!isAdmin}
              />
            </label>

            <label className="profile-field">
              <span>DNI</span>
              <input
                type="text"
                value={fmtDni(form.dni)}
                onChange={(e) =>
                  updateField("dni", soloDigitosDni(e.target.value))
                }
                inputMode="numeric"
                maxLength={10}
                readOnly={!isAdmin}
              />
            </label>

            <div className="profile-field">
              <span>Estado</span>
              <div className="profile-readonly">
                {user?.estado ?? user?.status ?? "Cuenta registrada"}
              </div>
            </div>

            {message && (
              <p
                className="profile-message profile-message-success"
                role="status"
              >
                {message}
              </p>
            )}

            {error && (
              <p className="profile-message profile-message-error" role="alert">
                {error}
              </p>
            )}

            <div className="profile-element-25">
              <Button
                type="button"
                variant="outline"
                onClick={handleBack}
                disabled={saving}
              >
                Cancelar
              </Button>

              {isAdmin && (
                <Button type="submit" disabled={!formValido}>
                  {saving ? "Guardando..." : "Guardar cambios"}
                </Button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default Profile;
