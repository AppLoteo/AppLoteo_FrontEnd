// @ts-nocheck
import { useEffect, useState } from "react";
import { LogOut, DollarSign } from "lucide-react";
import { cn } from "../lib/utils.ts";
import Button from "../components/Button.tsx";
import Logo from "../components/Logo.tsx";
import * as api from "../lib/api.ts";
import "./Header.css";

function Header({
  onMenu,
  onProfile,
  onLogout,
  role,
  showMenu = true,
  loteos = [],
  selectedLoteo = "",
  onLoteoChange,
}) {
  // El selector de loteo del Header se removio: el loteo activo ahora
  // se elige haciendo click en una tarjeta dentro de la seccion "Loteo".

  // Cotizacion del dolar: se muestra SIEMPRE en el header.
  const [dolar, setDolar] = useState(null);
  useEffect(() => {
    let cancel = false;
    const cargar = async () => {
      const v = await api.getDolar();
      if (!cancel) setDolar(v);
    };
    cargar();
    // Refresca cada 10 minutos
    const t = setInterval(cargar, 10 * 60 * 1000);
    return () => {
      cancel = true;
      clearInterval(t);
    };
  }, []);

  const dolarTexto =
    dolar != null
      ? dolar.toLocaleString("es-AR", {
          style: "currency",
          currency: "ARS",
          maximumFractionDigits: 0,
        })
      : "--";

  // Datos del usuario logueado (para mostrar su nombre en el header).
  // Partimos de lo guardado en el login y, para asegurar que el nombre
  // sea el real, lo refrescamos contra el backend (/auth/me).
  const [usuario, setUsuario] = useState(() => api.getStoredUser());
  useEffect(() => {
    let cancel = false;
    (async () => {
      try {
        const fresco = await api.me();
        if (!cancel && fresco) {
          api.setStoredUser(fresco);
          setUsuario(fresco);
        }
      } catch {
        /* si falla, se mantiene lo que ya teníamos guardado */
      }
    })();
    return () => {
      cancel = true;
    };
  }, []);

  const nombreCompleto =
    [usuario?.nombre, usuario?.apellido].filter(Boolean).join(" ").trim() ||
    usuario?.email ||
    (usuario?.dni ? `DNI ${usuario.dni}` : "") ||
    "Usuario";
  const iniciales =
    (
      (usuario?.nombre?.[0] || "") + (usuario?.apellido?.[0] || "")
    )
      .toUpperCase()
      .trim() ||
    nombreCompleto.slice(0, 2).toUpperCase();

  return (
    <header className="header-container">
      {showMenu ? (
        <div className="header-element-1">
          <Button variant="ghost" onClick={onMenu} className="header-element-2">
            ☰
          </Button>
        </div>
      ) : null}

      <div className="header-element-3">
        <div className="header-dolar" title="Cotización del dólar (venta más alta)">
          <DollarSign className="header-dolar-icon" />
          <span className="header-dolar-label">Dólar</span>
          <span className="header-dolar-valor">{dolarTexto}</span>
        </div>

        <span className="header-element-4">{role}</span>
        <button onClick={onProfile} className="header-element-5">
          <span className="header-element-6">{iniciales}</span>
          <span className="header-element-7">
            <span className="header-element-8">{nombreCompleto}</span>
            <span className="header-element-9">Sesión activa</span>
          </span>
        </button>
        <Button
          variant="ghost"
          onClick={onLogout}
          className="header-element-10"
          aria-label="Cerrar sesión"
        >
          <LogOut className="header-element-11" />
        </Button>
      </div>
    </header>
  );
}

export default Header;
