// @ts-nocheck

import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import {
  CircleDollarSign,
  FileText,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";

import Button from "../components/Button.tsx";
import Field from "../components/Field.tsx";
import SelectField from "../components/SelectField.tsx";
import * as api from "../lib/api.ts";
import { formatDate, todayISO } from "../lib/date.ts";
import { scrollToFirstError } from "../lib/formErrors.ts";
import { useDialogBehavior } from "../lib/useDialogBehavior.ts";
import { moneyPrecise } from "../lib/reservas.ts";
import { isAdmin } from "../lib/roles.ts";

import "./Collections.css";
import "../components/ClientSearch.css";

// =====================================================
// CONSTANTES
// =====================================================

const PAYMENT_TYPES = ["Pago cuota/s", "Pago libre"];

const DEFAULT_VALUES = {
  paymentType: "Pago cuota/s",
  amount: "",
  paymentDate: todayISO(),
  observations: "",
};

// =====================================================
// HELPERS
// =====================================================

const money = (n) => moneyPrecise(n);

const toNumber = (value) => {
  const raw = String(value ?? "").trim().replace(/\s/g, "");
  if (!raw) return 0;
  let s = raw.replace(/[^0-9,.\-]/g, "");
  const hasComma = s.includes(",");
  const hasDot = s.includes(".");
  if (hasComma && hasDot) {
    s = s.replace(/\./g, "").replace(",", ".");
  } else if (hasComma) {
    s = s.replace(",", ".");
  } else if (hasDot && (s.match(/\./g) || []).length > 1) {
    s = s.replace(/\./g, "");
  }
  const neg = s.startsWith("-");
  s = s.replace(/-/g, "");
  const n = Number((neg ? "-" : "") + s);
  return Number.isFinite(n) ? n : 0;
};

const toCents = (value: any) => Math.round((toNumber(value) + Number.EPSILON) * 100);
const moneyDiffLabel = (a: number, b: number) => {
  const diff = toCents(a) - toCents(b);
  if (diff === 0) return "Los importes coinciden.";
  const abs = money(Math.abs(diff) / 100);
  return diff < 0 ? `Falta ${abs} para alcanzar el importe a pagar.` : `Sobran ${abs} respecto del importe a pagar.`;
};

const soloNumeros = (s) => String(s ?? "").replace(/[^0-9]/g, "");

const initials = (nombre, apellido) => {
  const a = String(nombre || "").trim()[0] || "";
  const b = String(apellido || "").trim()[0] || "";
  return (a + b).toUpperCase() || "CL";
};

const PAGADA = (estado) => String(estado || "").toUpperCase() === "PAGADA";

const fechaCorta = (iso) => formatDate(iso) || "-";

// =====================================================
// COLLECTIONS
// =====================================================

const CUOTAS_POR_PAGINA = 10;

function Collections({ standalone = false }: { standalone?: boolean }) {
  // ---------------------------------------------------
  // DATOS
  // ---------------------------------------------------
  const [deudores, setDeudores] = useState([]);
  const [medios, setMedios] = useState([]);
  const [reservasPend, setReservasPend] = useState([]);
  const [cuenta, setCuenta] = useState(null); // { comprador, ventas }
  const [selectedVentaId, setSelectedVentaId] = useState(null);
  const seleccionReqRef = useRef(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // buscador (solo por DNI)
  const [query, setQuery] = useState("");

  // usuario logueado (el operador que esta cobrando en este momento)
  const operador = api.getStoredUser();
  const puedeVerDeudaTotal = isAdmin(operador?.role);

  // cobro
  const [selectedCuotas, setSelectedCuotas] = useState([]); // ids
  const [selectedMedios, setSelectedMedios] = useState([]); // ids
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [done, setDone] = useState(false);
  const [ultimoCobro, setUltimoCobro] = useState(null);
  const [cuotasPage, setCuotasPage] = useState(1);

  // historial
  const [showHistorial, setShowHistorial] = useState(false);

  // comprobante (nombre del archivo elegido)
  const [comprobante, setComprobante] = useState("");
  const fileRef = useRef(null);

  const {
    register,
    reset,
    setValue,
    watch,
    trigger,
    formState: { errors },
  } = useForm({ defaultValues: DEFAULT_VALUES, mode: "onChange" });

  const paymentType = watch("paymentType");
  const paymentDate = watch("paymentDate");
  const amount = watch("amount");

  // ---------------------------------------------------
  // CARGA INICIAL (deudores + medios de pago)
  // ---------------------------------------------------
  useEffect(() => {
    let cancel = false;
    (async () => {
      setLoading(true);
      try {
        const [d, m] = await Promise.all([
          api.getDeudores(),
          api.getMediosPago(),
        ]);
        if (cancel) return;
        setDeudores(Array.isArray(d) ? d : []);
        setMedios(Array.isArray(m) ? m : []);
        // Reservas activas (seña tomada, venta todavía no concretada).
        try {
          const rsv = await api.getReservas();
          if (!cancel)
            setReservasPend(
              (rsv || [])
                .map(api.mapReserva)
                .filter(
                  (r) => String(r.estado || "").toUpperCase() === "ACTIVA",
                ),
            );
        } catch {
          /* si falla, no mostramos el panel de reservas */
        }
      } catch (err) {
        if (!cancel)
          setLoadError(
            err?.message ||
              "No se pudieron cargar los datos. Verificá que el backend esté encendido.",
          );
      } finally {
        if (!cancel) setLoading(false);
      }
    })();
    return () => {
      cancel = true;
    };
  }, []);

  // ---------------------------------------------------
  // CLIENTE SELECCIONADO (viene del listado de deudores)
  // ---------------------------------------------------
  const clienteSel = cuenta?.comprador ?? null;

  const ventaActiva = useMemo(() => {
    if (!cuenta?.ventas?.length) return null;
    const encontrada =
      selectedVentaId != null
        ? cuenta.ventas.find(
            (item) => String(item.venta?.id) === String(selectedVentaId),
          )
        : null;
    return (encontrada ?? cuenta.ventas[0])?.venta ?? null;
  }, [cuenta, selectedVentaId]);

  // Cuotas de la venta/lote seleccionado
  const cuotas = useMemo(() => {
    if (!cuenta?.ventas || !ventaActiva) return [];
    const item = cuenta.ventas.find(
      (i) => String(i.venta?.id) === String(ventaActiva.id),
    );
    if (!item) return [];
    const venta = item.venta;
    return (item.cuotas ?? [])
      .map((c) => ({
        ...c,
        ventaId: venta.id,
        loteNombre: venta.lote?.nombre ?? "",
        manzanaNombre: venta.lote?.manzana?.nombre ?? "",
        loteoNombre: venta.lote?.manzana?.loteo?.nombre ?? "",
        pagoMedioId: venta.pagoMedioId ?? null,
        pagoMedioNombre: venta.pagoMedio?.nombre ?? "",
      }))
      .sort((a, b) => Number(a.numero) - Number(b.numero));
  }, [cuenta, ventaActiva]);

  // Selección consecutiva por venta: se puede seleccionar una cuota si la
  // inmediatamente anterior está seleccionada o ya está saldada.
  const cuotaHabilitada = (cuota, seleccion = selectedCuotas) => {
    const anteriores = cuotas
      .filter(
        (c) =>
          String(c.ventaId) === String(cuota.ventaId) &&
          Number(c.numero) < Number(cuota.numero),
      )
      .sort((a, b) => Number(a.numero) - Number(b.numero));
    if (anteriores.length === 0) return true;
    const anterior = anteriores[anteriores.length - 1];
    if (Number(anterior.saldo || 0) <= 0 || PAGADA(anterior.estado)) return true;
    return seleccion.includes(anterior.id);
  };

  const normalizarSeleccionCuotas = (ids, listaCuotas = cuotas) => {
    const valid = new Set<number>();
    const porVenta = new Map<string, any[]>();
    for (const c of listaCuotas) {
      const key = String(c.ventaId);
      if (!porVenta.has(key)) porVenta.set(key, []);
      porVenta.get(key)!.push(c);
    }
    for (const [, arr] of porVenta) {
      arr.sort((a, b) => Number(a.numero) - Number(b.numero));
      let prevSelected = false;
      for (let i = 0; i < arr.length; i++) {
        const c = arr[i];
        const pagada = Number(c.saldo || 0) <= 0 || PAGADA(c.estado);
        if (!ids.includes(c.id)) {
          prevSelected = false;
          continue;
        }
        const anterior = i > 0 ? arr[i - 1] : null;
        const anteriorOk =
          !anterior ||
          Number(anterior.saldo || 0) <= 0 ||
          PAGADA(anterior.estado) ||
          prevSelected;
        if (anteriorOk && !pagada) {
          valid.add(c.id);
          prevSelected = true;
        } else {
          prevSelected = false;
        }
      }
    }
    return ids.filter((id) => valid.has(id));
  };

  // Si una cuota seleccionada deja de ser válida (por ejemplo al recargar
  // la cuenta), la quitamos manteniendo continuidad.
  useEffect(() => {
    setSelectedCuotas((prev) => {
      const next = normalizarSeleccionCuotas(prev, cuotas);
      return next.length === prev.length && next.every((id, i) => id === prev[i])
        ? prev
        : next;
    });
  }, [cuotas]);

  const cuotasPendientes = useMemo(
    () => cuotas.filter((c) => Number(c.saldo) > 0),
    [cuotas],
  );

  const cuotasTotalPages = Math.max(
    1,
    Math.ceil(cuotasPendientes.length / CUOTAS_POR_PAGINA),
  );
  const cuotasPageSafe = Math.min(cuotasPage, cuotasTotalPages);
  const cuotasPendientesPagina = useMemo(() => {
    const start = (cuotasPageSafe - 1) * CUOTAS_POR_PAGINA;
    return cuotasPendientes.slice(start, start + CUOTAS_POR_PAGINA);
  }, [cuotasPendientes, cuotasPageSafe]);

  useEffect(() => {
    setCuotasPage(1);
  }, [clienteSel?.id, ventaActiva?.id]);

  useEffect(() => {
    if (cuotasPage > cuotasTotalPages) setCuotasPage(cuotasTotalPages);
  }, [cuotasPage, cuotasTotalPages]);

  const totalDeuda = useMemo(
    () => cuotas.reduce((a, c) => a + Number(c.saldo || 0), 0),
    [cuotas],
  );

  const cuotasPagas = useMemo(
    () =>
      cuotas.filter(
        (c) =>
          PAGADA(c.estado) ||
          (Number(c.saldo || 0) <= 0 && Number(c.importe || 0) > 0),
      ).length,
    [cuotas],
  );
  const cuotasParciales = useMemo(
    () =>
      cuotas.filter(
        (c) =>
          !PAGADA(c.estado) &&
          Number(c.saldo || 0) > 0 &&
          Number(c.saldo || 0) < Number(c.importe || 0),
      ).length,
    [cuotas],
  );
  const cuotasPendientesCount = useMemo(
    () =>
      cuotas.filter(
        (c) =>
          !PAGADA(c.estado) &&
          Number(c.importe || 0) > 0 &&
          Number(c.saldo || 0) >= Number(c.importe || 0),
      ).length,
    [cuotas],
  );

  const loteTexto = useMemo(() => {
    if (!ventaActiva) return "Sin lote asignado";
    const lote = ventaActiva.lote?.nombre ?? "";
    const mz = ventaActiva.lote?.manzana?.nombre ?? "";
    const loteo = ventaActiva.lote?.manzana?.loteo?.nombre ?? "";
    return [loteo, mz, lote].filter(Boolean).join(" · ");
  }, [ventaActiva]);

  // ---------------------------------------------------
  // FILTRO DEL BUSCADOR (DNI o lote)
  // ---------------------------------------------------
  const resultados = useMemo(() => {
    const q = query.trim();
    if (!q) return deudores;
    return deudores.filter((d) => String(d.dni || "").includes(q));
  }, [deudores, query]);

  // ---------------------------------------------------
  // SELECCIONAR CLIENTE -> trae su cuenta corriente
  // ---------------------------------------------------
  const seleccionar = async (deudor) => {
    const reqId = ++seleccionReqRef.current;
    setSelectedCuotas([]);
    setSelectedMedios([]);
    setDone(false);
    setUltimoCobro(null);
    clearErrorsSilently();

    if (selectedVentaId === deudor.ventaId) {
      setSelectedVentaId(null);
      setCuenta(null);
      setLoadError("");
      return;
    }

    setLoadError("");
    try {
      const data = await api.getCuentaComprador(deudor.compradorId);
      if (reqId !== seleccionReqRef.current) return;
      setCuenta(data);
      setSelectedVentaId(deudor.ventaId);
      reset({ ...DEFAULT_VALUES, paymentDate: todayISO() });
    } catch (err) {
      if (reqId !== seleccionReqRef.current) return;
      setCuenta(null);
      setSelectedVentaId(null);
      setLoadError(
        err?.message || "No se pudo traer la cuenta corriente del cliente.",
      );
    }
  };

  const clearErrorsSilently = () => {
    setSubmitError("");
  };

  // ---------------------------------------------------
  // TOGGLES de cuotas y medios
  // ---------------------------------------------------
  const toggleCuota = (id) => {
    setSubmitError("");
    setSelectedCuotas((prev) => {
      const cuota = cuotas.find((c) => c.id === id);
      if (!cuota) return prev;
      if (prev.includes(id)) {
        // Al deseleccionar una cuota, quitar también las posteriores seleccionadas de la misma venta.
        const posteriores = new Set(
          cuotas
            .filter(
              (c) =>
                String(c.ventaId) === String(cuota.ventaId) &&
                Number(c.numero) >= Number(cuota.numero),
            )
            .map((c) => c.id),
        );
        return prev.filter((x) => !posteriores.has(x));
      }
      if (!cuotaHabilitada(cuota, prev)) return prev;
      return [...prev, id];
    });
  };

  // Sugerir importe: saldo de las cuotas seleccionadas
  const sugerido = useMemo(() => {
    const total = cuotas
      .filter((c) => selectedCuotas.includes(c.id))
      .reduce((a, c) => a + Number(c.saldo || 0), 0);
    return Math.round((total + Number.EPSILON) * 100) / 100;
  }, [cuotas, selectedCuotas]);

  const importeAPagar = useMemo(() => {
    if (paymentType === "Pago cuota/s") return sugerido;
    return toNumber(amount);
  }, [paymentType, sugerido, amount]);

  const totalMedios = useMemo(
    () => Math.round(selectedMedios.reduce((a, m) => a + toNumber(m.importe), 0) * 100) / 100,
    [selectedMedios],
  );

  const toggleMedio = (id) => {
    setSubmitError("");
    const medio = medios.find((m) => m.id === id);
    setSelectedMedios((prev) => {
      const yaEsta = prev.some((x) => x.medioPagoId === id);
      if (yaEsta) return prev.filter((x) => x.medioPagoId !== id);
      return [
        ...prev,
        { medioPagoId: id, nombre: medio?.nombre ?? "", importe: "" },
      ];
    });
  };

  const setImporteMedio = (id, value) => {
    const clean = String(value ?? "").replace(/[^0-9.,]/g, "").replace(",", ".");
    setSelectedMedios((prev) =>
      prev.map((x) => (x.medioPagoId === id ? { ...x, importe: clean } : x)),
    );
  };

  const importesCoinciden = toCents(importeAPagar) > 0 && toCents(importeAPagar) === toCents(totalMedios);
  const mediosValidos = selectedMedios.length > 0 && selectedMedios.every((m) => toNumber(m.importe) > 0);
  const puedeConfirmar =
    !!clienteSel &&
    !!ventaActiva &&
    !saving &&
    toCents(importeAPagar) > 0 &&
    mediosValidos &&
    importesCoinciden &&
    (paymentType !== "Pago cuota/s" || selectedCuotas.length > 0);

  // Sin autocompletado forzado: el importe de cada medio lo ingresa el usuario.

  useEffect(() => {
    if (paymentType === "Pago cuota/s") {
      setValue("amount", sugerido > 0 ? sugerido.toFixed(2) : "", { shouldValidate: true });
    }
  }, [sugerido, paymentType, setValue]);

  useEffect(() => {
    if (paymentType === "Pago libre") {
      setSelectedCuotas([]);
    }
  }, [paymentType]);

  // Si la venta tiene un medio acordado, lo dejamos marcado por defecto
  useEffect(() => {
    if (!ventaActiva) return;
    const medioId = ventaActiva.pagoMedioId;
    if (!medioId) return;
    setSelectedMedios((prev) => {
      if (prev.length > 0) return prev;
      const medio = medios.find((m) => m.id === medioId);
      if (!medio) return prev;
      return [{ medioPagoId: medioId, nombre: medio.nombre, importe: "" }];
    });
  }, [ventaActiva, medios]);

  // ---------------------------------------------------
  // SUBMIT: registrar el cobro en la base
  // ---------------------------------------------------
  const registrar = async () => {
    setSubmitError("");
    if (saving) return;

    const valid = await trigger();
    if (!valid) {
      setTimeout(() => scrollToFirstError(".collections-form"), 0);
      return;
    }

    if (!clienteSel) {
      setSubmitError("Primero seleccioná un cliente de la lista.");
      return;
    }
    if (!ventaActiva) {
      setSubmitError("Ese cliente no tiene una venta activa para cobrar.");
      return;
    }

    const total = importeAPagar;
    const amountRaw = String(paymentType === "Pago cuota/s" ? total : amount ?? "").trim();
    if (amountRaw.startsWith("-") || toCents(total) <= 0) {
      setSubmitError("Ingresá un importe mayor a cero (no se permiten valores negativos).");
      return;
    }

    if (paymentType === "Pago cuota/s" && selectedCuotas.length === 0) {
      setSubmitError("Seleccioná al menos una cuota para cobrar.");
      return;
    }

    if (selectedMedios.length === 0) {
      setSubmitError("Marcá al menos un medio de pago.");
      return;
    }

    const conImporte = selectedMedios.map((m) => ({
      ...m,
      importeNum: toNumber(m.importe),
    }));
    if (conImporte.some((m) => toCents(m.importeNum) <= 0)) {
      setSubmitError("Cada medio de pago activado debe tener un importe mayor que cero.");
      return;
    }
    const sumaCargada = Math.round(conImporte.reduce((a, m) => a + m.importeNum, 0) * 100) / 100;
    if (toCents(sumaCargada) !== toCents(total)) {
      setSubmitError("El total de medios de pago debe coincidir exactamente con el importe a pagar.");
      return;
    }

    const mediosPayload = conImporte.map((m) => ({
      medioPagoId: m.medioPagoId,
      importe: m.importeNum,
    }));

    setSaving(true);
    try {
      const pagoCreado = await api.createPago({
        ventaId: ventaActiva.id,
        fechaPago: paymentDate || todayISO(),
        importeTotal: total,
        moneda: "USD",
        observaciones: String(watch("observations") || "").trim() || null,
        comprobanteUrl: comprobante || null,
        cuotaIds: paymentType === "Pago cuota/s" ? selectedCuotas : undefined,
        tipoPago: paymentType === "Pago cuota/s" ? "Pago cuota/s" : "Pago libre",
        mediosPago: mediosPayload,
      });

      setUltimoCobro({
        cliente: `${clienteSel.nombre} ${clienteSel.apellido}`,
        dni: clienteSel.dni,
        total,
        fecha: paymentDate,
        moneda: "USD",
        cotizacionDolar: pagoCreado?.cotizacionDolar ?? null,
        medios: conImporte.map((m) => `${m.nombre} (${money(m.importeNum)})`),
        cuotas: cuotas
          .filter((c) => selectedCuotas.includes(c.id))
          .map((c) => c.numero),
      });

      setDone(true);
      setComprobante("");
      setSelectedCuotas([]);
      setSelectedMedios([]);

      // Refrescar la cuenta del cliente y los deudores
      try {
        const data = await api.getCuentaComprador(clienteSel.id);
        setCuenta(data);
      } catch {
        /* si falla, se ve igual el éxito */
      }
      api.getDeudores().then((d) => setDeudores(Array.isArray(d) ? d : []));
    } catch (err) {
      setSubmitError(
        err?.message ||
          "No se pudo registrar el cobro. Verificá el backend e intentá de nuevo.",
      );
    } finally {
      setSaving(false);
    }
  };

  // ---------------------------------------------------
  // COMPROBANTE
  // ---------------------------------------------------
  const imprimirComprobante = () => {
    const c = ultimoCobro;
    if (!c) return;
    const win = window.open("", "_blank", "width=900,height=700");
    if (!win) {
      window.print();
      return;
    }
    win.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"/>
      <title>Comprobante de cobro</title>
      <style>
        body{font-family:Arial,Helvetica,sans-serif;color:#1f2a24;padding:28px;}
        h1{font-size:20px;margin:0 0 4px;}
        .sub{color:#5b6b63;font-size:13px;margin:0 0 20px;}
        table{width:100%;border-collapse:collapse;font-size:14px;}
        td,th{border:1px solid #d8e0dc;padding:10px 12px;text-align:left;}
        th{background:#eef3f0;width:38%;}
        .firma{margin-top:40px;font-size:12px;color:#5b6b63;}
      </style></head><body>
      <h1>Comprobante de cobro</h1>
      <p class="sub">Loteo Balcarce Norte · ${fechaCorta(c.fecha)}</p>
      <table>
        <tr><th>Cliente</th><td>${c.cliente}</td></tr>
        <tr><th>DNI</th><td>${c.dni}</td></tr>
        <tr><th>Importe</th><td>${money(c.total)} (${c.moneda})</td></tr>
        ${c.cotizacionDolar != null ? `<tr><th>Cotización dólar</th><td>${money(c.cotizacionDolar)}</td></tr>` : ""}
        <tr><th>Cuotas</th><td>${c.cuotas.length ? c.cuotas.map((n) => `N° ${n}`).join(", ") : "- (pago a cuenta)"}</td></tr>
        <tr><th>Medios de pago</th><td>${c.medios.join(", ")}</td></tr>
      </table>
      <p class="firma">Recibí conforme el importe detallado.</p>
      </body></html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  const enviarWhatsapp = () => {
    const c = ultimoCobro;
    if (!c) return;
    const tel = soloNumeros(clienteSel?.telefono);
    const texto = `Hola ${c.cliente}, registramos tu pago de ${money(
      c.total,
    )} el ${fechaCorta(c.fecha)}. ¡Gracias!`;
    const base = tel ? `https://wa.me/54${tel}` : "https://wa.me/";
    window.open(`${base}?text=${encodeURIComponent(texto)}`, "_blank");
  };

  const enviarMail = () => {
    const c = ultimoCobro;
    if (!c) return;
    const asunto = "Comprobante de pago - Loteo Balcarce Norte";
    const cuerpo = `Hola ${c.cliente}, adjuntamos el comprobante de tu pago de ${money(
      c.total,
    )} del ${fechaCorta(c.fecha)}. ¡Gracias!`;
    const destino = clienteSel?.email ? String(clienteSel.email) : "";
    window.open(
      `mailto:${destino}?subject=${encodeURIComponent(
        asunto,
      )}&body=${encodeURIComponent(cuerpo)}`,
      "_blank",
    );
  };

  const fechaDeCuota = (c) => c.fechaVencimiento;

  // ===================================================
  // RENDER
  // ===================================================

  return (
    <div className="collections-container">
              
              
      {/* ******************************
      **********************************
      PARA CUANDO SE VAYA A SUBIR EN UN HOSTING
      BORRAR LOS COMENTARIOS ACÁ Y EN EL IMPORT PARA QUE SE MUESTRE EL MODAL EN CONSTRUCCION
      Y COMENTAR TODO EL RESTO DEL CODIGO
      
       import SectionInConstruction from "../components/SectionInConstruction.js";

      <SectionInConstruction />
      
      */}


      {/* ============================ SALUDO DEL OPERADOR ============================ */}
      <div className="collections-greeting">
        <span className="collections-greeting-avatar">
          {initials(operador?.nombre, operador?.apellido)}
        </span>
        <div className="collections-greeting-text">
          <span className="collections-greeting-eyebrow">Sesión de cobranzas</span>
          <strong className="collections-greeting-name">
            {operador
              ? `Hola, ${`${operador.nombre || ""} ${operador.apellido || ""}`.trim() || "usuario"}`
              : "Hola"}
          </strong>
          <span className="collections-greeting-role">
            {operador?.role
              ? `Estás operando como ${operador.role}`
              : "Usuario del sistema"}
          </span>
        </div>
      </div>

      {/* ============================ BUSCADOR ============================ */}
      <section className="clientsearch-element-0">
        <div className="clientsearch-element-1">
          <div>
            <p className="clientsearch-element-2">Buscar cliente</p>
            <h2 className="clientsearch-element-3">Seleccioná a quién cobrar</h2>
            <p className="clientsearch-element-4">
              Buscá por DNI para cargar la cuota correcta.
            </p>
          </div>
        </div>

        <div className="clientsearch-element-6">
          <div className="clientsearch-element-7">
            <Search className="clientsearch-element-8" />
            <input
              value={query}
              onChange={(e) => setQuery(soloNumeros(e.target.value))}
              inputMode="numeric"
              maxLength={8}
              placeholder="Ingresá el DNI del cliente (sin puntos)"
              className="clientsearch-element-9"
              autoComplete="off"
            />
          </div>
        </div>

        {loadError && <div className="collections-alert">{loadError}</div>}

        {/* LISTA DE DEUDORES */}
        <div className="clientsearch-element-11">
          {loading ? (
            <p className="clientsearch-element-16">Cargando clientes…</p>
          ) : resultados.length ? (
            resultados.slice(0, 40).map((d) => {
              const checked = selectedVentaId === d.ventaId;
              return (
                <label
                  key={d.ventaId}
                  className={`clientsearch-element-12 ${checked ? "clientsearch-element-12-checked" : ""}`}
                >
                  <input
                    type="checkbox"
                    className="clientsearch-checkbox"
                    checked={checked}
                    onChange={() => seleccionar(d)}
                  />
                  <span className="clientsearch-result-info">
                    <strong className="clientsearch-element-13">
                      {d.comprador}
                    </strong>
                    <span className="clientsearch-element-14">
                      DNI {d.dni} · Lote {d.lote}
                      {puedeVerDeudaTotal && d.totalAdeudado != null
                        ? ` · Debe ${money(d.totalAdeudado)}`
                        : ""}
                    </span>
                  </span>
                </label>
              );
            })
          ) : (
            <p className="clientsearch-element-16">
              No hay clientes con ese dato (o todos están al día).
            </p>
          )}
        </div>

        {/* RESERVAS PENDIENTES (seña tomada, venta aún no concretada) */}
        {reservasPend.length > 0 && (
          <div
            style={{
              marginTop: "16px",
              padding: "14px 16px",
              borderRadius: "12px",
              background: "#fffbeb",
              border: "1px solid #fde68a",
            }}
          >
            <strong style={{ color: "#92400e", fontSize: "14px" }}>
              Reservas pendientes de concretar ({reservasPend.length})
            </strong>
            <p
              style={{
                margin: "4px 0 10px",
                color: "#92400e",
                fontSize: "13px",
              }}
            >
              Estos clientes ya dejaron una seña. Todavía no generan cuotas:
              aparecerán para cobrar cuando se registre la venta.
            </p>
            {reservasPend.map((r) => {
              const partes = [r.loteoNombre, r.manzanaNombre, r.loteNombre]
                .filter(Boolean)
                .join(" · ");
              return (
                <div
                  key={r.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "12px",
                    padding: "6px 0",
                    borderTop: "1px solid #fde68a",
                    color: "#78350f",
                    fontSize: "13px",
                  }}
                >
                  <span>
                    <strong>{r.clienteNombre || "Cliente"}</strong>
                    {r.clienteDni ? ` · DNI ${r.clienteDni}` : ""}
                    {partes ? ` · ${partes}` : ""}
                  </span>
                  <span style={{ whiteSpace: "nowrap" }}>
                    Seña {money(r.monto)}
                  </span>
                </div>
              );
            })}
          </div>
        )}

      </section>

      {/* ============================ ENCABEZADO ============================ */}
      <div className="collections-header">
        <div>
          <p className="collections-eyebrow">Cobranza individual</p>
          <h1 className="collections-title">Registrar cuota</h1>
          <p className="collections-description">
            Cobro asignado a un cliente y lote específico.
          </p>
        </div>

        {!standalone && clienteSel && (
          <Button variant="outline" onClick={() => setShowHistorial(true)}>
            <FileText className="collections-icon" />
            Historial de pagos
          </Button>
        )}
      </div>

      <div className="collections-content">
        {/* ====================== TARJETA CLIENTE ====================== */}
        {clienteSel && (
          <div className="collections-client-card">
            <div className="collections-client-header">
              <span className="collections-avatar">
                {initials(clienteSel.nombre, clienteSel.apellido)}
              </span>
              <div>
                <p className="collections-client-name">
                  {clienteSel.nombre} {clienteSel.apellido}
                </p>
                <p className="collections-client-info">
                  DNI {clienteSel.dni}
                </p>
              </div>
            </div>

            <div className="collections-client-details">
              <div className="collections-detail-row">
                <span>Propiedad</span>
                <strong>{loteTexto}</strong>
              </div>
              <div className="collections-detail-row">
                <span>Plan</span>
                <strong>
                  {ventaActiva?.formatoPago ||
                    (ventaActiva?.cantidadCuotas
                      ? `${ventaActiva.cantidadCuotas} cuotas`
                      : "-")}
                </strong>
              </div>
              <div className="collections-detail-row">
                <span>Próximo vencimiento</span>
                <strong>
                  {cuotasPendientes[0]
                    ? fechaCorta(cuotasPendientes[0].fechaVencimiento)
                    : "-"}
                </strong>
              </div>
            </div>

            <div className="collections-stats">
              <div className="collections-stat">
                <strong>{cuotasPagas}</strong>
                <span>Pagas</span>
              </div>
              <div className="collections-stat">
                <strong>{cuotasParciales}</strong>
                <span>Parciales</span>
              </div>
              <div className="collections-stat">
                <strong>{cuotasPendientesCount}</strong>
                <span>Pendientes</span>
              </div>
              {puedeVerDeudaTotal ? (
                <div className="collections-stat collections-stat-current">
                  <strong>{money(totalDeuda)}</strong>
                  <span>Deuda total</span>
                </div>
              ) : null}
            </div>
          </div>
        )}

        {/* ====================== ÉXITO ====================== */}
        {done ? (
          <div className="collections-form-card">
            <div className="collections-success">
              <span className="collections-success-icon">
                <ShieldCheck />
              </span>
              <h2>Cobro registrado</h2>
              <p>
                El cobro de {ultimoCobro?.cliente} por {money(ultimoCobro?.total)}{" "}
                quedó registrado y ya se descontó de las cuotas.
              </p>

              <div className="collections-success-button-row">
                <Button
                  onClick={imprimirComprobante}
                  className="collections-success-button-small"
                >
                  Imprimir/Descargar comprobante
                </Button>
                <Button
                  onClick={enviarWhatsapp}
                  className="collections-success-button-small"
                >
                  Enviar por WhatsApp
                </Button>
                <Button
                  onClick={enviarMail}
                  className="collections-success-button-small"
                >
                  Enviar por correo
                </Button>
              </div>

              <Button
                onClick={() => setDone(false)}
                className="collections-success-button"
              >
                Registrar otro cobro
              </Button>
            </div>
          </div>
        ) : (
          /* ====================== FORMULARIO ====================== */
          <div className="collections-form-card">
            {!clienteSel ? (
              <div className="collections-empty">
                Para registrar un cobro, primero buscá y seleccioná un cliente
                de la lista de arriba.
              </div>
            ) : (
              <div className="collections-form">
                <div>
                  <p className="collections-form-eyebrow">Datos del cobro</p>
                  <h2 className="collections-form-title">Confirmar pago</h2>
                </div>

                <div className="collections-fields">
                  {/* TIPO DE PAGO */}
                  <SelectField
                    label="Tipo de pago"
                    options={PAYMENT_TYPES}
                    value={paymentType || ""}
                    onChange={(e) => {
                      setSubmitError("");
                      setValue("paymentType", e.target.value, {
                        shouldDirty: true,
                      });
                    }}
                  />

                  {/* CUOTAS A COBRAR */}
                  {paymentType === "Pago cuota/s" && (
                    <div className="collections-payment-methods">
                      <div className="collections-payment-header">
                        <span>Cuotas a cobrar</span>
                        <small>Seleccioná cuotas pendientes en orden secuencial</small>
                      </div>

                      <div className="collections-payment-options">
                        {cuotasPendientes.length === 0 && (
                          <small>Este cliente no tiene cuotas pendientes.</small>
                        )}
                        {cuotasPendientesPagina.map((c) => {
                          const habilitada = cuotaHabilitada(c);
                          return (
                            <label
                              key={c.id}
                              className={`collections-payment-option ${habilitada ? "" : "collections-payment-option-disabled"}`}
                              title={habilitada ? undefined : "Debés abonar las cuotas anteriores antes de esta cuota."}
                            >
                              <input
                                type="checkbox"
                                checked={selectedCuotas.includes(c.id)}
                                disabled={!habilitada}
                                onChange={() => toggleCuota(c.id)}
                              />
                              <span>
                                Cuota {c.numero} de {cuotas.length} · {money(c.saldo)} · vence {fechaCorta(fechaDeCuota(c))}
                                {!habilitada ? " · Aboná primero las cuotas anteriores" : ""}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                      {cuotasPendientes.length > CUOTAS_POR_PAGINA && (
                        <div className="collections-cuotas-pagination">
                          <small>
                            Mostrando {(cuotasPageSafe - 1) * CUOTAS_POR_PAGINA + 1}-{Math.min(cuotasPageSafe * CUOTAS_POR_PAGINA, cuotasPendientes.length)} de {cuotasPendientes.length} cuotas
                          </small>
                          <div className="collections-cuotas-pagination-actions">
                            <Button type="button" variant="outline" disabled={cuotasPageSafe <= 1} onClick={() => setCuotasPage((p) => Math.max(1, p - 1))}>Anterior</Button>
                            <span className="collections-cuotas-page">{cuotasPageSafe} / {cuotasTotalPages}</span>
                            <Button type="button" variant="outline" disabled={cuotasPageSafe >= cuotasTotalPages} onClick={() => setCuotasPage((p) => Math.min(cuotasTotalPages, p + 1))}>Siguiente</Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* IMPORTE */}
                  {paymentType === "Pago libre" ? (
                    <Field
                      label="Importe a cobrar (pago libre) *"
                      placeholder="Ej. 420000"
                      inputMode="decimal"
                      error={errors.amount?.message}
                      {...register("amount", {
                        required: "Ingresá el importe a cobrar.",
                        validate: (v) => {
                          const raw = String(v ?? "").trim();
                          if (raw.startsWith("-")) return "El importe no puede ser negativo.";
                          return toNumber(v) > 0 || "Ingresá un importe válido mayor a cero.";
                        },
                      })}
                    />
                  ) : (
                    <Field
                      label="Importe a pagar (suma de cuotas seleccionadas)"
                      placeholder="Seleccioná cuotas"
                      inputMode="decimal"
                      readOnly
                      value={amount || ""}
                    />
                  )}

                  {/* MEDIOS DE PAGO */}
                  <div className="collections-payment-methods">
                    <div className="collections-payment-header">
                      <span>Medios de pago *</span>
                      <small>Marcá uno o varios y cargá el importe de cada uno.</small>
                    </div>

                    <div className="collections-payment-options">
                      {medios.length === 0 && <small>No hay medios de pago cargados en el sistema.</small>}
                      {medios.map((m) => {
                        const sel = selectedMedios.find((x) => x.medioPagoId === m.id);
                        return (
                          <div key={m.id} className="collections-payment-option collections-payment-option-row">
                            <label className="collections-payment-check">
                              <input type="checkbox" checked={!!sel} onChange={() => toggleMedio(m.id)} />
                              <span>{m.nombre}</span>
                            </label>
                            {sel && (
                              <input
                                className="collections-medio-importe"
                                placeholder="Importe"
                                inputMode="decimal"
                                value={sel.importe}
                                onChange={(e) => setImporteMedio(m.id, e.target.value)}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="collections-payment-methods">
                    <div className="collections-payment-header">
                      <span>Resumen del cobro</span>
                      <small>La confirmación se habilita cuando los importes coinciden.</small>
                    </div>
                    <div className="collections-payment-options">
                      <div className="collections-payment-option">
                        <span><strong>Importe a pagar:</strong> {money(importeAPagar)}</span>
                        <small style={{ display: "block", color: "#64748b" }}>
                          {paymentType === "Pago cuota/s" ? "Suma de cuotas seleccionadas" : "Importe ingresado en pago libre"}
                        </small>
                      </div>
                      <div className="collections-payment-option">
                        <span><strong>Total de medios de pago:</strong> {money(totalMedios)}</span>
                        <small style={{ display: "block", color: "#64748b" }}>Suma de importes ingresados por medio</small>
                      </div>
                      <div className="collections-payment-option">
                        <span style={{ color: toCents(importeAPagar) === toCents(totalMedios) ? "#166534" : "#9a3412" }}>
                          <strong>Diferencia:</strong> {moneyDiffLabel(totalMedios, importeAPagar)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* FECHA */}
                  <Field
                    label="Fecha de cobro *"
                    type="date"
                    error={errors.paymentDate?.message}
                    {...register("paymentDate", { required: "Ingresá la fecha de cobro." })}
                  />

                  {/* COMPROBANTE */}
                  <div className="collections-observations">
                    <span>Comprobante de pago</span>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*,.pdf"
                      style={{ display: "none" }}
                      onChange={(e) =>
                        setComprobante(e.target.files?.[0]?.name || "")
                      }
                    />
                    <Button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                    >
                      Seleccionar comprobante
                    </Button>
                    <small>
                      {comprobante
                        ? `Archivo seleccionado: ${comprobante}`
                        : "Podés adjuntar una imagen o PDF del comprobante."}
                    </small>
                  </div>
                </div>

                {/* OBSERVACIONES */}
                <label className="collections-observations">
                  <span>Observaciones</span>
                  <textarea
                    placeholder="Detalle opcional del cobro"
                    className="collections-textarea"
                    {...register("observations")}
                  />
                </label>

                {submitError && (
                  <div className="collections-alert">{submitError}</div>
                )}

                <div className="collections-actions">
                  <Button onClick={registrar} >
                    <CircleDollarSign className="collections-icon" />
                    {saving ? "Registrando..." : "Registrar cobro"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ====================== MODAL HISTORIAL ====================== */}
      {showHistorial && (
        <HistorialModal
          cuotas={cuotas}
          pagos={ventaActiva?.pagos ?? []}
          onClose={() => setShowHistorial(false)}
        />
      )}
    </div>
  );
}

// =====================================================
// MODAL HISTORIAL DE PAGOS
// =====================================================

function HistorialModal({ cuotas, pagos, onClose }) {
  useDialogBehavior(onClose);

  return (
    <div
      className="collections-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Historial de pagos"
      onClick={onClose}
    >
      <div
        className="collections-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="collections-modal-head">
          <h3 className="collections-modal-title">Historial de pagos</h3>
          <button
            type="button"
            className="collections-clear"
            onClick={onClose}
          >
            <X size={16} /> Cerrar
          </button>
        </div>

        <h4 className="collections-hist-sub">Cuotas</h4>
        <div className="collections-hist-wrap">
          <table className="collections-hist-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Vencimiento</th>
                <th>Importe</th>
                <th>Saldo</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {cuotas.length === 0 && (
                <tr>
                  <td colSpan={5}>Sin cuotas.</td>
                </tr>
              )}
              {cuotas.map((c) => (
                <tr key={c.id}>
                  <td data-label="#">{c.numero}</td>
                  <td data-label="Vencimiento">
                    {fechaCorta(c.fechaVencimiento)}
                  </td>
                  <td data-label="Importe">{money(c.importe)}</td>
                  <td data-label="Saldo">{money(c.saldo)}</td>
                  <td data-label="Estado">{c.estado}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h4 className="collections-hist-sub">Pagos registrados</h4>
        <div className="collections-hist-wrap">
          <table className="collections-hist-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Importe</th>
                <th>Moneda</th>
                <th>Cotiz. dólar</th>
                <th>Medios de pago</th>
                <th>Observaciones</th>
              </tr>
            </thead>
            <tbody>
              {(!pagos || pagos.length === 0) && (
                <tr>
                  <td colSpan={6}>Todavía no hay pagos registrados.</td>
                </tr>
              )}
              {(pagos || []).map((p) => {
                const mediosPago = p.mediosPago || p.medios || [];
                return (
                  <tr key={p.id}>
                    <td data-label="Fecha">{fechaCorta(p.fechaPago)}</td>
                    <td data-label="Importe">{money(p.importeTotal)}</td>
                    <td data-label="Moneda">{p.moneda}</td>
                    <td data-label="Cotiz. dólar">
                      {p.cotizacionDolar != null ? money(p.cotizacionDolar) : "-"}
                    </td>
                    <td data-label="Medios de pago">
                      {mediosPago.length
                        ? mediosPago
                            .map(
                              (m) =>
                                `${m.medioPago?.nombre ?? "Medio"} (${money(m.importe)})`,
                            )
                            .join(", ")
                        : "-"}
                    </td>
                    <td data-label="Observaciones">{p.observaciones || "-"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default Collections;
