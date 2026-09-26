// @ts-nocheck
import { Home } from "lucide-react";
import { cn } from "../lib/utils.ts";
import "./StatCard.css";

function StatCard({ label, value, detail, icon: Icon, tone = "green" }) {
  return (
    <div className="statcard-element-4">
      <div className="statcard-element-5">
        <div>
          <p className="statcard-element-6">{label}</p>
          <p className="statcard-element-7">{value}</p>
        </div>
        <span
          className={cn(
            "stat-card",
            tone === "green" && "statcard-element-1",
            tone === "gold" && "statcard-element-2",
            tone === "dark" && "statcard-element-3",
          )}
        >
          <Icon className="statcard-element-8" />
        </span>
      </div>
      <p className="statcard-element-9">{detail}</p>
    </div>
  );
}

export default StatCard;
