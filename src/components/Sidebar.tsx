// @ts-nocheck
import { useEffect } from "react";
import { X } from "lucide-react";
import { cn } from "../lib/utils.ts";
import { navItems, SIFRAN_LOGO } from "../data/data.ts";
import Button from "../components/Button.tsx";
import "./Sidebar.css";

function Sidebar({ view, setView, onClose, allowedKeys, hidden = false }) {
  useEffect(() => {
    const manejarTecla = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", manejarTecla);
    return () => window.removeEventListener("keydown", manejarTecla);
  }, [onClose]);

  // Si recibimos una lista de keys permitidas, filtramos el menu segun el rol.
  const items =
    Array.isArray(allowedKeys) && allowedKeys.length > 0
      ? navItems.filter((it) => allowedKeys.includes(it.key))
      : navItems;

  const principales = items.filter((item) => !item.group);
  const agrupados = items.reduce((acc, item) => {
    if (!item.group) return acc;
    return { ...acc, [item.group]: [...(acc[item.group] || []), item] };
  }, {});

  const renderItem = ({ key, label, icon: Icon }) => (
    <button
      key={key}
      onClick={() => {
        setView(key);
        onClose();
      }}
      className={cn(
        "sidebar-element-0",
        view === key ? "sidebar-element-1" : "sidebar-element-2",
      )}
    >
      <Icon className="sidebar-element-10" />
      {label}
    </button>
  );

  // Para roles con una sola pantalla (ej. Cobranza) no mostramos el menu.
  if (hidden) return null;
  return (
    <>
      <div className="sidebar-overlay" onClick={onClose} />

      <aside className="sidebar-container">
        <div className="sidebar-element-5">
          <div className="sidebar-logo">
            <img src={SIFRAN_LOGO} alt="Sifran Invin SRL" />

            <div className="sidebar-logo-text">
              <p>Sifran Invin SRL</p>
            </div>
          </div>

          <Button
            variant="ghost"
            onClick={onClose}
            className="sidebar-element-6"
            aria-label="Cerrar menú"
          >
            <X className="sidebar-element-7" />
          </Button>
        </div>

        <p className="sidebar-element-8">Menú principal</p>

        <nav className="sidebar-element-9">
          {principales.map(renderItem)}

          {Object.entries(agrupados).map(([grupo, itemsGrupo]) => (
            <div key={grupo} className="sidebar-group">
              <p className="sidebar-element-8 sidebar-group-title">{grupo}</p>
              {itemsGrupo.map(renderItem)}
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}

export default Sidebar;
