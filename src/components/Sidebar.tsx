// @ts-nocheck
import { X } from "lucide-react";
import { cn } from "../lib/utils.ts";
import { navItems, SIFRAN_LOGO } from "../data/data.ts";
import Button from "../components/Button.tsx";
import "./Sidebar.css";

function Sidebar({ view, setView, onClose }) {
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
          >
            <X className="sidebar-element-7" />
          </Button>
        </div>

        <p className="sidebar-element-8">Menú principal</p>

        <nav className="sidebar-element-9">
          {navItems.map(({ key, label, icon: Icon }) => (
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
          ))}
        </nav>
      </aside>
    </>
  );
}

export default Sidebar;
