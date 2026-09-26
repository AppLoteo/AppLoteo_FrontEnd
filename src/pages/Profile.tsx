// @ts-nocheck
import React from "react";
import { LogOut } from "lucide-react";
import { cn } from "../lib/utils.ts";
import Button from "../components/Button.tsx";
import Field from "../components/Field.tsx";
import "./Profile.css";

function Profile({
  client = false,
  onBack,
  onLogout,
}: {
  client?: boolean;
  onBack?: () => void;
  onLogout: () => void;
}) {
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
          <Button variant="outline" onClick={onLogout}>
            <LogOut className="profile-element-4" />
            Salir
          </Button>
        )}
      </div>
      <div className="profile-element-5">
        <div className="profile-element-6">
          <span className="profile-element-7">AM</span>
          <h2 className="profile-element-8">Ana Martínez</h2>
          <p className="profile-element-9">
            {client ? "Titular del lote A-02" : "Administradora del proyecto"}
          </p>
          <div className="profile-element-10">
            <span className="profile-element-11">
              <span className="profile-element-12">DNI</span>
              <strong>31.458.902</strong>
            </span>
            <span className="profile-element-13">
              <span className="profile-element-14">Email</span>
              <strong>ana@balcarcenorte.com</strong>
            </span>
          </div>
        </div>
        <div className="profile-element-15">
          <h2 className="profile-element-16">
            {client ? "Resumen de mi lote" : "Datos de la cuenta"}
          </h2>
          <div className="profile-element-17">
            <Field label="Nombre completo" value="Ana Martínez" />
            <Field label="Correo electrónico" value="ana@balcarcenorte.com" />
            <Field label="Teléfono" value="+54 2266 44-2090" />
            <Field label="Estado" value="Cuenta verificada" />
          </div>
          {client && (
            <div className="profile-element-18">
              <div>
                <strong className="profile-element-19">8</strong>
                <span className="profile-element-20">Cuotas pagas</span>
              </div>
              <div>
                <strong className="profile-element-21">28</strong>
                <span className="profile-element-22">Cuotas restantes</span>
              </div>
              <div>
                <strong className="profile-element-23">Al día</strong>
                <span className="profile-element-24">Estado de cuenta</span>
              </div>
            </div>
          )}
          <div className="profile-element-25">
            <Button variant="outline" onClick={onBack}>
              Cancelar
            </Button>
            <Button>Guardar cambios</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Profile;
