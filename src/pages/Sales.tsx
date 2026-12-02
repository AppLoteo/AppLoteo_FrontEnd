// @ts-nocheck

import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useSearchParams } from "react-router-dom";
import { CircleDollarSign, ShieldCheck } from "lucide-react";
import Button from "../components/Button.tsx";
import Field from "../components/Field.tsx";
import SelectField from "../components/SelectField.tsx";
import PageHeading from "../components/PageHeading.tsx";
import * as api from "../lib/api.ts";
import {
  buscarClientePorDni,
  datosClienteParaFormulario,
  normalizarDni,
} from "../lib/clientes.ts";
import { moneyPrecise, truncarDecimales } from "../lib/reservas.ts";
import "./Sales.css";

// =====================================================
// CONSTANTES
// =====================================================

const BONIFICACIONES = ["Sin bonificación", "McCain"];

const PLANES = [
  "Todo en cuotas",
  "Entrega 20% + cuotas",
  "Cuotas + cancelacion",
];

// =====================================================
// HELPERS
// =====================================================

const normalize = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase();

const getBlockName = (name) =>
  String(name ?? "")
    .trim()
    .replace(/^manzana\s+/i, "")
    .trim();

const belongsToLoteo = (manzana, loteo) =>
  normalize(manzana?.loteo) === normalize(loteo);

const belongsToBlock = (lot, loteo, block) =>
  normalize(lot?.loteo) === normalize(loteo) &&
  normalize(getBlockName(lot?.block)) === normalize(getBlockName(block));

// Convierte un texto de moneda/numero a numero puro
const toNumber = (value) => {
  const digits = String(value ?? "").replace(/[^0-9.]/g, "");
  const n = Number(digits);
  return Number.isFinite(n) ? n : 0;
};

// Formatea un numero como moneda USD (dólares)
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

// =====================================================
// VALORES INICIALES
// =====================================================

const DEFAULT_VALUES = {
  // TITULAR 1
  nombre: "",
  apellido: "",
  dni: "",
  telefono: "",
  mail: "",

  // LOTE
  loteo: "",
  bonificacion: "Sin bonificación",
  block: "",
  lotId: "",

  // PLAN
  plan: "",
  formatoPago: "",

  // CONDICIONES ECONOMICAS
  bonificacionPorcentaje: "",
  bonificacionImporte: "",
  anticipo: "",
  cantidadCuotas: "",
  valorCuota: "",
  interes: "",

  // VENDEDOR
  vendedor: "",

  // FECHA
  fechaBoleto: "",

  // GARANTE 1
  garante1Nombre: "",
  garante1Apellido: "",
  garante1Dni: "",
  garante1Telefono: "",

  // GARANTE 2
  garante2Nombre: "",
  garante2Apellido: "",
  garante2Dni: "",
  garante2Telefono: "",

  // GARANTE 3
  garante3Nombre: "",
  garante3Apellido: "",
  garante3Dni: "",
  garante3Telefono: "",
};

// =====================================================
// SALES
// =====================================================

// Clave para guardar el borrador de la venta en el navegador. Asi, si el
// vendedor sale de la pantalla y vuelve, no pierde lo que venia cargando.
const DRAFT_KEY = "loteo_venta_draft";

const clearDraft = () => {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* no pasa nada si no se puede limpiar */
  }
};

function Sales({
  loteos = [],
  manzanas = [],
  lots = [],
  setLots,
  onSuccess,
  onCancel,
  onReloadLots,
}) {
  const [done, setDone] = useState(false);
  const [submitError, setSubmitError] = useState("");

  // Secciones plegables (desplegables)
  const [showGarantes, setShowGarantes] = useState(false);

  // Clientes y rol Cliente (para resolver / crear el comprador en la BD)
  const [clientes, setClientes] = useState([]);
  const [clienteRoleId, setClienteRoleId] = useState(null);
  // Reservas activas: para detectar la seña del cliente sobre un lote.
  const [reservas, setReservas] = useState([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [usuarios, roles, reservasBack] = await Promise.all([
          api.getUsuarios(),
          api.getRoles(),
          api.getReservas(),
        ]);
        if (cancelled) return;
        const rolCliente = roles.find((r) => api.esRolCliente(r.nombre));
        setClienteRoleId(rolCliente?.id ?? null);
        setClientes(
          usuarios.map(api.mapUsuario).filter((u) => api.esRolCliente(u.role)),
        );
        setReservas((reservasBack || []).map(api.mapReserva));
      } catch {
        /* si falla, se intentará crear el comprador al guardar */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    setError,
    clearErrors,
    formState: { errors, isSubmitting, isValid },
  } = useForm({
    defaultValues: DEFAULT_VALUES,
    mode: "onChange",
  });

  // Reiniciar todos los campos cada vez que se monta la sección
  useEffect(() => {
    reset(DEFAULT_VALUES);
    clearDraft();
    setShowGarantes(false);
    setSubmitError("");
  }, []);

  const [searchParams] = useSearchParams();
  const prefillClienteId = searchParams.get("clienteId");
  const prefillLoteId = searchParams.get("loteId");
  const hidratadoReserva = useRef(false);

  useEffect(() => {
    if (hidratadoReserva.current || !prefillClienteId || !prefillLoteId) return;
    if (clientes.length === 0 || lots.length === 0) return;

    const cliente = clientes.find(
      (c) => String(c.id) === String(prefillClienteId),
    );
    const lote = lots.find((l) => String(l._id) === String(prefillLoteId));
    if (!cliente || !lote) return;

    hidratadoReserva.current = true;
    reset({
      ...DEFAULT_VALUES,
      dni: cliente.dni ?? "",
      loteo: lote.loteo ?? "",
      block: lote.block ?? "",
      lotId: lote.id ?? "",
    });
  }, [prefillClienteId, prefillLoteId, clientes, lots, reset]);

  // ===================================================
  // WATCH
  // ===================================================

  const loteoSeleccionado = watch("loteo");
  const blockSeleccionado = watch("block");
  const lotSeleccionado = watch("lotId");
  const bonificacionSeleccionada = watch("bonificacion");
  const planSeleccionado = watch("plan");

  // ===================================================
  // MANZANAS DEL LOTEO
  // ===================================================

  const manzanasDelLoteo = useMemo(() => {
    if (!loteoSeleccionado) {
      return [];
    }

    return manzanas.filter((manzana) =>
      belongsToLoteo(manzana, loteoSeleccionado),
    );
  }, [manzanas, loteoSeleccionado]);

  // ===================================================
  // OPCIONES DE MANZANAS
  // ===================================================

  const opcionesManzanas = useMemo(() => {
    const resultado = [];

    manzanasDelLoteo.forEach((manzana) => {
      const block = getBlockName(manzana?.name);

      if (!block) {
        return;
      }

      const existe = resultado.some(
        (item) => normalize(item) === normalize(block),
      );

      if (!existe) {
        resultado.push(block);
      }
    });

    return resultado;
  }, [manzanasDelLoteo]);

  // ===================================================
  // LOTES PARA SELECCIÓN
  // ===================================================
  //
  // Mostramos:
  // - Libre
  // - Reservado
  //
  // NO mostramos:
  // - Vendido
  //
  // Los reservados aparecen visibles pero deshabilitados.
  // ===================================================

  const lotesParaSeleccion = useMemo(() => {
    if (!loteoSeleccionado || !blockSeleccionado) {
      return [];
    }

    // Mostramos todos los lotes de la manzana. Los libres se pueden
    // elegir; los reservados y los vendidos aparecen deshabilitados
    // (en gris) para que se vea el estado del mapa.
    return lots.filter((lot) =>
      belongsToBlock(lot, loteoSeleccionado, blockSeleccionado),
    );
  }, [lots, loteoSeleccionado, blockSeleccionado]);

  // ===================================================
  // LOTE SELECCIONADO
  // ===================================================

  const loteSeleccionado = useMemo(() => {
    if (!lotSeleccionado) {
      return null;
    }

    return (
      lots.find(
        (lot) =>
          normalize(lot.id) === normalize(lotSeleccionado) &&
          belongsToBlock(lot, loteoSeleccionado, blockSeleccionado),
      ) || null
    );
  }, [lots, lotSeleccionado, loteoSeleccionado, blockSeleccionado]);

  // ===================================================
  // RESERVA DEL CLIENTE (seña ya abonada)
  // ===================================================
  //
  // Si el titular ingresado por DNI tiene una reserva ACTIVA sobre un
  // lote, ese lote reservado se puede elegir igual (es su propia
  // reserva) y la seña se descuenta como entrega ya abonada.
  // ===================================================
  const dniTitular = watch("dni");

  const clienteTitular = useMemo(
    () => buscarClientePorDni(clientes, dniTitular),
    [clientes, dniTitular],
  );

  useEffect(() => {
    if (!clienteTitular) return;
    const datos = datosClienteParaFormulario(clienteTitular);
    setValue("nombre", datos.nombre, { shouldValidate: true });
    setValue("apellido", datos.apellido, { shouldValidate: true });
    setValue("telefono", datos.telefono, { shouldValidate: true });
    setValue("mail", datos.mail, { shouldValidate: true });
  }, [clienteTitular, setValue]);

  const reservaActivaDe = (loteBackId) => {
    const dni = String(dniTitular || "").trim();
    if (!dni || loteBackId == null) return null;
    return (
      reservas.find(
        (r) =>
          String(r.estado || "").toUpperCase() === "ACTIVA" &&
          String(r.loteId) === String(loteBackId) &&
          normalize(r.clienteDni) === normalize(dni),
      ) || null
    );
  };

  const reservaDelLote = useMemo(
    () => (loteSeleccionado ? reservaActivaDe(loteSeleccionado._id) : null),
    [reservas, loteSeleccionado, dniTitular],
  );

  const senaReserva = reservaDelLote
    ? toNumber(reservaDelLote.monto || loteSeleccionado?.montoReserva)
    : 0;

  // ===================================================
  // CUANDO CAMBIA EL LOTEO
  // ===================================================

  useEffect(() => {
    if (!loteoSeleccionado) {
      setValue("block", "");
      setValue("lotId", "");

      return;
    }

    const blockValido = opcionesManzanas.some(
      (block) => normalize(block) === normalize(blockSeleccionado),
    );

    if (!blockValido) {
      const primeraManzana = opcionesManzanas[0] || "";

      setValue("block", primeraManzana, {
        shouldDirty: true,
        shouldValidate: false,
      });

      setValue("lotId", "", {
        shouldDirty: true,
        shouldValidate: false,
      });

      clearErrors(["loteo", "block", "lotId"]);
    }
  }, [
    loteoSeleccionado,
    opcionesManzanas,
    blockSeleccionado,
    setValue,
    clearErrors,
  ]);

  // ===================================================
  // CUANDO CAMBIA LA MANZANA
  // ===================================================

  useEffect(() => {
    if (!blockSeleccionado) {
      setValue("lotId", "");

      return;
    }

    const loteExiste = lotesParaSeleccion.some(
      (lot) => normalize(lot.id) === normalize(lotSeleccionado),
    );

    if (!loteExiste) {
      setValue("lotId", "", {
        shouldDirty: true,
        shouldValidate: false,
      });

      clearErrors("lotId");
    }
  }, [
    blockSeleccionado,
    lotesParaSeleccion,
    lotSeleccionado,
    setValue,
    clearErrors,
  ]);

  // ===================================================
  // CAMBIO DE LOTEO
  // ===================================================

  const handleLoteoChange = (event) => {
    const nuevoLoteo = String(event?.target?.value ?? "").trim();

    setValue("loteo", nuevoLoteo, {
      shouldDirty: true,
      shouldValidate: true,
    });

    setValue("block", "");
    setValue("lotId", "");

    clearErrors(["loteo", "block", "lotId"]);
  };

  // ===================================================
  // CAMBIO DE MANZANA
  // ===================================================

  const handleBlockChange = (event) => {
    const nuevoBlock = getBlockName(event?.target?.value ?? "");

    setValue("block", nuevoBlock, {
      shouldDirty: true,
      shouldValidate: true,
    });

    setValue("lotId", "");

    clearErrors(["block", "lotId"]);
  };

  // ===================================================
  // CAMBIO DE LOTE
  // ===================================================

  const handleLotChange = (event) => {
    const nuevoLot = String(event?.target?.value ?? "").trim();

    // -------------------------------------------------
    // El SelectField solamente debería permitir elegir
    // opciones libres porque las reservadas están
    // disabled.
    // -------------------------------------------------

    const lote = lotesParaSeleccion.find(
      (lot) => normalize(lot.id) === normalize(nuevoLot),
    );

    if (!lote) {
      return;
    }

    const estado = normalize(lote.status);

    // Seguridad adicional:
    // los vendidos nunca se pueden elegir. Los reservados solo se
    // permiten si la reserva activa es de ESTE mismo cliente (por DNI).
    if (estado === "vendido") {
      return;
    }
    if (estado === "reservado" && !reservaActivaDe(lote._id)) {
      return;
    }

    setValue("lotId", nuevoLot, {
      shouldDirty: true,
      shouldValidate: true,
    });

    clearErrors("lotId");
  };

  // ===================================================
  // PLACEHOLDER FORMATO DE PAGO
  // ===================================================

  const formatoPagoPlaceholder = useMemo(() => {
    switch (planSeleccionado) {
      case "Todo en cuotas":
        return "Ej. 24 cuotas de $250.000";

      case "Entrega 20% + cuotas":
        return "Ej. 20% de entrega + 24 cuotas de $200.000";

      case "Cuotas + cancelacion":
        return "Ej. 24 cuotas de $250.000 + cancelación final";

      default:
        return "Seleccioná un tipo de plan para ver un ejemplo";
    }
  }, [planSeleccionado]);

  // ===================================================
  // CÁLCULO AUTOMÁTICO DE LA VENTA (precio, bonif, cuota)
  // ===================================================

  const anticipoWatch = watch("anticipo");
  const cantidadCuotasWatch = watch("cantidadCuotas");
  const bonPctWatch = watch("bonificacionPorcentaje");
  const bonImpWatch = watch("bonificacionImporte");
  const interesWatch = watch("interes");

  const calculoVenta = useMemo(() => {
    const precioLista = toNumber(
      loteSeleccionado?.precioListaNumber ??
        loteSeleccionado?.precioNumber ??
        loteSeleccionado?.price,
    );
    const tieneImporte = String(bonImpWatch || "").trim().length > 0;
    const bonImp = tieneImporte
      ? toNumber(bonImpWatch)
      : (precioLista * toNumber(bonPctWatch)) / 100;
    const precioFinal = Math.max(0, precioLista - bonImp);
    const anticipoIngresado = toNumber(anticipoWatch);
    // La seña de la reserva del cliente cuenta como entrega ya abonada.
    const anticipo = anticipoIngresado + senaReserva;
    const importeFinanciado = Math.max(0, precioFinal - anticipo);
    const cantidad = Math.max(0, Math.trunc(toNumber(cantidadCuotasWatch)));
    const interes = Math.max(0, toNumber(interesWatch));
    const totalConInteres = importeFinanciado * (1 + interes / 100);
    const valorCuota =
      cantidad > 0 ? truncarDecimales(totalConInteres / cantidad) : 0;
    return {
      precioLista,
      bonImp,
      precioFinal,
      anticipoIngresado,
      senaReserva,
      anticipo,
      importeFinanciado,
      cantidad,
      interes,
      valorCuota,
    };
  }, [
    loteSeleccionado,
    bonImpWatch,
    bonPctWatch,
    anticipoWatch,
    cantidadCuotasWatch,
    interesWatch,
    senaReserva,
  ]);

  const fmtMoneda = (valor) =>
    "US$ " + Math.round(toNumber(valor)).toLocaleString("es-AR");

  // ===================================================
  // SUBMIT
  // ===================================================

  const onSubmit = async (data) => {
    const loteo = String(data.loteo || "").trim();

    const block = getBlockName(data.block || "");

    const lotId = String(data.lotId || "").trim();

    const bonificacion = String(data.bonificacion || "").trim();

    const plan = String(data.plan || "").trim();

    const formatoPago = String(data.formatoPago || "").trim();

    const vendedor = String(data.vendedor || "").trim();

    const fechaBoleto = String(data.fechaBoleto || "").trim();

    // -----------------------------------------------
    // LOTEO
    // -----------------------------------------------

    if (!loteo) {
      setError("loteo", {
        type: "manual",
        message: "Seleccioná un loteo.",
      });

      return;
    }

    const loteoExiste = loteos.some(
      (item) => normalize(item) === normalize(loteo),
    );

    if (!loteoExiste) {
      setError("loteo", {
        type: "manual",
        message: "El loteo seleccionado no existe.",
      });

      return;
    }

    // -----------------------------------------------
    // MANZANA
    // -----------------------------------------------

    if (!block) {
      setError("block", {
        type: "manual",
        message: "Seleccioná una manzana.",
      });

      return;
    }

    const manzanaExiste = manzanas.some(
      (manzana) =>
        belongsToLoteo(manzana, loteo) &&
        normalize(getBlockName(manzana.name)) === normalize(block),
    );

    if (!manzanaExiste) {
      setError("block", {
        type: "manual",
        message: "La manzana seleccionada no pertenece al loteo.",
      });

      return;
    }

    // -----------------------------------------------
    // LOTE
    // -----------------------------------------------

    if (!lotId) {
      setError("lotId", {
        type: "manual",
        message: "Seleccioná un lote.",
      });

      return;
    }

    const lote = lots.find(
      (lot) =>
        normalize(lot.id) === normalize(lotId) &&
        belongsToBlock(lot, loteo, block),
    );

    if (!lote) {
      setError("lotId", {
        type: "manual",
        message: "El lote seleccionado no existe en esa manzana.",
      });

      return;
    }

    // -----------------------------------------------
    // ESTADO DEL LOTE
    // -----------------------------------------------

    const estadoActual = normalize(lote.status);

    // Reserva activa de ESTE cliente (por DNI) sobre el lote: permite
    // vender un lote reservado si la reserva es del propio comprador.
    const dniTit = String(data.dni || "").trim();
    const reservaDeLoteSubmit = reservas.find(
      (r) =>
        String(r.estado || "").toUpperCase() === "ACTIVA" &&
        String(r.loteId) === String(lote._id ?? lote.id) &&
        normalize(r.clienteDni) === normalize(dniTit),
    );

    if (
      estadoActual &&
      estadoActual !== "libre" &&
      !(estadoActual === "reservado" && reservaDeLoteSubmit)
    ) {
      setError("lotId", {
        type: "manual",
        message:
          estadoActual === "reservado"
            ? "Ese lote está reservado por otro cliente."
            : "Ese lote ya no está disponible.",
      });

      return;
    }

    // -----------------------------------------------
    // BONIFICACIÓN
    // -----------------------------------------------

    if (!bonificacion) {
      setError("bonificacion", {
        type: "manual",
        message: "Seleccioná una bonificación.",
      });

      return;
    }

    // -----------------------------------------------
    // TIPO DE PLAN
    // -----------------------------------------------

    if (!plan) {
      setError("plan", {
        type: "manual",
        message: "Seleccioná un tipo de plan.",
      });

      return;
    }

    // -----------------------------------------------
    // FORMATO DE PAGO
    // -----------------------------------------------

    if (!formatoPago) {
      setError("formatoPago", {
        type: "manual",
        message: "Ingresá el formato de pago.",
      });

      return;
    }

    // -----------------------------------------------
    // VENDEDOR
    // -----------------------------------------------

    if (!vendedor) {
      setError("vendedor", {
        type: "manual",
        message: "Ingresá el vendedor o referente de la venta.",
      });

      return;
    }

    // -----------------------------------------------
    // FECHA DEL BOLETO
    // -----------------------------------------------

    if (!fechaBoleto) {
      setError("fechaBoleto", {
        type: "manual",
        message: "Seleccioná la fecha de celebración del boleto.",
      });

      return;
    }

    // -----------------------------------------------
    // GUARDAR LA VENTA EN EL BACKEND
    // -----------------------------------------------

    setSubmitError("");

    // Datos del titular 1 (será el comprador de la venta)
    const nombre = String(data.nombre || "").trim();
    const apellido = String(data.apellido || "").trim();
    const dni = String(data.dni || "").trim();
    const telefono = String(data.telefono || "").trim();
    const mail = String(data.mail || "").trim();

    try {
      // 1) Resolver el comprador.
      //    Si ya existe un cliente con ese DNI, lo usamos.
      //    Si no existe, lo creamos como usuario con rol Cliente.
      let comprador = clienteTitular;
      if (!comprador) {
        comprador = clientes.find(
          (c) => normalizarDni(c.dni) === normalizarDni(dni),
        );
      }

      if (!comprador) {
        if (!dni) {
          setError("dni", {
            type: "manual",
            message:
              "Ingresá el DNI del titular para poder registrar la venta.",
          });
          return;
        }

        if (!clienteRoleId) {
          setSubmitError(
            "No se encontró el rol Cliente en el sistema. Revisá que la base " +
              "de datos del backend tenga los roles cargados.",
          );
          return;
        }

        const creado = await api.createUsuario({
          roleId: clienteRoleId,
          nombre: nombre || "Cliente",
          apellido: apellido || dni,
          dni,
          email: mail || `${dni}@sincorreo.com`,
          telefono: telefono || "0000000000",
          password: "Cliente123!",
        });

        comprador = api.mapUsuario(creado);
        setClientes((prev) => [...prev, comprador]);
      }

      // 2) Lote real: usamos el id numérico del backend (_id).
      const loteIdBack = lote._id ?? lote.id;

      // 3) Montos.
      const precioLista = toNumber(
        lote.precioListaNumber ?? lote.precioNumber ?? lote.price,
      );
      const tieneImporteBon =
        String(data.bonificacionImporte || "").trim().length > 0;
      const bonPct = tieneImporteBon
        ? 0
        : toNumber(data.bonificacionPorcentaje);
      const bonImp = tieneImporteBon
        ? toNumber(data.bonificacionImporte)
        : (precioLista * bonPct) / 100;
      const precioFinal = Math.max(0, precioLista - bonImp);
      // Seña de la reserva del cliente: cuenta como entrega ya abonada.
      const sena = reservaDeLoteSubmit
        ? toNumber(reservaDeLoteSubmit.monto || lote.montoReserva)
        : 0;
      const anticipoIngresado = toNumber(data.anticipo);
      const anticipo = anticipoIngresado + sena;
      const cantidadCuotas = Math.max(
        0,
        Math.trunc(toNumber(data.cantidadCuotas)),
      );
      const interes = Math.max(0, toNumber(data.interes));
      const importeFinanciado = Math.max(0, precioFinal - anticipo);

      // Un garante se envía solo si tiene al menos un dato cargado.
      const limpiarGarante = (g) => {
        const obj = {
          nombre: String(g.nombre || "").trim(),
          apellido: String(g.apellido || "").trim(),
          dni: String(g.dni || "").trim(),
          telefono: String(g.telefono || "").trim(),
        };
        const tieneAlgo = obj.nombre || obj.apellido || obj.dni || obj.telefono;
        return tieneAlgo ? obj : null;
      };

      const payload = {
        compradorId: comprador.id,
        loteId: loteIdBack,
        fechaVenta: fechaBoleto,
        fechaBoleto,
        precioLista,
        bonificacionPorcentaje: bonPct,
        bonificacionImporte: bonImp,
        precioFinal,
        anticipo,
        importeFinanciado,
        cantidadCuotas,
        interes,
        formatoPago,
        garante1: limpiarGarante({
          nombre: data.garante1Nombre,
          apellido: data.garante1Apellido,
          dni: data.garante1Dni,
          telefono: data.garante1Telefono,
        }),
        garante2: limpiarGarante({
          nombre: data.garante2Nombre,
          apellido: data.garante2Apellido,
          dni: data.garante2Dni,
          telefono: data.garante2Telefono,
        }),
        garante3: limpiarGarante({
          nombre: data.garante3Nombre,
          apellido: data.garante3Apellido,
          dni: data.garante3Dni,
          telefono: data.garante3Telefono,
        }),
      };

      await api.createVenta(payload);

      // 4) El backend ya dejó el lote como VENDIDO y generó las cuotas.
      //    Refrescamos los lotes para que el mapa lo muestre al instante.
      if (typeof onReloadLots === "function") {
        await onReloadLots();
      } else if (typeof setLots === "function") {
        setLots((items) =>
          items.map((item) => {
            const mismoLote =
              normalize(item.id) === normalize(lotId) &&
              normalize(item.loteo) === normalize(loteo) &&
              normalize(getBlockName(item.block)) === normalize(block);

            return mismoLote ? { ...item, status: "Vendido" } : item;
          }),
        );
      }

      clearDraft();
      setDone(true);
    } catch (err) {
      setSubmitError(
        err?.message ||
          "No se pudo registrar la venta. Verificá que el backend esté encendido e intentá nuevamente.",
      );
    }
  };

  // ===================================================
  // PANTALLA DE ÉXITO
  // ===================================================

  if (done) {
    return (
      <div className="sales-container">
        <div className="sales-element-1">
          <span className="sales-element-2">
            <ShieldCheck className="sales-element-3" />
          </span>

          <h2 className="sales-element-4">Venta generada correctamente</h2>

          <p className="sales-element-5">
            El cliente fue registrado y el lote quedó vendido en el sistema.
          </p>

          <Button
            onClick={() => {
              setDone(false);

              clearDraft();
              reset(DEFAULT_VALUES);

              onSuccess();
            }}
            className="sales-element-6"
          >
            Volver a ventas
          </Button>
        </div>
      </div>
    );
  }

  // ===================================================
  // RENDER
  // ===================================================

  return (
    <div className="sales-element-7">
      {/* ******************************
      **********************************
      PARA CUANDO SE VAYA A SUBIR EN UN HOSTING
      BORRAR LOS COMENTARIOS ACÁ Y EN EL IMPORT PARA QUE SE MUESTRE EL MODAL EN CONSTRUCCION
      Y COMENTAR TODO EL RESTO DEL CODIGO
      
       import SectionInConstruction from "../components/SectionInConstruction.js";

      <SectionInConstruction />
      
      */}

      <PageHeading
        title="Nueva venta"
        eyebrow="Comercial"
        description="Registrá una nueva adjudicación y plan de pagos."
      />

      <form
        className="sales-element-8"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
      >
        {/* =================================================
            SECCIÓN 1 - TITULAR 1
        ================================================= */}

        <section className="sales-section">
          <div className="sales-section-header">
            <h3 className="sales-section-title">Titular 1</h3>

            <p className="sales-section-description">
              Datos del titular principal de la venta.
            </p>
          </div>

          <div className="sales-section-grid">
            <Field
              label="Nombre *"
              placeholder="Nombre del titular"
              error={errors.nombre?.message}
              readOnly={!!clienteTitular}
              {...register("nombre", {
                required: "Ingresá el nombre del titular",

                validate: (value) =>
                  String(value || "").trim().length >= 2 ||
                  "Ingresá un nombre válido",
              })}
            />

            <Field
              label="Apellido *"
              placeholder="Apellido del titular"
              error={errors.apellido?.message}
              readOnly={!!clienteTitular}
              {...register("apellido", {
                required: "Ingresá el apellido del titular",

                validate: (value) =>
                  String(value || "").trim().length >= 2 ||
                  "Ingresá un apellido válido",
              })}
            />

            <Field
              label="DNI *"
              placeholder="Número de documento sin puntos"
              error={errors.dni?.message}
              inputMode="numeric"
              maxLength={8}
              {...register("dni", {
                required: "Ingresá el DNI",

                validate: (value) => {
                  const dni = String(value || "");

                  if (!/^\d+$/.test(dni)) {
                    return "El DNI debe contener solamente números";
                  }

                  if (dni.length > 8) {
                    return "El DNI no puede superar los 8 números";
                  }

                  return true;
                },

                onChange: (event) => {
                  const value = String(event.target.value || "");

                  event.target.value = value.replace(/\D/g, "").slice(0, 8);
                },
              })}
            />

            <Field
              label="Número de teléfono *"
              placeholder="Ej. 2266 123456"
              error={errors.telefono?.message}
              readOnly={!!clienteTitular}
              {...register("telefono", {
                required: "Ingresá el número de teléfono",

                validate: (value) =>
                  String(value || "").trim().length >= 6 ||
                  "Ingresá un teléfono válido",
              })}
            />

            <Field
              label="Mail *"
              placeholder="correo@ejemplo.com"
              type="email"
              error={errors.mail?.message}
              readOnly={!!clienteTitular}
              {...register("mail", {
                required: "Ingresá el mail",

                validate: (value) =>
                  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
                    String(value || "").trim(),
                  ) || "Ingresá un mail válido",
              })}
            />
          </div>
        </section>

        {/* =================================================
            SECCIÓN 3 - LOTE
        ================================================= */}

        <section className="sales-section">
          <div className="sales-section-header">
            <h3 className="sales-section-title">Lote</h3>

            <p className="sales-section-description">
              Seleccioná el lote que se va a adjudicar. Todos los campos son
              obligatorios.
            </p>
          </div>

          <div className="sales-section-grid">
            <SelectField
              label="Seleccionar Loteo *"
              options={loteos}
              value={loteoSeleccionado || ""}
              placeholder={
                loteos.length > 0
                  ? "Seleccioná un loteo"
                  : "No hay loteos creados"
              }
              error={errors.loteo?.message}
              disabled={loteos.length === 0}
              onChange={handleLoteoChange}
            />

            <SelectField
              label="Seleccionar manzana *"
              options={opcionesManzanas}
              value={blockSeleccionado || ""}
              placeholder={
                !loteoSeleccionado
                  ? "Primero seleccioná un loteo"
                  : opcionesManzanas.length > 0
                    ? "Seleccioná una manzana"
                    : "Este loteo no tiene manzanas"
              }
              error={errors.block?.message}
              disabled={!loteoSeleccionado || opcionesManzanas.length === 0}
              onChange={handleBlockChange}
            />

            <SelectField
              label="Lote adjudicado *"
              options={lotesParaSeleccion.map((lot) => {
                const status = normalize(lot.status);

                const esReservado = status === "reservado";
                const esVendido = status === "vendido";

                // Si el lote está reservado por el cliente que estamos
                // cargando (mismo DNI), se habilita para venderlo.
                const reservaCliente = esReservado
                  ? reservaActivaDe(lot._id)
                  : null;

                const estado = esVendido
                  ? "Vendido"
                  : esReservado
                    ? reservaCliente
                      ? "Reservado por este cliente"
                      : "Reservado"
                    : "Libre";

                return {
                  value: String(lot.id),
                  label: `${String(lot.id)} (${estado})`,
                  disabled: esVendido || (esReservado && !reservaCliente),
                };
              })}
              value={lotSeleccionado || ""}
              placeholder={
                !loteoSeleccionado
                  ? "Primero seleccioná un loteo"
                  : !blockSeleccionado
                    ? "Primero seleccioná una manzana"
                    : lotesParaSeleccion.length > 0
                      ? "Seleccioná un lote"
                      : "No hay lotes disponibles en esta manzana"
              }
              error={errors.lotId?.message}
              disabled={
                !loteoSeleccionado ||
                !blockSeleccionado ||
                lotesParaSeleccion.length === 0
              }
              onChange={handleLotChange}
            />

            <SelectField
              label="Bonificaciones *"
              options={BONIFICACIONES}
              value={bonificacionSeleccionada || "Sin bonificación"}
              error={errors.bonificacion?.message}
              onChange={(event) => {
                setValue("bonificacion", event.target.value, {
                  shouldDirty: true,
                  shouldValidate: true,
                });

                clearErrors("bonificacion");
              }}
            />
          </div>
        </section>

        {/* =================================================
            SECCIÓN 4 - PLAN Y PAGO
        ================================================= */}

        <section className="sales-section">
          <div className="sales-section-header">
            <h3 className="sales-section-title">Plan y forma de pago</h3>

            <p className="sales-section-description">
              Definí las condiciones comerciales de la venta. Todos los campos
              son obligatorios.
            </p>
          </div>

          <div className="sales-section-grid">
            <SelectField
              label="Tipo de plan *"
              options={PLANES}
              value={planSeleccionado || ""}
              placeholder="Seleccioná un plan"
              error={errors.plan?.message}
              onChange={(event) => {
                setValue("plan", event.target.value, {
                  shouldDirty: true,
                  shouldValidate: true,
                });

                clearErrors("plan");
              }}
            />

            <Field
              label="Formato de pago *"
              placeholder={formatoPagoPlaceholder}
              error={errors.formatoPago?.message}
              {...register("formatoPago", {
                required: "Ingresá el formato de pago",

                validate: (value) =>
                  String(value || "").trim().length > 0 ||
                  "Ingresá el formato de pago",
              })}
            />

            <Field
              label="Vendedor / Referente de la venta *"
              placeholder="Ej. Félix"
              error={errors.vendedor?.message}
              {...register("vendedor", {
                required: "Ingresá el vendedor o referente de la venta",

                validate: (value) =>
                  String(value || "").trim().length > 0 ||
                  "Ingresá el vendedor o referente de la venta",
              })}
            />

            <Field
              label="Fecha de celebración del boleto *"
              type="date"
              error={errors.fechaBoleto?.message}
              {...register("fechaBoleto", {
                required: "Seleccioná la fecha de celebración del boleto",
              })}
            />

            <Field
              label="Anticipo / Entrega ($)"
              placeholder="Ej. 3600000"
              inputMode="numeric"
              {...register("anticipo")}
            />

            <Field
              label="Cantidad de cuotas"
              placeholder="Ej. 36"
              inputMode="numeric"
              {...register("cantidadCuotas")}
            />

            <Field
              label="Interés (%)"
              placeholder="Ej. 0"
              inputMode="numeric"
              {...register("interes")}
            />

            <Field
              label="Bonificación (%)"
              placeholder="Ej. 10"
              inputMode="numeric"
              disabled={String(bonImpWatch || "").trim().length > 0}
              {...register("bonificacionPorcentaje")}
            />

            <Field
              label="Bonificación (importe en $)"
              placeholder="Dejá vacío para usar el %"
              inputMode="numeric"
              disabled={String(bonPctWatch || "").trim().length > 0}
              {...register("bonificacionImporte")}
            />
          </div>

          {/* Aviso de reserva: el cliente ya dejó una seña por este lote */}
          {reservaDelLote && senaReserva > 0 && (
            <div
              style={{
                marginTop: "12px",
                padding: "12px 16px",
                borderRadius: "10px",
                background: "#ecfdf5",
                border: "1px solid #a7f3d0",
                color: "#065f46",
                fontSize: "14px",
                lineHeight: 1.5,
              }}
            >
              <strong>Este cliente tiene una reserva sobre este lote.</strong>{" "}
              Ya abonó una seña de {fmtMoneda(senaReserva)}, que se descuenta
              como entrega del total a financiar. Al registrar la venta, la
              reserva queda convertida automáticamente.
            </div>
          )}

          {/* Resumen calculado automáticamente (no editable) */}
          <div className="sales-resumen">
            <div className="sales-resumen-item">
              <span className="sales-resumen-label">
                Precio de lista del lote
              </span>
              <span className="sales-resumen-value">
                {fmtMoneda(calculoVenta.precioLista)}
              </span>
            </div>
            <div className="sales-resumen-item">
              <span className="sales-resumen-label">Bonificación aplicada</span>
              <span className="sales-resumen-value">
                {fmtMoneda(calculoVenta.bonImp)}
              </span>
            </div>
            <div className="sales-resumen-item">
              <span className="sales-resumen-label">Precio final</span>
              <span className="sales-resumen-value">
                {fmtMoneda(calculoVenta.precioFinal)}
              </span>
            </div>
            {calculoVenta.senaReserva > 0 && (
              <div className="sales-resumen-item">
                <span className="sales-resumen-label">
                  Seña de reserva (ya abonada)
                </span>
                <span className="sales-resumen-value">
                  − {fmtMoneda(calculoVenta.senaReserva)}
                </span>
              </div>
            )}
            <div className="sales-resumen-item">
              <span className="sales-resumen-label">Importe financiado</span>
              <span className="sales-resumen-value">
                {fmtMoneda(calculoVenta.importeFinanciado)}
              </span>
            </div>
            <div className="sales-resumen-item sales-resumen-destacado">
              <span className="sales-resumen-label">Valor de cada cuota</span>
              <span className="sales-resumen-value">
                {calculoVenta.cantidad > 0
                  ? `${moneyPrecise(calculoVenta.valorCuota)} × ${calculoVenta.cantidad} cuotas`
                  : "Ingresá la cantidad de cuotas"}
              </span>
            </div>
          </div>
        </section>

        {/* =================================================
            SECCIÓN 5 - GARANTES
        ================================================= */}

        <section className="sales-section">
          <div className="sales-section-header">
            <h3 className="sales-section-title">
              Garantes
              <span className="sales-section-optional">Opcional</span>
            </h3>

            <p className="sales-section-description">
              Podés cargar hasta 3 garantes. Todos los campos son opcionales.
            </p>

            <button
              type="button"
              className="sales-toggle-button"
              onClick={() => setShowGarantes((v) => !v)}
            >
              {showGarantes ? "− Ocultar garantes" : "+ Agregar garantes"}
            </button>
          </div>

          {showGarantes && (
            <>
              {/* GARANTE 1 */}

              <div className="guarantor-block">
                <div className="guarantor-title">Garante 1</div>

                <div className="sales-section-grid">
                  <Field
                    label="Nombre"
                    placeholder="Nombre del garante"
                    {...register("garante1Nombre")}
                  />

                  <Field
                    label="Apellido"
                    placeholder="Apellido del garante"
                    {...register("garante1Apellido")}
                  />

                  <Field
                    label="DNI"
                    placeholder="Número de documento sin puntos"
                    inputMode="numeric"
                    maxLength={8}
                    {...register("garante1Dni", {
                      validate: (value) => {
                        const dni = String(value || "");

                        if (!dni) {
                          return true;
                        }

                        if (!/^\d+$/.test(dni)) {
                          return "El DNI debe contener solamente números";
                        }

                        if (dni.length > 8) {
                          return "El DNI no puede superar los 8 números";
                        }

                        return true;
                      },

                      onChange: (event) => {
                        const value = String(event.target.value || "");

                        event.target.value = value
                          .replace(/\D/g, "")
                          .slice(0, 8);
                      },
                    })}
                  />

                  <Field
                    label="Número de teléfono"
                    placeholder="Ej. 2266 123456"
                    {...register("garante1Telefono")}
                  />
                </div>
              </div>

              {/* GARANTE 2 */}

              <div className="guarantor-block">
                <div className="guarantor-title">Garante 2</div>

                <div className="sales-section-grid">
                  <Field
                    label="Nombre"
                    placeholder="Nombre del garante"
                    {...register("garante2Nombre")}
                  />

                  <Field
                    label="Apellido"
                    placeholder="Apellido del garante"
                    {...register("garante2Apellido")}
                  />

                  <Field
                    label="DNI"
                    placeholder="Número de documento sin puntos"
                    inputMode="numeric"
                    maxLength={8}
                    {...register("garante2Dni", {
                      validate: (value) => {
                        const dni = String(value || "");

                        if (!dni) {
                          return true;
                        }

                        if (!/^\d+$/.test(dni)) {
                          return "El DNI debe contener solamente números";
                        }

                        if (dni.length > 8) {
                          return "El DNI no puede superar los 8 números";
                        }

                        return true;
                      },

                      onChange: (event) => {
                        const value = String(event.target.value || "");

                        event.target.value = value
                          .replace(/\D/g, "")
                          .slice(0, 8);
                      },
                    })}
                  />

                  <Field
                    label="Número de teléfono"
                    placeholder="Ej. 2266 123456"
                    {...register("garante2Telefono")}
                  />
                </div>
              </div>

              {/* GARANTE 3 */}

              <div className="guarantor-block">
                <div className="guarantor-title">Garante 3</div>

                <div className="sales-section-grid">
                  <Field
                    label="Nombre"
                    placeholder="Nombre del garante"
                    {...register("garante3Nombre")}
                  />

                  <Field
                    label="Apellido"
                    placeholder="Apellido del garante"
                    {...register("garante3Apellido")}
                  />

                  <Field
                    label="DNI"
                    placeholder="Número de documento sin puntos"
                    inputMode="numeric"
                    maxLength={8}
                    {...register("garante3Dni", {
                      validate: (value) => {
                        const dni = String(value || "");

                        if (!dni) {
                          return true;
                        }

                        if (!/^\d+$/.test(dni)) {
                          return "El DNI debe contener solamente números";
                        }

                        if (dni.length > 8) {
                          return "El DNI no puede superar los 8 números";
                        }

                        return true;
                      },

                      onChange: (event) => {
                        const value = String(event.target.value || "");

                        event.target.value = value
                          .replace(/\D/g, "")
                          .slice(0, 8);
                      },
                    })}
                  />

                  <Field
                    label="Número de teléfono"
                    placeholder="Ej. 2266 123456"
                    {...register("garante3Telefono")}
                  />
                </div>
              </div>
            </>
          )}
        </section>

        {/* =================================================
            BOTONES
        ================================================= */}

        {submitError && (
          <p className="sales-submit-error" role="alert">
            {submitError}
          </p>
        )}

        <div className="sales-element-10">
          <Button
            type="button"
            className="sales-cancel-button"
            onClick={onCancel}
          >
            Cancelar
          </Button>

          <Button type="submit" disabled={isSubmitting || !isValid}>
            <CircleDollarSign className="sales-element-11" />

            {isSubmitting ? "Generando..." : "Generar venta"}
          </Button>
        </div>
      </form>
    </div>
  );
}

export default Sales;
