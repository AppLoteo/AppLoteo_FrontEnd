// @ts-nocheck

import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { CircleDollarSign, ShieldCheck } from "lucide-react";

import Button from "../components/Button.tsx";
import Field from "../components/Field.tsx";
import SelectField from "../components/SelectField.tsx";
import PageHeading from "../components/PageHeading.tsx";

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

  // TITULAR 2
  titular2Nombre: "",
  titular2Apellido: "",
  titular2Dni: "",
  titular2Telefono: "",
  titular2Mail: "",

  // LOTE
  loteo: "",
  bonificacion: "Sin bonificación",
  block: "",
  lotId: "",

  // PLAN
  plan: "",
  formatoPago: "",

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
};

// =====================================================
// SALES
// =====================================================

function Sales({
  loteos = [],
  manzanas = [],
  lots = [],
  setLots,
  onSuccess,
  onCancel,
}) {
  const [done, setDone] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: DEFAULT_VALUES,
    mode: "onBlur",
  });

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

    return lots.filter((lot) => {
      if (!belongsToBlock(lot, loteoSeleccionado, blockSeleccionado)) {
        return false;
      }

      const status = normalize(lot?.status);

      return status === "libre" || status === "reservado" || status === "";
    });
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
    // aunque alguien intentara seleccionar manualmente
    // un reservado, no lo dejamos pasar.
    if (estado === "reservado") {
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
  // SUBMIT
  // ===================================================

  const onSubmit = (data) => {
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

    if (estadoActual && estadoActual !== "libre") {
      setError("lotId", {
        type: "manual",
        message: "Ese lote ya no está disponible.",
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
    // DATOS DE LA VENTA
    // -----------------------------------------------

    const venta = {
      // =============================================
      // TITULAR 1
      // =============================================

      nombre: String(data.nombre || "").trim(),

      apellido: String(data.apellido || "").trim(),

      dni: String(data.dni || "").trim(),

      telefono: String(data.telefono || "").trim(),

      mail: String(data.mail || "").trim(),

      // =============================================
      // TITULAR 2
      // =============================================

      titular2: {
        nombre: String(data.titular2Nombre || "").trim(),

        apellido: String(data.titular2Apellido || "").trim(),

        dni: String(data.titular2Dni || "").trim(),

        telefono: String(data.titular2Telefono || "").trim(),

        mail: String(data.titular2Mail || "").trim(),
      },

      // =============================================
      // LOTE
      // =============================================

      loteo,

      block,

      lotId,

      bonificacion,

      // =============================================
      // PLAN
      // =============================================

      plan,

      formatoPago,

      // =============================================
      // VENDEDOR
      // =============================================

      vendedor,

      // =============================================
      // GARANTE 1
      // =============================================

      garante1: {
        nombre: String(data.garante1Nombre || "").trim(),

        apellido: String(data.garante1Apellido || "").trim(),

        dni: String(data.garante1Dni || "").trim(),

        telefono: String(data.garante1Telefono || "").trim(),
      },

      // =============================================
      // GARANTE 2
      // =============================================

      garante2: {
        nombre: String(data.garante2Nombre || "").trim(),

        apellido: String(data.garante2Apellido || "").trim(),

        dni: String(data.garante2Dni || "").trim(),

        telefono: String(data.garante2Telefono || "").trim(),
      },

      // =============================================
      // FECHA
      // =============================================

      fechaBoleto,
    };

    console.log("Venta generada:", venta);

    // -----------------------------------------------
    // CAMBIAR LOTE A VENDIDO
    // -----------------------------------------------

    if (typeof setLots === "function") {
      setLots((items) =>
        items.map((item) => {
          const mismoLote =
            normalize(item.id) === normalize(lotId) &&
            normalize(item.loteo) === normalize(loteo) &&
            normalize(getBlockName(item.block)) === normalize(block);

          if (!mismoLote) {
            return item;
          }

          return {
            ...item,
            status: "Vendido",
          };
        }),
      );
    }

    // -----------------------------------------------
    // FINALIZAR
    // -----------------------------------------------

    setDone(true);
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
            SECCIÓN 2 - TITULAR 2
        ================================================= */}

        <section className="sales-section">
          <div className="sales-section-header">
            <h3 className="sales-section-title">
              Titular 2<span className="sales-section-optional">Opcional</span>
            </h3>

            <p className="sales-section-description">
              Completá estos datos solamente si la venta tiene un segundo
              titular.
            </p>
          </div>

          <div className="sales-section-grid">
            <Field
              label="Nombre"
              placeholder="Nombre del titular"
              {...register("titular2Nombre")}
            />

            <Field
              label="Apellido"
              placeholder="Apellido del titular"
              {...register("titular2Apellido")}
            />

            <Field
              label="DNI"
              placeholder="Número de documento sin puntos"
              inputMode="numeric"
              maxLength={8}
              {...register("titular2Dni", {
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

                  event.target.value = value.replace(/\D/g, "").slice(0, 8);
                },
              })}
            />

            <Field
              label="Número de teléfono"
              placeholder="Ej. 2266 123456"
              {...register("titular2Telefono")}
            />

            <Field
              label="Mail"
              placeholder="correo@ejemplo.com"
              type="email"
              {...register("titular2Mail", {
                validate: (value) => {
                  if (!value) {
                    return true;
                  }

                  return (
                    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value).trim()) ||
                    "Ingresá un mail válido"
                  );
                },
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

                const estado = esReservado ? "Reservado" : "Libre";

                return {
                  value: String(lot.id),
                  label: `${String(lot.id)} (${estado})`,
                  disabled: esReservado,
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
              Podés cargar hasta 2 garantes. Todos los campos son opcionales.
            </p>
          </div>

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

                    event.target.value = value.replace(/\D/g, "").slice(0, 8);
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

                    event.target.value = value.replace(/\D/g, "").slice(0, 8);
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
        </section>

        {/* =================================================
            BOTONES
        ================================================= */}

        <div className="sales-element-10">
          <Button
            type="button"
            className="sales-cancel-button"
            onClick={onCancel}
          >
            Cancelar
          </Button>

          <Button type="submit" disabled={isSubmitting}>
            <CircleDollarSign className="sales-element-11" />

            {isSubmitting ? "Generando..." : "Generar venta"}
          </Button>
        </div>
      </form>
    </div>
  );
}

export default Sales;
