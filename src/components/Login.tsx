// @ts-nocheck
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck, Eye, EyeOff } from "lucide-react";
import { SIFRAN_LOGO } from "../data/data.ts";
import Button from "../components/Button.tsx";
import Field from "../components/Field.tsx";
import { login as apiLogin } from "../lib/api.ts";
import "./Login.css";

function Login({ onLogin }) {
  const navigate = useNavigate();
  const [dni, setDni] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setDni("");
    setPassword("");
    setShowPassword(false);
    setError("");
  }, []);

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
      setError(err?.message || "DNI o contraseña incorrectos");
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

              <h2 className="login-element-14">Iniciar sesión</h2>

              <p className="login-element-15">
                Ingresá tus datos para acceder al sistema de gestión.
              </p>
            </div>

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
                  if (error) setError("");
                }}
              />

              <div className="login-password-wrap">
                <Field
                  label="Contraseña"
                  placeholder="Ingresá tu contraseña"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(String(e?.target?.value ?? ""));
                    if (error) setError("");
                  }}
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

              <div className="login-error-slot">
                {error && <p className="field-error">{error}</p>}
              </div>

              <Button
                type="submit"
                className="login-element-17"
                disabled={loading}
              >
                {loading ? "Iniciando sesión" : "Iniciar sesión"}
              </Button>

              <button
                type="button"
                className="login-forgot-link"
                onClick={() => navigate("/reset-password")}
              >
                ¿Olvidaste tu contraseña?
              </button>

              <button
                type="button"
                className="login-forgot-link"
                onClick={() => navigate("/register")}
              >
                ¿No tenés cuenta? Crear cuenta
              </button>

              <button
                type="button"
                className="login-forgot-link"
                onClick={() => navigate("/confirm-account")}
              >
                Confirmar mi cuenta
              </button>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}

export default Login;
