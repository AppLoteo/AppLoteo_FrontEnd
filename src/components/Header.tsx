// @ts-nocheck
import { LogOut } from "lucide-react";
import { cn } from "../lib/utils.ts";
import Button from "../components/Button.tsx";
import Logo from "../components/Logo.tsx";
import "./Header.css";

function Header({ onMenu, onProfile, onLogout, role }) {
  return (
    <header className="header-container">
      <div className="header-element-1">
        <Button variant="ghost" onClick={onMenu} className="header-element-2">
          ☰
        </Button>
        <Logo compact />
      </div>
      <div className="header-element-3">
        <span className="header-element-4">{role}</span>
        <button onClick={onProfile} className="header-element-5">
          <span className="header-element-6">FR</span>
          <span className="header-element-7">
            <span className="header-element-8">Félix Ros</span>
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
