// @ts-nocheck
import { cn } from "../lib/utils.ts";
import { BALCARCE_LOGO, SIFRAN_LOGO } from "../data/data.ts";
import "./Logo.css";

function Logo({ compact = false, showLoteoName = true }) {
  return (
    <div className={cn("logo-container", compact && "logo-element-1")}>
      <div className="logo-element-2">
        <img
          src={showLoteoName ? BALCARCE_LOGO : SIFRAN_LOGO}
          alt={showLoteoName ? "Loteo Balcarce Norte" : "Sifran Invin SRL"}
          className={cn(
            "logo-element-3",
            !showLoteoName && "logo-element-3-sifran",
          )}
        />
      </div>
      <div className="logo-element-4">
        {showLoteoName ? (
          <>
            <p className="logo-element-5">Loteo Balcarce Norte</p>
            <p className="logo-element-6">Sifran Invin SRL</p>
          </>
        ) : (
          <p className="logo-element-5">Sifran Invin SRL</p>
        )}
      </div>
    </div>
  );
}

export default Logo;
