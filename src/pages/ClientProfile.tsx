// @ts-nocheck
import React from "react";
import { useMemo, useRef, useState, useEffect } from "react";
import { LogOut, Printer } from "lucide-react";
import Button from "../components/Button.tsx";
import Logo from "../components/Logo.tsx";
import * as api from "../lib/api.ts";
import { formatDate } from "../lib/date.ts";
import "./ClientProfile.css";

// Formatea un numero como moneda USD (dólares) con 2 decimales
const money = (n) => {
  const v = Number(n || 0);
  try {
    return v.toLocaleString("es-AR", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  } catch {
    return `US$${v.toFixed(2)}`;
  }
};

// Iniciales a partir del nombre/apellido
const initials = (nombre, apellido) => {
  const a = String(nombre || "").trim()[0] || "";
  const b = String(apellido || "").trim()[0] || "";
  return (a + b).toUpperCase() || "CL";
};

function ClientProfile({ onLogout }: { onLogout: () => void }) {
  const user = api.getStoredUser() || {};

  const nombreCompleto =
    [user.nombre, user.apellido].filter(Boolean).join(" ") || "Cliente";
  const dni = user.dni || "-";
  const email = user.email || "-";
  const telefono = user.telefono || "-";

  // -----------------------------------------------------------
  // Historial de pagos real del cliente.
  // Se trae desde /cuotas/mis-cuotas (cuotas del comprador logueado,
  // con el lote/manzana/loteo al que pertenecen).
  // -----------------------------------------------------------
  const [cuotasReales, setCuotasReales] = useState([]);
  // Reservas activas del propio cliente (seña pendiente de concretar venta).
  const [reservasReales, setReservasReales] = useState([]);

  useEffect(() => {
    let activo = true;
    (async () => {
      const data = await api.getMisCuotas();
      if (activo) setCuotasReales(Array.isArray(data) ? data : []);
    })();
    return () => {
      activo = false;
    };
  }, []);

  useEffect(() => {
    let activo = true;
    (async () => {
      const data = await api.getReservas();
      if (activo)
        setReservasReales(
          (data || [])
            .map(api.mapReserva)
            .filter(
              (r) => String(r.estado || "").toUpperCase() === "ACTIVA",
            ),
        );
    })();
    return () => {
      activo = false;
    };
  }, []);

  const esPagada = (c) => {
    const estado = String(c?.estado || "").toUpperCase();
    return estado === "PAGADA" || Number(c?.saldo || 0) <= 0;
  };

  const startOfDay = (value) => {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return null;
    d.setHours(0, 0, 0, 0);
    return d;
  };

  const esVencida = (c) => {
    if (esPagada(c)) return false;
    const vencimiento = startOfDay(c?.fechaVencimiento);
    if (!vencimiento) return false;
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    return vencimiento < hoy;
  };

  const historial = useMemo(() => {
    return cuotasReales
      .slice()
      .sort((a, b) => Number(a.numero || 0) - Number(b.numero || 0))
      .map((c) => ({
        nro: c.numero,
        vencimiento: formatDate(c.fechaVencimiento) || "-",
        monto: Number(c.importe || 0),
        pagada: esPagada(c),
        vencida: esVencida(c),
      }));
  }, [cuotasReales]);

  // Texto de la propiedad adjudicada (del primer registro disponible).
  const loteTexto = useMemo(() => {
    const ref = cuotasReales.find(
      (c) => c.loteNombre || c.manzanaNombre || c.loteoNombre,
    );
    if (!ref) return "Sin propiedad asignada";
    const partes = [ref.loteoNombre, ref.manzanaNombre, ref.loteNombre].filter(
      Boolean,
    );
    return partes.length > 0 ? partes.join(" · ") : "Sin propiedad asignada";
  }, [cuotasReales]);

  const totalCuotas = historial.length;
  const valorCuota = historial[0]?.monto || 0;
  const cuotasPagas = historial.filter((c) => c.pagada).length;
  const cuotasImpagas = historial.length - cuotasPagas;
  const totalPagado = cuotasReales.reduce(
    (acc, c) => acc + Math.max(Number(c.importe || 0) - Number(c.saldo || 0), 0),
    0,
  );
  const totalAdeudado = cuotasReales.reduce(
    (acc, c) => acc + Math.max(Number(c.saldo || 0), 0),
    0,
  );
  const cuotasVencidas = cuotasReales.filter((c) => esVencida(c)).length;
  const totalVencido = cuotasReales.reduce(
    (acc, c) => acc + (esVencida(c) ? Math.max(Number(c.saldo || 0), 0) : 0),
    0,
  );

  const printRef = useRef(null);

  const imprimirHistorial = () => {
    const contenido = printRef.current?.innerHTML || "";
    const win = window.open("", "_blank", "width=900,height=700");
    if (!win) {
      window.print();
      return;
    }
    win.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"/>
      <title>Historial de pagos - ${nombreCompleto}</title>
      <style>
        body{font-family:Arial,Helvetica,sans-serif;color:#1f2a24;padding:24px;}
        h1{font-size:20px;margin:0 0 4px;}
        .sub{color:#5b6b63;font-size:13px;margin:0 0 18px;}
        .tot{display:flex;gap:16px;margin:0 0 18px;flex-wrap:wrap;}
        .tot div{border:1px solid #d8e0dc;border-radius:10px;padding:10px 14px;}
        .tot strong{display:block;font-size:18px;}
        table{width:100%;border-collapse:collapse;font-size:13px;}
        th,td{border:1px solid #d8e0dc;padding:8px 10px;text-align:left;}
        th{background:#eef3f0;}
        .pag{color:#15803d;font-weight:700;}
        .imp{color:#b91c1c;font-weight:700;}
        .pend{color:#b45309;font-weight:700;}
      </style></head><body>${contenido}</body></html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <main className="clientprofile-element-0">
      <div className="clientprofile-element-1">
        <div className="clientprofile-element-2">
          <Logo showLoteoName={false} />
          <span className="clientprofile-element-3">CLIENTE</span>
        </div>

        <div className="clientprofile-element-4">
          {/* ----- Encabezado del perfil (solo lectura) ----- */}
          <div className="clientprofile-element-5">
            <div className="clientprofile-element-6">
              <span className="clientprofile-element-7">
                {initials(user.nombre, user.apellido)}
              </span>
              <div>
                <p className="clientprofile-element-8">
                  Perfil personal del cliente
                </p>
                <h1 className="clientprofile-element-9">Mi perfil</h1>
                <p className="clientprofile-element-10">
                  {nombreCompleto} · DNI {dni}
                </p>
                <span className="clientprofile-element-11">
                  {cuotasImpagas === 0 ? "Al d\u00eda" : "Con cuotas pendientes"}
                </span>
              </div>
            </div>
            {/* El cliente NO puede editar su perfil: sin boton de edicion */}
          </div>

          {/* ----- Datos personales (solo lectura) + propiedad ----- */}
          <div className="clientprofile-element-12">
            <div className="clientprofile-element-13">
              <div>
                <span className="clientprofile-element-14">
                  Nombre y apellido
                </span>
                <strong className="clientprofile-element-15">
                  {nombreCompleto}
                </strong>
              </div>
              <div>
                <span className="clientprofile-element-16">Mail</span>
                <strong className="clientprofile-element-17">{email}</strong>
              </div>
              <div>
                <span className="clientprofile-element-18">Teléfono</span>
                <strong className="clientprofile-element-19">
                  {telefono}
                </strong>
              </div>
            </div>

            <div>
              <div className="clientprofile-element-20">
                <p className="clientprofile-element-21">Mi propiedad</p>
                <p className="clientprofile-element-22">{loteTexto}</p>
                <p className="clientprofile-element-23">
                  Plan de financiación en {totalCuotas} cuotas de{" "}
                  {money(valorCuota)}
                </p>
              </div>
              <div className="clientprofile-element-24">
                <div className="clientprofile-element-25">
                  <strong className="clientprofile-element-26">
                    {cuotasPagas}
                  </strong>
                  <span className="clientprofile-element-27">Cuotas pagas</span>
                </div>
                <div className="clientprofile-element-28">
                  <strong className="clientprofile-element-29">
                    {cuotasImpagas}
                  </strong>
                  <span className="clientprofile-element-30">
                    Cuotas impagas
                  </span>
                </div>
                <div className="clientprofile-element-31">
                  <strong className="clientprofile-element-32">
                    {totalCuotas}
                  </strong>
                  <span className="clientprofile-element-33">Total cuotas</span>
                </div>
              </div>
            </div>
          </div>

          {/* ----- Aviso de reserva activa (seña pendiente) ----- */}
          {reservasReales.length > 0 && (
            <div
              style={{
                margin: "0 0 20px",
                padding: "14px 18px",
                borderRadius: "12px",
                background: "#ecfdf5",
                border: "1px solid #a7f3d0",
                color: "#065f46",
              }}
            >
              {reservasReales.map((r) => {
                const partes = [r.loteoNombre, r.manzanaNombre, r.loteNombre]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <p key={r.id} style={{ margin: "2px 0", lineHeight: 1.5 }}>
                    <strong>Tenés una reserva activa</strong>
                    {partes ? ` sobre ${partes}` : ""} por una seña de{" "}
                    {money(r.monto)}. Cuando se concrete la venta, esta seña se
                    toma como parte de pago.
                  </p>
                );
              })}
            </div>
          )}

          {/* ----- Resumen deuda / pagado ----- */}
          <div className="clientprofile-resumen">
            <div className="clientprofile-resumen-card clientprofile-resumen-pago">
              <span className="clientprofile-resumen-label">Total pagado</span>
              <strong className="clientprofile-resumen-valor">
                {money(totalPagado)}
              </strong>
              <span className="clientprofile-resumen-detalle">
                {cuotasPagas} cuota(s) abonada(s)
              </span>
            </div>
            <div className="clientprofile-resumen-card clientprofile-resumen-deuda">
              <span className="clientprofile-resumen-label">Saldo adeudado</span>
              <strong className="clientprofile-resumen-valor">
                {money(totalAdeudado)}
              </strong>
              <span className="clientprofile-resumen-detalle">
                {cuotasImpagas} cuota(s) pendiente(s)
              </span>
            </div>
            <div className="clientprofile-resumen-card clientprofile-resumen-cuota">
              <span className="clientprofile-resumen-label">Valor de la cuota</span>
              <strong className="clientprofile-resumen-valor">
                {money(valorCuota)}
              </strong>
              <span className="clientprofile-resumen-detalle">por mes</span>
            </div>
            {cuotasVencidas > 0 && (
              <div className="clientprofile-resumen-card clientprofile-resumen-vencido">
                <span className="clientprofile-resumen-label">Saldo vencido</span>
                <strong className="clientprofile-resumen-valor">
                  {money(totalVencido)}
                </strong>
                <span className="clientprofile-resumen-detalle">
                  {cuotasVencidas} cuota(s) vencida(s)
                </span>
              </div>
            )}
          </div>

          {/* ----- Historial de pagos (antes de cerrar sesion) ----- */}
          <div className="clientprofile-historial">
            <div className="clientprofile-historial-head">
              <h2 className="clientprofile-historial-title">
                Historial de pagos
              </h2>
              <Button variant="outline" onClick={imprimirHistorial}>
                <Printer className="clientprofile-element-35" />
                Imprimir historial
              </Button>
            </div>

            <div className="clientprofile-historial-tabla-wrap" ref={printRef}>
              <h1 className="clientprofile-print-only">Historial de pagos</h1>
              <p className="sub clientprofile-print-only">
                {nombreCompleto} - DNI {dni}
              </p>
              <div className="tot clientprofile-print-only">
                <div>
                  Total pagado <strong>{money(totalPagado)}</strong>
                </div>
                <div>
                  Saldo adeudado <strong>{money(totalAdeudado)}</strong>
                </div>
                <div>
                  Valor cuota <strong>{money(valorCuota)}</strong>
                </div>
                {cuotasVencidas > 0 && (
                  <div>
                    Saldo vencido <strong>{money(totalVencido)}</strong>
                  </div>
                )}
              </div>
              <table className="clientprofile-historial-tabla">
                <thead>
                  <tr>
                    <th>Cuota</th>
                    <th>Vencimiento</th>
                    <th>Monto</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {historial.map((c) => (
                    <tr key={c.nro}>
                      <td data-label="Cuota">#{c.nro}</td>
                      <td data-label="Vencimiento">{c.vencimiento}</td>
                      <td data-label="Monto">{money(c.monto)}</td>
                      <td data-label="Estado">
                        <span
                          className={`clientprofile-estado-badge ${
                            c.pagada
                              ? "clientprofile-estado-pagada pag"
                              : c.vencida
                                ? "clientprofile-estado-vencida imp"
                                : "clientprofile-estado-pendiente pend"
                          }`}
                        >
                          {c.pagada
                            ? "Pagada"
                            : c.vencida
                              ? "Vencida"
                              : "Pendiente"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* ----- Cerrar sesion (siempre al final) ----- */}
          <div className="clientprofile-element-34">
            <Button variant="danger" onClick={onLogout}>
              <LogOut className="clientprofile-element-35" />
              Cerrar sesión
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}

export default ClientProfile;
