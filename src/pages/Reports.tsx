// @ts-nocheck

import { useEffect, useMemo, useState } from "react";
import { ClipboardList, Printer } from "lucide-react";
import PageHeading from "../components/PageHeading.tsx";
import Button from "../components/Button.tsx";
import * as api from "../lib/api.ts";
import { formatDate } from "../lib/date.ts";
import "./Reports.css";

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

function EstadoPill({ value }) {
  const v = String(value || "");
  const cls =
    v === "Moroso"
      ? "reports-estado reports-estado-moroso"
      : v === "C. Impagas"
        ? "reports-estado reports-estado-impagas"
        : "reports-estado reports-estado-aldia";
  return <span className={cls}>{v}</span>;
}

function Reports() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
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
        const d = await api.getReporteDeudores();
        if (cancel) return;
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

  const mediosCobranzas = cobranzas?.medios || [];
  const totalDeudor = useMemo(
    () => deudores.reduce((a, d) => a + Number(d.saldoDeudor ?? d.totalAdeudado ?? 0), 0),
    [deudores],
  );
  const totalMoroso = useMemo(
    () => deudores.reduce((a, d) => a + Number(d.saldoMoroso ?? d.totalVencido ?? 0), 0),
    [deudores],
  );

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
            Clientes deudores y morosos: cuotas, saldos y estado.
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

      {/* CLIENTES DEUDORES */}
      {showDeudores && (
        <div className="reports-element-14">
          <div className="reports-deudores-head">
            <h2 className="reports-element-15">
              Clientes deudores y morosos
            </h2>
            <div className="reports-deudores-totales">
              <span className="reports-deudores-total">
                Saldo deudor total: <strong>{money(totalDeudor)}</strong>
              </span>
              <span className="reports-deudores-total">
                Saldo moroso total: <strong>{money(totalMoroso)}</strong>
              </span>
              <span className="reports-deudores-total">
                Total: <strong>{money(totalDeudor + totalMoroso)}</strong>
              </span>
            </div>
          </div>

          <div className="reports-table-wrap reports-deudores-table-wrap">
            <table className="reports-table reports-deudores-table">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>DNI</th>
                  <th>Lote adquirido</th>
                  <th>Tipo de plan</th>
                  <th>Cant. de cuotas</th>
                  <th>Cuotas pagas</th>
                  <th>Cuotas vencidas</th>
                  <th>Saldo deudor</th>
                  <th>Saldo moroso</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td colSpan={10}>Cargando…</td>
                  </tr>
                )}
                {!loading && deudores.length === 0 && (
                  <tr>
                    <td colSpan={10}>No hay clientes con deuda pendiente.</td>
                  </tr>
                )}
                {deudores.map((d) => (
                  <tr key={d.ventaId}>
                    <td data-label="Cliente">{d.comprador}</td>
                    <td data-label="DNI">{d.dni || "-"}</td>
                    <td data-label="Lote adquirido">{d.lote}</td>
                    <td data-label="Tipo de plan">{d.plan}</td>
                    <td data-label="Cant. de cuotas">{d.cantidadCuotas ?? "-"}</td>
                    <td data-label="Cuotas pagas">{d.cuotasPagadas}</td>
                    <td data-label="Cuotas vencidas">{d.cuotasMorosas ?? d.cuotasVencidas ?? 0}</td>
                    <td data-label="Saldo deudor">{money(d.saldoDeudor ?? d.totalAdeudado ?? 0)}</td>
                    <td data-label="Saldo moroso">{money(d.saldoMoroso ?? d.totalVencido ?? 0)}</td>
                    <td data-label="Estado">
                      <EstadoPill value={d.estado} />
                    </td>
                  </tr>
                ))}
                {!loading && deudores.length > 0 && (
                  <tr className="reports-total-row">
                    <td data-label="Cliente" colSpan={7}><strong>Totales</strong></td>
                    <td data-label="Saldo deudor"><strong>{money(totalDeudor)}</strong></td>
                    <td data-label="Saldo moroso"><strong>{money(totalMoroso)}</strong></td>
                    <td data-label="Estado"><strong>{money(totalDeudor + totalMoroso)}</strong></td>
                  </tr>
                )}
              </tbody>
            </table>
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
