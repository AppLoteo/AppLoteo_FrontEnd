// @ts-nocheck
import { cn } from "../lib/utils.ts";
import { BALCARCE_LOGO } from "../data/data.ts";
import "./Logo.css";

function Logo({ compact = false }) {
  return (
    <div className={cn("logo-container", compact && "logo-element-1")}>
      <div className="logo-element-2">
        <img
          src={BALCARCE_LOGO}
          alt="Loteo Balcarce Norte"
          className="logo-element-3"
        />
      </div>
      <div className="logo-element-4">
        <p className="logo-element-5">Loteo Balcarce Norte</p>
        <p className="logo-element-6">Sifran Invin SRL</p>
      </div>
    </div>
  );
}

export default Logo;
