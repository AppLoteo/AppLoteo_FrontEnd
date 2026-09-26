// @ts-nocheck
import React from "react";
import { useState } from "react";
import { LogOut } from "lucide-react";
import Button from "../components/Button.tsx";
import Field from "../components/Field.tsx";
import Logo from "../components/Logo.tsx";
import "./ClientProfile.css";

function ClientProfile({ onLogout }: { onLogout: () => void }) {
  const [editing, setEditing] = useState(false);
  return (
    <main className="clientprofile-element-0">
      <div className="clientprofile-element-1">
        <div className="clientprofile-element-2">
          <Logo />
          <span className="clientprofile-element-3">CLIENTE</span>
        </div>
        <div className="clientprofile-element-4">
          <div className="clientprofile-element-5">
            <div className="clientprofile-element-6">
              <span className="clientprofile-element-7">MA</span>
              <div>
                <p className="clientprofile-element-8">
                  Perfil personal del cliente
                </p>
                <h1 className="clientprofile-element-9">Mi perfil</h1>
                <p className="clientprofile-element-10">
                  María Belén Acosta · DNI 31.458.902
                </p>
                <span className="clientprofile-element-11">Al día</span>
              </div>
            </div>
            <Button
              variant="outline"
              onClick={() => setEditing((value) => !value)}
            >
              {editing ? "Guardar cambios" : "Editar perfil"}
            </Button>
          </div>
          <div className="clientprofile-element-12">
            <div className="clientprofile-element-13">
              <div>
                <span className="clientprofile-element-14">
                  Nombre y apellido
                </span>
                <strong className="clientprofile-element-15">
                  María Belén Acosta
                </strong>
              </div>
              <div>
                <span className="clientprofile-element-16">Mail</span>
                <strong className="clientprofile-element-17">
                  maria.acosta@email.com
                </strong>
              </div>
              <div>
                <span className="clientprofile-element-18">Teléfono</span>
                <strong className="clientprofile-element-19">
                  +54 2266 55-4488
                </strong>
              </div>
              {editing && (
                <Field
                  label="Nuevo correo electrónico"
                  placeholder="correo@ejemplo.com"
                />
              )}
            </div>
            <div>
              <div className="clientprofile-element-20">
                <p className="clientprofile-element-21">Mi propiedad</p>
                <p className="clientprofile-element-22">
                  Chacra 35 · Manzana C · Lote 32
                </p>
                <p className="clientprofile-element-23">
                  Plan de financiación en 60 cuotas
                </p>
              </div>
              <div className="clientprofile-element-24">
                <div className="clientprofile-element-25">
                  <strong className="clientprofile-element-26">2</strong>
                  <span className="clientprofile-element-27">Cuotas pagas</span>
                </div>
                <div className="clientprofile-element-28">
                  <strong className="clientprofile-element-29">58</strong>
                  <span className="clientprofile-element-30">
                    Cuotas impagas
                  </span>
                </div>
                <div className="clientprofile-element-31">
                  <strong className="clientprofile-element-32">60</strong>
                  <span className="clientprofile-element-33">Total cuotas</span>
                </div>
              </div>
            </div>
          </div>
          <div className="clientprofile-element-34">
            <Button variant="danger" onClick={onLogout}>
              <LogOut className="clientprofile-element-35" />
              Cerrar sesión
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}

export default ClientProfile;
