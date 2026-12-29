// @ts-nocheck
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck, Eye, EyeOff } from "lucide-react";

import Button from "../components/Button.tsx";
import Field from "../components/Field.tsx";
import {
  forgotPassword as apiForgot,
  resetPassword as apiReset,
  verifyResetCode as apiVerifyCode,
} from "../lib/api.ts";
import "../components/Login.css";

function ResetPassword() {
  const navigate = useNavigate();

  const [step, setStep] = useState("email"); // email | code | password
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [resetToken, setResetToken] = useState("");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [error, setError] = useState("");
  const [infoMsg, setInfoMsg] = useState("");
  const [okMsg, setOkMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const requestCode = async (e) => {
    e.preventDefault();
    setError("");
    setOkMsg("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Ingresá un correo válido.");
      return;
    }
    setLoading(true);
    try {
      const msg = await apiForgot(email);
      setInfoMsg(
        msg ||
          "Si el correo está registrado, te enviamos un código de 6 dígitos.",
      );
      setStep("code");
      setCode("");
    } catch (err) {
      setError(err?.message || "No se pudo enviar el código.");
    } finally {
      setLoading(false);
    }
  };

  const validateCode = async (e) => {
    e.preventDefault();
    setError("");
    if (!/^\d{6}$/.test(code.trim())) {
      setError("El código debe tener 6 dígitos.");
      return;
    }
    setLoading(true);
    try {
      const token = await apiVerifyCode(email, code);
      if (!token) {
        setError("El código no es válido o ya venció.");
        return;
      }
      setResetToken(token);
      setInfoMsg("Código verificado. Definí tu nueva contraseña.");
      setStep("password");
    } catch (err) {
      setError(err?.message || "El código no es válido o ya venció.");
    } finally {
      setLoading(false);
    }
  };

  const savePassword = async (e) => {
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
      const msg = await apiReset(resetToken, password);
      setOkMsg(msg || "Contraseña actualizada. Ya podés iniciar sesión.");
    } catch (err) {
      setError(err?.message || "No se pudo actualizar la contraseña.");
    } finally {
      setLoading(false);
    }
  };

  const title =
    step === "email"
      ? "Recuperar contraseña"
      : step === "code"
        ? "Ingresá el código"
        : "Elegir nueva contraseña";

  const subtitle =
    step === "email"
      ? "Ingresá tu correo y te enviaremos un código de 6 dígitos."
      : step === "code"
        ? `Ingresá el código que enviamos a ${email}.`
        : "Creá tu nueva contraseña para ingresar al sistema.";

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
              <h2 className="login-element-14">{title}</h2>
              <p className="login-element-15">{subtitle}</p>
            </div>

            {!okMsg && step === "email" && (
              <form
                className="login-element-16"
                onSubmit={requestCode}
                noValidate
              >
                <Field
                  label="Correo electrónico"
                  placeholder="Ingresá tu correo"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(String(e?.target?.value ?? ""));
                    if (error) setError("");
                  }}
                />

                <div className="login-error-slot">
                  {error && <p className="field-error">{error}</p>}
                </div>

                <Button
                  type="submit"
                  className="login-element-17"
                  disabled={loading}
                >
                  {loading ? "Enviando..." : "Enviar código"}
                </Button>

                <button
                  type="button"
                  className="login-forgot-link"
                  onClick={() => navigate("/")}
                >
                  Volver al inicio de sesión
                </button>
              </form>
            )}

            {!okMsg && step === "code" && (
              <form
                className="login-element-16"
                onSubmit={validateCode}
                noValidate
              >
                {infoMsg && <p className="login-forgot-ok">{infoMsg}</p>}

                <Field
                  label="Código de recuperación"
                  placeholder="6 dígitos"
                  inputMode="numeric"
                  maxLength={6}
                  value={code}
                  onChange={(e) => {
                    setCode(
                      String(e?.target?.value ?? "")
                        .replace(/\D/g, "")
                        .slice(0, 6),
                    );
                    if (error) setError("");
                  }}
                />

                <div className="login-error-slot">
                  {error && <p className="field-error">{error}</p>}
                </div>

                <Button
                  type="submit"
                  className="login-element-17"
                  disabled={loading}
                >
                  {loading ? "Validando..." : "Validar código"}
                </Button>

                <button
                  type="button"
                  className="login-forgot-link"
                  onClick={() => {
                    setStep("email");
                    setError("");
                    setInfoMsg("");
                  }}
                >
                  Cambiar correo
                </button>
              </form>
            )}

            {!okMsg && step === "password" && (
              <form
                className="login-element-16"
                onSubmit={savePassword}
                noValidate
              >
                <Field
                  label="Nueva contraseña"
                  placeholder="Mínimo 6 caracteres"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(String(e?.target?.value ?? ""));
                    if (error) setError("");
                  }}
                  trailing={
                    <button
                      type="button"
                      className="login-password-toggle"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={
                        showPassword
                          ? "Ocultar contraseña"
                          : "Mostrar contraseña"
                      }
                      title={
                        showPassword
                          ? "Ocultar contraseña"
                          : "Mostrar contraseña"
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
                  value={confirm}
                  onChange={(e) => {
                    setConfirm(String(e?.target?.value ?? ""));
                    if (error) setError("");
                  }}
                  trailing={
                    <button
                      type="button"
                      className="login-password-toggle"
                      onClick={() => setShowConfirm((v) => !v)}
                      aria-label={
                        showConfirm
                          ? "Ocultar contraseña"
                          : "Mostrar contraseña"
                      }
                      title={
                        showConfirm
                          ? "Ocultar contraseña"
                          : "Mostrar contraseña"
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

                <Button
                  type="submit"
                  className="login-element-17"
                  disabled={loading}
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
