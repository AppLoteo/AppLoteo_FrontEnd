// @ts-nocheck

import { useEffect, useMemo, useState } from "react";
import { BarChart3, ClipboardList, Printer } from "lucide-react";
import PageHeading from "../components/PageHeading.tsx";
import Button from "../components/Button.tsx";
import Status from "../components/Status.tsx";
import * as api from "../lib/api.ts";
import "./Reports.css";

// Formatea un numero como moneda ARS
const money = (n) => {
  const v = Number(n || 0);
  try {
    return v.toLocaleString("es-AR", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    });
  } catch {
    return `US$${v}`;
  }
};

const fechaCorta = (iso) => {
  if (!iso) return "-";
  const [y, m, d] = String(iso).split("-");
  if (!y || !m || !d) return String(iso);
  return `${d}/${m}/${y}`;
};

function Reports() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [ventas, setVentas] = useState(null); // {totales, porManzana}
  const [deudores, setDeudores] = useState([]);
  const [showDeudores, setShowDeudores] = useState(false);

  useEffect(() => {
    let cancel = false;
    (async () => {
      setLoading(true);
      try {
        const [v, d] = await Promise.all([
          api.getReporteVentas(),
          api.getReporteDeudores(),
        ]);
        if (cancel) return;
        setVentas(v || null);
        setDeudores(Array.isArray(d) ? d : []);
      } catch (err) {
        if (!cancel)
          setError(
            err?.message ||
              "No se pudieron cargar los reportes. Verificá que el backend esté encendido.",
          );
      } finally {
        if (!cancel) setLoading(false);
      }
    })();
    return () => {
      cancel = true;
    };
  }, []);

  const totales = ventas?.totales || {
    libres: 0,
    reservados: 0,
    vendidos: 0,
    total: 0,
  };

  const porManzana = useMemo(() => ventas?.porManzana || [], [ventas]);

  const totalAdeudado = useMemo(
    () => deudores.reduce((a, d) => a + Number(d.totalAdeudado || 0), 0),
    [deudores],
  );

  // Imprimir el estado de ventas (por manzana)
  const imprimirVentas = () => {
    const filas = porManzana
      .map(
        (m) =>
          `<tr><td>${m.manzana}</td><td>${m.libres}</td><td>${m.reservados}</td><td>${m.vendidos}</td></tr>`,
      )
      .join("");
    const win = window.open("", "_blank", "width=900,height=700");
    if (!win) {
      window.print();
      return;
    }
    win.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"/>
      <title>Estado de ventas</title>
      <style>
        body{font-family:Arial,Helvetica,sans-serif;color:#1f2a24;padding:28px;}
        h1{font-size:20px;margin:0 0 6px;}
        .sub{color:#5b6b63;font-size:13px;margin:0 0 20px;}
        .tot{display:flex;gap:16px;margin:0 0 20px;flex-wrap:wrap;}
        .tot div{border:1px solid #d8e0dc;border-radius:10px;padding:10px 14px;}
        .tot strong{display:block;font-size:18px;}
        table{width:100%;border-collapse:collapse;font-size:13px;}
        th,td{border:1px solid #d8e0dc;padding:8px 10px;text-align:left;}
        th{background:#eef3f0;}
      </style></head><body>
      <h1>Estado de ventas</h1>
      <p class="sub">Loteo Balcarce Norte · ${new Date().toLocaleDateString("es-AR")}</p>
      <div class="tot">
        <div>Total lotes <strong>${totales.total}</strong></div>
        <div>Libres <strong>${totales.libres}</strong></div>
        <div>Reservados <strong>${totales.reservados}</strong></div>
        <div>Vendidos <strong>${totales.vendidos}</strong></div>
      </div>
      <table><thead><tr><th>Manzana</th><th>Libres</th><th>Reservados</th><th>Vendidos</th></tr></thead>
      <tbody>${filas}</tbody></table>
      </body></html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <div className="reports-element-0">

          {/* ******************************
      **********************************
      PARA CUANDO SE VAYA A SUBIR EN UN HOSTING
      BORRAR LOS COMENTARIOS ACÁ Y EN EL IMPORT PARA QUE SE MUESTRE EL MODAL EN CONSTRUCCION
      Y COMENTAR TODO EL RESTO DEL CODIGO
      
      import SectionInConstruction from "../components/SectionInConstruction.js";

      <SectionInConstruction />
      
      */}

      <PageHeading
        title="Reportes"
        eyebrow="Información para decidir"
        description="Generá reportes operativos y financieros del loteo."
      />

      {error && <div className="reports-alert">{error}</div>}

      <div className="reports-element-1">
        {/* ESTADO DE VENTAS */}
        <button className="reports-element-2" onClick={imprimirVentas}>
          <span className="reports-element-3">
            <BarChart3 className="reports-element-4" />
          </span>
          <h2 className="reports-element-5">Estado de ventas</h2>
          <p className="reports-element-6">
            Resumen de lotes vendidos, reservados y libres por manzana.
          </p>
          <span className="reports-element-7">Imprimir reporte →</span>
        </button>

        {/* COBRANZAS POR CLIENTE */}
        <button
          onClick={() => setShowDeudores((v) => !v)}
          className="reports-element-8"
        >
          <span className="reports-element-9">
            <ClipboardList className="reports-element-10" />
          </span>
          <h2 className="reports-element-11">Cobranzas por cliente</h2>
          <p className="reports-element-12">
            Detalle de cuotas pagas, pendientes y vencimientos.
          </p>
          <span className="reports-element-13">
            {showDeudores ? "Ocultar deudores" : "Ver clientes deudores"} →
          </span>
        </button>
      </div>

      {/* ESTADO DE VENTAS: TARJETAS + TABLA */}
      <div className="reports-resumen">
        <div className="reports-resumen-card">
          <span className="reports-resumen-label">Total de lotes</span>
          <strong className="reports-resumen-valor">{totales.total}</strong>
        </div>
        <div className="reports-resumen-card reports-resumen-libre">
          <span className="reports-resumen-label">Libres</span>
          <strong className="reports-resumen-valor">{totales.libres}</strong>
        </div>
        <div className="reports-resumen-card reports-resumen-reservado">
          <span className="reports-resumen-label">Reservados</span>
          <strong className="reports-resumen-valor">{totales.reservados}</strong>
        </div>
        <div className="reports-resumen-card reports-resumen-vendido">
          <span className="reports-resumen-label">Vendidos</span>
          <strong className="reports-resumen-valor">{totales.vendidos}</strong>
        </div>
      </div>

      <div className="reports-table-wrap">
        <table className="reports-table">
          <thead>
            <tr>
              <th>Manzana</th>
              <th>Libres</th>
              <th>Reservados</th>
              <th>Vendidos</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={4}>Cargando…</td>
              </tr>
            )}
            {!loading && porManzana.length === 0 && (
              <tr>
                <td colSpan={4}>Sin manzanas cargadas.</td>
              </tr>
            )}
            {porManzana.map((m) => (
              <tr key={m.manzana}>
                <td data-label="Manzana">{m.manzana}</td>
                <td data-label="Libres">{m.libres}</td>
                <td data-label="Reservados">{m.reservados}</td>
                <td data-label="Vendidos">{m.vendidos}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* CLIENTES DEUDORES */}
      {showDeudores && (
        <div className="reports-element-14">
          <div className="reports-deudores-head">
            <h2 className="reports-element-15">
              Clientes deudores y morosos
            </h2>
            <span className="reports-deudores-total">
              Deuda total: <strong>{money(totalAdeudado)}</strong>
            </span>
          </div>

          <div className="reports-element-16">
            {deudores.length === 0 && (
              <p className="reports-empty">
                No hay clientes con deuda pendiente.
              </p>
            )}

            {deudores.map((d) => (
              <div key={d.ventaId} className="reports-element-17">
                <div>
                  <strong className="reports-element-18">
                    {d.comprador}
                  </strong>
                  <p className="reports-element-19">
                    DNI {d.dni} · Lote {d.lote} · Debe {money(d.totalAdeudado)}
                    {d.totalVencido > 0
                      ? ` · Vencido ${money(d.totalVencido)}`
                      : ""}
                    {d.ultimoVencimiento
                      ? ` · Últ. venc. ${fechaCorta(d.ultimoVencimiento)}`
                      : ""}
                  </p>
                </div>
                <Status value={d.estado} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default Reports;
