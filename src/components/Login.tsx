// @ts-nocheck
import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { SIFRAN_LOGO } from "../data/data.ts";
import Button from "../components/Button.tsx";
import Field from "../components/Field.tsx";
import SelectField from "../components/SelectField.tsx";
import "./Login.css";

function Login({ onLogin }) {
  const [role, setRole] = useState("ADMINISTRADOR");
  const [dni, setDni] = useState("");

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
              onSubmit={(e) => {
                e.preventDefault();

                const selectedRole = String(role || "").trim();

                if (!selectedRole) {
                  return;
                }

                onLogin(selectedRole);
              }}
            >
              <Field
                label="DNI"
                placeholder="Ingresá tu DNI sin puntos"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{8}"
                maxLength={8}
                value={dni}
                onChange={(value) => {
                  setDni(value.replace(/\D/g, "").slice(0, 8));
                }}
              />

              <Field
                label="Contraseña"
                placeholder="Ingresá tu contraseña"
                type="password"
              />

              <SelectField
                label="Ingresar como"
                options={["ADMINISTRADOR", "COBRANZA", "CLIENTE"]}
                value={role}
                onChange={(event) => {
                  const selectedRole = String(
                    event?.target?.value ?? "",
                  ).trim();

                  setRole(selectedRole);
                }}
              />

              <Button type="submit" className="login-element-17">
                Ingresar al sistema
              </Button>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}

export default Login;
