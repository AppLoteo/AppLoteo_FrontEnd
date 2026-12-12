// @ts-nocheck
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ShieldCheck } from "lucide-react";

import Button from "../components/Button.tsx";
import Field from "../components/Field.tsx";
import {
  resendVerification as apiResend,
  verifyEmail as apiVerifyEmail,
} from "../lib/api.ts";
import "../components/Login.css";

function ConfirmAccount() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState(params.get("email") || "");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [okMsg, setOkMsg] = useState("");
  const [resendMsg, setResendMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setOkMsg("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Ingresá un correo válido.");
      return;
    }
    if (!/^\d{6}$/.test(code.trim())) {
      setError("El código debe tener 6 dígitos.");
      return;
    }
    setLoading(true);
    try {
      const msg = await apiVerifyEmail(email, code);
      setOkMsg(msg || "Cuenta confirmada. Ya podés iniciar sesión.");
    } catch (err) {
      setError(err?.message || "No se pudo confirmar la cuenta.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError("");
    setOkMsg("");
    setResendMsg("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Ingresá un correo válido.");
      return;
    }
    setResending(true);
    try {
      const msg = await apiResend(email);
      setResendMsg(msg || "Te enviamos un nuevo código.");
    } catch (err) {
      setError(err?.message || "No se pudo reenviar el código.");
    } finally {
      setResending(false);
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
              <h2 className="login-element-14">Confirmar cuenta</h2>
              <p className="login-element-15">
                Ingresá el código de 6 dígitos que enviamos a tu correo.
              </p>
            </div>

            {!okMsg && (
              <form
                className="login-element-16"
                onSubmit={handleSubmit}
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
                <Field
                  label="Código de confirmación"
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
                  {resendMsg && <p className="login-forgot-ok">{resendMsg}</p>}
                </div>

                <Button
                  type="submit"
                  className="login-element-17"
                  disabled={loading}
                >
                  {loading ? "Confirmando..." : "Confirmar cuenta"}
                </Button>

                <button
                  type="button"
                  className="login-forgot-link"
                  onClick={handleResend}
                  disabled={resending}
                >
                  {resending ? "Reenviando..." : "Reenviar código"}
                </button>

                <button
                  type="button"
                  className="login-forgot-link"
                  onClick={() => navigate("/")}
                >
                  Volver al inicio de sesión
                </button>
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

export default ConfirmAccount;
