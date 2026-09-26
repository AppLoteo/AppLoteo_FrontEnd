// @ts-nocheck
import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { clients } from "../data/data.ts";
import PageHeading from "../components/PageHeading.tsx";
import Status from "../components/Status.tsx";
import Button from "../components/Button.tsx";
import "./Clients.css";

function Clients({ setView }) {
  const [query, setQuery] = useState("");

  const visible = clients.filter((c) =>
    `${c.name} ${c.dni} ${c.lot}`.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="clients-container">
      <PageHeading
        title="Clientes"
        eyebrow="Personas"
        description="Accedé al perfil, estado de cuenta y lote adjudicado."
        action={
          <Button onClick={() => setView("ventas")}>
            <Plus className="clients-element-plus" />
            Crear cliente
          </Button>
        }
      />

      <div className="clients-element-1">
        <div className="clients-element-2">
          <div className="clients-element-3">
            <Search className="clients-element-4" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar cliente, DNI o lote"
              className="clients-element-5"
            />
          </div>
        </div>

        <div className="clients-element-6">
          {visible.map((c) => (
            <button
              key={c.dni}
              onClick={() => setView("perfil")}
              className="clients-element-7"
            >
              <div className="clients-element-8">
                <span className="clients-element-9">
                  {c.name
                    .split(" ")
                    .map((x) => x[0])
                    .slice(0, 2)
                    .join("")}
                </span>

                <span>
                  <strong className="clients-element-10">{c.name}</strong>
                  <span className="clients-element-11">
                    DNI {c.dni} · Lote {c.lot}
                  </span>
                </span>
              </div>

<div className="clients-element-12">
  <span className="clients-payment">
    <strong className="clients-element-13">
      {c.paid}/{c.total}
    </strong>
    <span className="clients-element-14">
      Cuotas pagas
    </span>
  </span>

  <span className="clients-status">
    <Status value={c.status} />
  </span>

  <span className="clients-element-15">→</span>
</div>

            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default Clients;
