// @ts-nocheck
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck, Eye, EyeOff } from "lucide-react";

import Button from "../components/Button.tsx";
import Field from "../components/Field.tsx";
import { register as apiRegister } from "../lib/api.ts";
import { scrollToFirstError } from "../lib/formErrors.ts";
import "../components/Login.css";

const emptyForm = {
  nombre: "",
  apellido: "",
  dni: "",
  telefono: "",
  email: "",
  password: "",
  confirm: "",
};

function validate(form) {
  const errors = {};
  if (!form.nombre.trim()) errors.nombre = "Ingresá tu nombre.";
  if (!form.apellido.trim()) errors.apellido = "Ingresá tu apellido.";
  if (!/^\d{7,8}$/.test(form.dni.trim()))
    errors.dni = "El DNI debe tener entre 7 y 8 números.";
  if (!/^\d{8,14}$/.test(form.telefono.trim()))
    errors.telefono = "El teléfono debe tener entre 8 y 14 números.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
    errors.email = "Ingresá un correo válido.";
  if (form.password.length < 6)
    errors.password = "La contraseña debe tener al menos 6 caracteres.";
  if (form.password !== form.confirm)
    errors.confirm = "Las contraseñas no coinciden.";
  return errors;
}

function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const update = (key) => (e) => {
    let value = String(e?.target?.value ?? "");
    if (key === "dni" || key === "telefono") {
      value = value.replace(/\D/g, "");
    }
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: "" }));
    if (error) setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const nextErrors = validate(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setTimeout(() => scrollToFirstError(".login-element-16"), 0);
      return;
    }

    setLoading(true);
    try {
      await apiRegister({
        nombre: form.nombre.trim(),
        apellido: form.apellido.trim(),
        dni: form.dni.trim(),
        telefono: form.telefono.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      navigate(`/confirm-account?email=${encodeURIComponent(form.email.trim())}`);
    } catch (err) {
      setError(err?.message || "No se pudo crear la cuenta.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-container">
      <div className="login-element-1">
        <section className="login-element-10" style={{ width: "100%" }}>
          <div className="login-element-11">
            <div className="login-element-12">
              <div className="login-element-8" style={{ marginBottom: "1rem" }}>
                <ShieldCheck className="login-element-9" />
                AppLoteo
              </div>
              <h2 className="login-element-14">Crear cuenta</h2>
              <p className="login-element-15">
                Completá tus datos. Te enviaremos un código para confirmar tu
                correo.
              </p>
            </div>

            <form className="login-element-16" onSubmit={handleSubmit} noValidate>
              <Field
                label="Nombre"
                placeholder="Ingresá tu nombre"
                value={form.nombre}
                onChange={update("nombre")}
                error={errors.nombre}
              />
              <Field
                label="Apellido"
                placeholder="Ingresá tu apellido"
                value={form.apellido}
                onChange={update("apellido")}
                error={errors.apellido}
              />
              <Field
                label="DNI"
                placeholder="Ingresá tu DNI sin puntos"
                inputMode="numeric"
                maxLength={8}
                value={form.dni}
                onChange={update("dni")}
                error={errors.dni}
              />
              <Field
                label="Teléfono"
                placeholder="Ingresá tu teléfono"
                inputMode="numeric"
                maxLength={14}
                value={form.telefono}
                onChange={update("telefono")}
                error={errors.telefono}
              />
              <Field
                label="Correo electrónico"
                placeholder="Ingresá tu correo"
                type="email"
                value={form.email}
                onChange={update("email")}
                error={errors.email}
              />
              <Field
                label="Contraseña"
                placeholder="Mínimo 6 caracteres"
                type={showPassword ? "text" : "password"}
                value={form.password}
                onChange={update("password")}
                error={errors.password}
                trailing={
                  <button
                    type="button"
                    className="login-password-toggle"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={
                      showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                    }
                    title={
                      showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                    }
                  >
                    {showPassword ? (
                      <EyeOff className="login-password-icon" />
                    ) : (
                      <Eye className="login-password-icon" />
                    )}
                  </button>
                }
              />
              <Field
                label="Repetir contraseña"
                placeholder="Volvé a escribir la contraseña"
                type={showConfirm ? "text" : "password"}
                value={form.confirm}
                onChange={update("confirm")}
                error={errors.confirm}
                trailing={
                  <button
                    type="button"
                    className="login-password-toggle"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={
                      showConfirm ? "Ocultar contraseña" : "Mostrar contraseña"
                    }
                    title={
                      showConfirm ? "Ocultar contraseña" : "Mostrar contraseña"
                    }
                  >
                    {showConfirm ? (
                      <EyeOff className="login-password-icon" />
                    ) : (
                      <Eye className="login-password-icon" />
                    )}
                  </button>
                }
              />

              <div className="login-error-slot">
                {error && <p className="field-error">{error}</p>}
              </div>

              <Button type="submit" className="login-element-17" disabled={loading}>
                {loading ? "Creando cuenta..." : "Crear cuenta"}
              </Button>

              <button
                type="button"
                className="login-forgot-link"
                onClick={() => navigate("/")}
              >
                Volver al inicio de sesión
              </button>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}

export default Register;
