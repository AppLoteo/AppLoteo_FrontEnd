// @ts-nocheck

import { useEffect, useMemo, useState } from "react";
import { BarChart3, ClipboardList, Printer } from "lucide-react";
import PageHeading from "../components/PageHeading.tsx";
import Button from "../components/Button.tsx";
import Status from "../components/Status.tsx";
import * as api from "../lib/api.ts";
import { formatDate, todayISO } from "../lib/date.ts";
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

const fechaCorta = (iso) => formatDate(iso) || "-";

function Reports() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [ventas, setVentas] = useState(null); // {totales, porManzana}
  const [deudores, setDeudores] = useState([]);
  const [showDeudores, setShowDeudores] = useState(false);
  const [showCobranzas, setShowCobranzas] = useState(false);
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [cobranzas, setCobranzas] = useState(null);
  const [loadingCobranzas, setLoadingCobranzas] = useState(false);
  const [errorCobranzas, setErrorCobranzas] = useState("");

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
    disponibles: 0,
    reservados: 0,
    vendidos: 0,
    total: 0,
  };

  useEffect(() => {
    if (!showCobranzas) return;
    let cancel = false;
    setLoadingCobranzas(true);
    setErrorCobranzas("");
    api
      .getReporteCobranzas(desde, hasta)
      .then((data) => {
        if (!cancel) setCobranzas(data || null);
      })
      .catch((err) => {
        if (!cancel)
          setErrorCobranzas(
            err?.message || "No se pudo cargar el reporte de cobranzas.",
          );
      })
      .finally(() => {
        if (!cancel) setLoadingCobranzas(false);
      });
    return () => {
      cancel = true;
    };
  }, [showCobranzas, desde, hasta]);

  const porManzana = useMemo(() => ventas?.porManzana || [], [ventas]);
  const mediosCobranzas = cobranzas?.medios || [];

  const totalAdeudado = useMemo(
    () => deudores.reduce((a, d) => a + Number(d.totalAdeudado || 0), 0),
    [deudores],
  );

  // Imprimir el estado de ventas (por manzana)
  const imprimirVentas = () => {
    const filas = porManzana
      .map(
        (m) =>
          `<tr><td>${m.manzana}</td><td>${m.disponibles}</td><td>${m.reservados}</td><td>${m.vendidos}</td></tr>`,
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
      <p class="sub">Loteo Balcarce Norte · ${formatDate(todayISO())}</p>
      <div class="tot">
        <div>Total lotes <strong>${totales.total}</strong></div>
        <div>Disponibles <strong>${totales.disponibles}</strong></div>
        <div>Reservados <strong>${totales.reservados}</strong></div>
        <div>Vendidos <strong>${totales.vendidos}</strong></div>
      </div>
      <table><thead><tr><th>Manzana</th><th>Disponibles</th><th>Reservados</th><th>Vendidos</th></tr></thead>
      <tbody>${filas}</tbody></table>
      </body></html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  const imprimirCobranzas = () => {
    if (!cobranzas) return;
    const head = mediosCobranzas
      .map((m) => `<th>${m.nombre}</th>`)
      .join("");
    const filas = (cobranzas.porFecha || [])
      .map(
        (f) =>
          `<tr><td>${fechaCorta(f.fecha)}</td>${mediosCobranzas
            .map((m) => `<td>${money(f.medios?.[m.columna])}</td>`)
            .join("")}<td><strong>${money(f.total)}</strong></td></tr>`,
      )
      .join("");
    const totales = mediosCobranzas
      .map((m) => `<td>${money(cobranzas.totales?.medios?.[m.columna])}</td>`)
      .join("");
    const win = window.open("", "_blank", "width=1100,height=700");
    if (!win) {
      window.print();
      return;
    }
    win.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"/>
      <title>Cobranzas por fecha y medio de pago</title>
      <style>
        body{font-family:Arial,Helvetica,sans-serif;color:#1f2a24;padding:24px;}
        h1{font-size:20px;margin:0 0 6px;}
        .sub{color:#5b6b63;font-size:13px;margin:0 0 20px;}
        table{width:100%;border-collapse:collapse;font-size:12px;}
        th,td{border:1px solid #d8e0dc;padding:6px 8px;text-align:right;}
        th:first-child,td:first-child{text-align:left;}
        th{background:#eef3f0;}
        tr.total td{font-weight:bold;background:#f8faf9;}
      </style></head><body>
      <h1>Cobranzas por fecha y medio de pago</h1>
      <p class="sub">Loteo Balcarce Norte · Desde ${cobranzas.desde ? fechaCorta(cobranzas.desde) : "inicio"} · Hasta ${cobranzas.hasta ? fechaCorta(cobranzas.hasta) : "hoy"}</p>
      <table><thead><tr><th>Fecha</th>${head}<th>Total</th></tr></thead>
      <tbody>${filas}<tr class="total"><td>Total</td>${totales}<td>${money(cobranzas.totales?.total)}</td></tr></tbody></table>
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
            Resumen de lotes vendidos, reservados y disponibles por manzana.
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

        {/* COBRANZAS POR FECHA Y MEDIO DE PAGO */}
        <button
          onClick={() => setShowCobranzas((v) => !v)}
          className="reports-element-8"
        >
          <span className="reports-element-9">
            <Printer className="reports-element-10" />
          </span>
          <h2 className="reports-element-11">Cobranzas por fecha</h2>
          <p className="reports-element-12">
            Importe registrado en cada medio de pago por día.
          </p>
          <span className="reports-element-13">
            {showCobranzas ? "Ocultar reporte" : "Ver reporte"} →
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
          <span className="reports-resumen-label">Disponibles</span>
          <strong className="reports-resumen-valor">{totales.disponibles}</strong>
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
              <th>Disponibles</th>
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
                <td data-label="Disponibles">{m.disponibles}</td>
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

      {/* COBRANZAS POR FECHA Y MEDIO DE PAGO */}
      {showCobranzas && (
        <div className="reports-element-14">
          <div className="reports-deudores-head">
            <h2 className="reports-element-15">
              Cobranzas por fecha y medio de pago
            </h2>
            <Button onClick={imprimirCobranzas} disabled={!cobranzas}>
              <Printer className="reports-element-10" />
              Imprimir reporte
            </Button>
          </div>

          <div className="reports-cobranzas-filtros">
            <label>
              Desde
              <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
            </label>
            <label>
              Hasta
              <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
            </label>
            <Button
              variant="outline"
              onClick={() => {
                setDesde("");
                setHasta("");
              }}
            >
              Limpiar fechas
            </Button>
          </div>

          {errorCobranzas && <div className="reports-alert">{errorCobranzas}</div>}

          <div className="reports-table-wrap">
            <table className="reports-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  {mediosCobranzas.map((m) => (
                    <th key={m.columna}>{m.nombre}</th>
                  ))}
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {loadingCobranzas && (
                  <tr>
                    <td colSpan={mediosCobranzas.length + 2}>Cargando…</td>
                  </tr>
                )}
                {!loadingCobranzas &&
                  (cobranzas?.porFecha || []).length === 0 && (
                    <tr>
                      <td colSpan={mediosCobranzas.length + 2}>
                        No hay cobranzas en el período seleccionado.
                      </td>
                    </tr>
                  )}
                {(cobranzas?.porFecha || []).map((f) => (
                  <tr key={f.fecha}>
                    <td data-label="Fecha">{fechaCorta(f.fecha)}</td>
                    {mediosCobranzas.map((m) => (
                      <td key={m.columna} data-label={m.nombre}>
                        {money(f.medios?.[m.columna])}
                      </td>
                    ))}
                    <td data-label="Total">
                      <strong>{money(f.total)}</strong>
                    </td>
                  </tr>
                ))}
                {!loadingCobranzas && (cobranzas?.porFecha || []).length > 0 && (
                  <tr>
                    <td data-label="Total">
                      <strong>Total</strong>
                    </td>
                    {mediosCobranzas.map((m) => (
                      <td key={m.columna} data-label={m.nombre}>
                        <strong>{money(cobranzas?.totales?.medios?.[m.columna])}</strong>
                      </td>
                    ))}
                    <td data-label="Total general">
                      <strong>{money(cobranzas?.totales?.total)}</strong>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default Reports;
