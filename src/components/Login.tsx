// @ts-nocheck
import { useEffect, useState } from "react";
import { ShieldCheck, Eye, EyeOff } from "lucide-react";
import { SIFRAN_LOGO } from "../data/data.ts";
import Button from "../components/Button.tsx";
import Field from "../components/Field.tsx";
import { login as apiLogin, forgotPassword as apiForgot } from "../lib/api.ts";
import "./Login.css";

function Login({ onLogin }) {
  const [dni, setDni] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Modo "recuperar contraseña"
  const [mode, setMode] = useState("login"); // "login" | "forgot"
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotMsg, setForgotMsg] = useState("");
  const [forgotError, setForgotError] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);

  const loginValido =
    /^\d{7,8}$/.test(dni.trim()) && password.trim().length > 0 && !loading;
  const forgotValido =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(forgotEmail.trim()) && !forgotLoading;

  useEffect(() => {
    setDni("");
    setPassword("");
    setShowPassword(false);
    setError("");
    setMode("login");
    setForgotEmail("");
    setForgotMsg("");
    setForgotError("");
  }, []);

  const handleForgot = async (e) => {
    e.preventDefault();
    setForgotError("");
    setForgotMsg("");
    if (!forgotEmail.trim()) {
      setForgotError("Ingresá tu correo.");
      return;
    }
    setForgotLoading(true);
    try {
      const msg = await apiForgot(forgotEmail);
      setForgotMsg(
        msg ||
          "Si el correo está registrado, te enviamos un enlace para recuperar la contraseña.",
      );
    } catch (err) {
      setForgotError(err?.message || "No se pudo enviar el correo.");
    } finally {
      setForgotLoading(false);
    }
  };



const handleSubmit = async (e) => {
  e.preventDefault();
  setError("");

  if (!dni.trim()) {
    setError("Ingresá el DNI.");
    return;
  }

  if (!/^\d{7,8}$/.test(dni)) {
    setError("El DNI debe tener entre 7 y 8 números.");
    return;
  }

  if (!password.trim()) {
    setError("Ingresá tu contraseña.");
    return;
  }

  setLoading(true);

  try {
    const data = await apiLogin(dni, password);
    const user = data?.user;

    if (!user) {
      setError("DNI o contraseña incorrectos");
      return;
    }

    onLogin(user);
  } catch (err) {
    setError("DNI o contraseña incorrectos");
  } finally {
    setLoading(false);
  }
};


  return (
    <main className="login-container">
      <div className="login-element-1">
        <section className="login-element-2">
          <img
            src={SIFRAN_LOGO}
            alt="Sifran Invin SRL"
            className="login-element-3"
          />

          <div className="login-element-4">
            <p className="login-element-5">Desarrollos inmobiliarios</p>

            <h1 className="login-element-6">
              Tu lugar para vivir, crecer y proyectar.
            </h1>

            <p className="login-element-7">
              Gestioná el loteo, acompañá a cada familia y mantené toda la
              información organizada en un solo lugar.
            </p>
          </div>

          <div className="login-element-8">
            <ShieldCheck className="login-element-9" />
            Plataforma de gestión de Loteo Balcarce Norte
          </div>
        </section>

        <section className="login-element-10">
          <div className="login-element-11">
            <div className="login-element-12">
              <p className="login-element-13">¡Bienvenido!</p>

              <h2 className="login-element-14">
                {mode === "login" ? "Iniciar sesión" : "Recuperar contraseña"}
              </h2>

              <p className="login-element-15">
                {mode === "login"
                  ? "Ingresá tus datos para acceder al sistema de gestión."
                  : "Ingresá tu correo y te enviaremos un enlace para crear una nueva contraseña."}
              </p>
            </div>

            {mode === "login" && (
              <form
                className="login-element-16"
                onSubmit={handleSubmit}
                noValidate
              >
                <Field
                  label="DNI"
                  placeholder="Ingresá tu DNI sin puntos"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{7,8}"
                  maxLength={8}
                  value={dni}
                  onChange={(e) => {
                    const v = String(e?.target?.value ?? "");
                    setDni(v.replace(/\D/g, "").slice(0, 8));
                  }}
                />

                <div className="login-password-wrap">
                  <Field
                    label="Contraseña"
                    placeholder="Ingresá tu contraseña"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) =>
                      setPassword(String(e?.target?.value ?? ""))
                    }
                    className="login-password-input"
                  />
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
                    tabIndex={-1}
                  >
                    {showPassword ? (
                      <EyeOff className="login-password-icon" />
                    ) : (
                      <Eye className="login-password-icon" />
                    )}
                  </button>
                </div>

                {error && (
                  <p className="field-error" style={{ marginTop: "-0.25rem" }}>
                    {error}
                  </p>
                )}

                <Button
                  type="submit"
                  className="login-element-17"
                  disabled={!loginValido}
                >
                  {loading ? "Iniciando sesión" : "Iniciar sesión"}
                </Button>

                <button
                  type="button"
                  className="login-forgot-link"
                  onClick={() => {
                    setMode("forgot");
                    setError("");
                    setForgotMsg("");
                    setForgotError("");
                  }}
                >
                  ¿Olvidaste tu contraseña?
                </button>
              </form>
            )}

            {mode === "forgot" && (
              <form
                className="login-element-16"
                onSubmit={handleForgot}
                noValidate
              >
                <Field
                  label="Correo electrónico"
                  placeholder="Ingresá tu correo"
                  type="email"
                  value={forgotEmail}
                  onChange={(e) =>
                    setForgotEmail(String(e?.target?.value ?? ""))
                  }
                />

                {forgotError && (
                  <p className="field-error" style={{ marginTop: "-0.25rem" }}>
                    {forgotError}
                  </p>
                )}
                {forgotMsg && (
                  <p
                    className="login-forgot-ok"
                    style={{ marginTop: "-0.25rem" }}
                  >
                    {forgotMsg}
                  </p>
                )}

                <Button
                  type="submit"
                  className="login-element-17"
                  disabled={!forgotValido}
                >
                  {forgotLoading ? "Enviando..." : "Enviar enlace"}
                </Button>

          <button
  type="button"
  className="login-forgot-link"
  onClick={() => {
    // Volver al modo login
    setMode("login");

    // Limpiar campos del login
    setDni("");
    setPassword("");
    setShowPassword(false);
    setError("");

    // Limpiar campos y mensajes de recuperación
    setForgotEmail("");
    setForgotError("");
    setForgotMsg("");
  }}
>
  Volver al inicio de sesión
</button>
              </form>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

export default Login;
