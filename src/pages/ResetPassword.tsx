// @ts-nocheck
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck, Eye, EyeOff } from "lucide-react";

import Button from "../components/Button.tsx";
import Field from "../components/Field.tsx";
import { resetPassword as apiReset, checkResetToken } from "../lib/api.ts";
import "../components/Login.css";

function ResetPassword() {
  const navigate = useNavigate();

  const [token, setToken] = useState("");
  const [checking, setChecking] = useState(true);
  const [tokenValido, setTokenValido] = useState(false);

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [okMsg, setOkMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const formValido =
    password.length >= 6 && password === confirm && tokenValido && !loading;

  // Lee el token del enlace: /reset-password?token=xxxx
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get("token") || "";
    setToken(t);
    if (!t) {
      setChecking(false);
      setTokenValido(false);
      return;
    }
    (async () => {
      const valido = await checkResetToken(t);
      setTokenValido(valido);
      setChecking(false);
    })();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres.");
      return;
    }
    if (password !== confirm) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setLoading(true);
    try {
      const msg = await apiReset(token, password);
      setOkMsg(msg || "Contraseña actualizada. Ya podés iniciar sesión.");
    } catch (err) {
      setError(err?.message || "No se pudo actualizar la contraseña.");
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
              <h2 className="login-element-14">Elegir nueva contraseña</h2>
              <p className="login-element-15">
                Creá tu nueva contraseña para ingresar al sistema.
              </p>
            </div>

            {checking && <p className="login-element-15">Verificando enlace...</p>}

            {!checking && !tokenValido && !okMsg && (
              <>
                <p className="field-error">
                  El enlace no es válido o ya venció. Pedí uno nuevo desde la
                  pantalla de inicio de sesión.
                </p>
                <Button
                  type="button"
                  className="login-element-17"
                  onClick={() => navigate("/")}
                >
                  Ir al inicio de sesión
                </Button>
              </>
            )}

            {!checking && tokenValido && !okMsg && (
              <form
                className="login-element-16"
                onSubmit={handleSubmit}
                noValidate
              >
                <div className="login-password-wrap">
                  <Field
                    label="Nueva contraseña"
                    placeholder="Mínimo 6 caracteres"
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
                    tabIndex={-1}
                  >
                    {showPassword ? (
                      <EyeOff className="login-password-icon" />
                    ) : (
                      <Eye className="login-password-icon" />
                    )}
                  </button>
                </div>

                <Field
                  label="Repetir contraseña"
                  placeholder="Volvé a escribir la contraseña"
                  type={showPassword ? "text" : "password"}
                  value={confirm}
                  onChange={(e) => setConfirm(String(e?.target?.value ?? ""))}
                />

                {error && (
                  <p className="field-error" style={{ marginTop: "-0.25rem" }}>
                    {error}
                  </p>
                )}

                <Button
                  type="submit"
                  className="login-element-17"
                  disabled={!formValido}
                >
                  {loading ? "Guardando..." : "Guardar contraseña"}
                </Button>
              </form>
            )}

            {okMsg && (
              <>
                <p className="login-forgot-ok">{okMsg}</p>
                <Button
                  type="button"
                  className="login-element-17"
                  onClick={() => navigate("/")}
                >
                  Ir al inicio de sesión
                </Button>
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

export default ResetPassword;
