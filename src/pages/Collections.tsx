// @ts-nocheck

import { useState } from "react";
import { useForm } from "react-hook-form";
import { CircleDollarSign, FileText, ShieldCheck } from "lucide-react";

import Button from "../components/Button.tsx";
import Field from "../components/Field.tsx";
import SelectField from "../components/SelectField.tsx";
import ClientSearch from "../components/ClientSearch.tsx";

import "./Collections.css";

// =====================================================
// CONSTANTES
// =====================================================

const PAYMENT_METHODS = [
  "Transferencia bancaria",
  "Efectivo",
  "Mercado Pago",
  "Débito automático",
  "Otros",
];

const CURRENCIES = ["Pesos argentinos (ARS)", "Dólares estadounidenses (USD)"];

const PAYMENT_TYPES = ["Pago de cuota", "Pago a cuenta de deuda", "Pago libre"];

const DEFAULT_VALUES = {
  paymentType: "Pago de cuota",
  installments: [],
  amount: "",
  currency: "Pesos argentinos (ARS)",
  paymentDate: "2026-09-24",
  paymentMethods: [],
  observations: "",
  receipt: null,
};

// =====================================================
// COLLECTIONS
// =====================================================

function Collections({ standalone = false }: { standalone?: boolean }) {
  const [done, setDone] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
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

  const paymentType = watch("paymentType");

  const selectedInstallments = watch("installments") || [];

  const currency = watch("currency");

  const selectedPaymentMethods = watch("paymentMethods") || [];

  const receipt = watch("receipt");

  // ===================================================
  // CUOTAS DISPONIBLES
  // ===================================================

  const installments = [
    "Cuota 9 de 36 · $420.000",
    "Cuota 10 de 36 · $420.000",
    "Cuota 11 de 36 · $420.000",
  ];

  // ===================================================
  // MULTI COBRO
  // ===================================================

  const toggleInstallment = (installment) => {
    const current = Array.isArray(selectedInstallments)
      ? selectedInstallments
      : [];

    if (current.includes(installment)) {
      setValue(
        "installments",
        current.filter((item) => item !== installment),
        {
          shouldDirty: true,
          shouldValidate: true,
        },
      );
    } else {
      setValue("installments", [...current, installment], {
        shouldDirty: true,
        shouldValidate: true,
      });
    }

    clearErrors("installments");
  };

  // ===================================================
  // MEDIOS DE PAGO
  // ===================================================

  const togglePaymentMethod = (method) => {
    const current = Array.isArray(selectedPaymentMethods)
      ? selectedPaymentMethods
      : [];

    if (current.includes(method)) {
      setValue(
        "paymentMethods",
        current.filter((item) => item !== method),
        {
          shouldDirty: true,
          shouldValidate: true,
        },
      );
    } else {
      setValue("paymentMethods", [...current, method], {
        shouldDirty: true,
        shouldValidate: true,
      });
    }

    clearErrors("paymentMethods");
  };

  // ===================================================
  // SUBMIT
  // ===================================================

  const onSubmit = (data) => {
    // -----------------------------------------------
    // TIPO DE PAGO
    // -----------------------------------------------

    const tipoPago = String(data.paymentType || "").trim();

    if (!tipoPago) {
      setError("paymentType", {
        type: "manual",
        message: "Seleccioná el tipo de pago.",
      });

      return;
    }

    // -----------------------------------------------
    // CUOTAS
    // -----------------------------------------------

    if (
      tipoPago === "Pago de cuota" &&
      (!Array.isArray(data.installments) || data.installments.length === 0)
    ) {
      setError("installments", {
        type: "manual",
        message: "Seleccioná al menos una cuota.",
      });

      return;
    }

    // -----------------------------------------------
    // IMPORTE
    // -----------------------------------------------

    const amount = String(data.amount || "").trim();

    if (!amount) {
      setError("amount", {
        type: "manual",
        message: "Ingresá el importe recibido.",
      });

      return;
    }

    if (!/^\d+([.,]\d{1,2})?$/.test(amount)) {
      setError("amount", {
        type: "manual",
        message: "Ingresá un importe válido.",
      });

      return;
    }

    // -----------------------------------------------
    // MONEDA
    // -----------------------------------------------

    if (!data.currency) {
      setError("currency", {
        type: "manual",
        message: "Seleccioná la moneda.",
      });

      return;
    }

    // -----------------------------------------------
    // MEDIOS DE PAGO
    // -----------------------------------------------

    if (
      !Array.isArray(data.paymentMethods) ||
      data.paymentMethods.length === 0
    ) {
      setError("paymentMethods", {
        type: "manual",
        message: "Seleccioná al menos un medio de pago.",
      });

      return;
    }

    // -----------------------------------------------
    // FECHA
    // -----------------------------------------------

    if (!data.paymentDate) {
      setError("paymentDate", {
        type: "manual",
        message: "Ingresá la fecha de cobro.",
      });

      return;
    }

    // -----------------------------------------------
    // COMPROBANTE
    // -----------------------------------------------

    let receiptName = "";

    if (data.receipt?.length > 0) {
      receiptName = data.receipt[0]?.name || "";
    }

    // -----------------------------------------------
    // OBJETO FINAL
    // -----------------------------------------------

    const cobro = {
      tipoPago,

      cuotas: tipoPago === "Pago de cuota" ? data.installments : [],

      importe: amount,

      moneda: data.currency,

      mediosPago: data.paymentMethods,

      fechaCobro: data.paymentDate,

      comprobante: receiptName,

      observaciones: String(data.observations || "").trim(),
    };

    console.log("Cobro generado:", cobro);

    // -----------------------------------------------
    // MOSTRAR PANTALLA DE ÉXITO
    // -----------------------------------------------

    setDone(true);
  };

  // ===================================================
  // RENDER
  // ===================================================

  return (
    <div className="collections-container">
      <ClientSearch />

      <div className="collections-header">
        <div>
          <p className="collections-eyebrow">Cobranza individual</p>

          <h1 className="collections-title">Registrar cuota</h1>

          <p className="collections-description">
            Cobro asignado a un cliente y lote específico.
          </p>
        </div>

        {!standalone && (
          <Button variant="outline">
            <FileText className="collections-icon" />
            Historial de pagos
          </Button>
        )}
      </div>

      <div className="collections-content">
        {/* ==========================================
            TARJETA CLIENTE
            SE MANTIENE TAMBIÉN DESPUÉS DEL COBRO
        ========================================== */}

        <div className="collections-client-card">
          <div className="collections-client-header">
            <span className="collections-avatar">MA</span>

            <div>
              <p className="collections-client-name">María Belén Acosta</p>

              <p className="collections-client-info">
                DNI 31.458.902 · Cliente activo
              </p>
            </div>
          </div>

          <div className="collections-client-details">
            <div className="collections-detail-row">
              <span>Propiedad</span>

              <strong>Chacra 1 · Manzana A · Lote A-02</strong>
            </div>

            <div className="collections-detail-row">
              <span>Plan</span>

              <strong>Cuota 9 de 36</strong>
            </div>

            <div className="collections-detail-row">
              <span>Vencimiento</span>

              <strong>10/09/2026</strong>
            </div>
          </div>

          <div className="collections-stats">
            <div className="collections-stat">
              <strong>8</strong>
              <span>Pagas</span>
            </div>

            <div className="collections-stat">
              <strong>28</strong>
              <span>Pendientes</span>
            </div>

            <div className="collections-stat collections-stat-current">
              <strong>$420K</strong>
              <span>Cuota actual</span>
            </div>
          </div>
        </div>

        {/* ==========================================
            PANTALLA DE ÉXITO
        ========================================== */}

        {done ? (
          <div className="collections-form-card">
            <div className="collections-success">
              <span className="collections-success-icon">
                <ShieldCheck />
              </span>

              <h2>Cobro registrado</h2>

              <p>El cobro del cliente quedó registrado correctamente.</p>

              <div className="collections-success-button-row">
                <Button
                  onClick={() => {
                    // Acá después podés agregar la lógica
                    // para imprimir o descargar el comprobante.
                  }}
                  className="collections-success-button-small"
                >
                  Imprimir/Descargar comprobante
                </Button>

                <Button
                  onClick={() => {
                    // Acá después podés agregar la lógica
                    // para enviar por WhatsApp.
                  }}
                  className="collections-success-button-small"
                >
                  Enviar por WhatsApp
                </Button>

                <Button
                  onClick={() => {
                    // Acá después podés agregar la lógica
                    // para enviar por correo.
                  }}
                  className="collections-success-button-small"
                >
                  Enviar por correo
                </Button>
              </div>

              <Button
                onClick={() => {
                  reset(DEFAULT_VALUES);
                  setDone(false);
                }}
                className="collections-success-button"
              >
                Registrar otro cobro
              </Button>
            </div>
          </div>
        ) : (
          /* ==========================================
             FORMULARIO
          ========================================== */

          <div className="collections-form-card">
            <form
              className="collections-form"
              onSubmit={handleSubmit(onSubmit)}
              noValidate
            >
              <div>
                <p className="collections-form-eyebrow">Datos del cobro</p>

                <h2 className="collections-form-title">Confirmar pago</h2>
              </div>

              <div className="collections-fields">
                {/* ======================================
                    TIPO DE PAGO
                ====================================== */}

                <SelectField
                  label="Tipo de pago"
                  options={PAYMENT_TYPES}
                  value={paymentType || ""}
                  error={errors.paymentType?.message}
                  onChange={(event) => {
                    const value = event.target.value;

                    setValue("paymentType", value, {
                      shouldDirty: true,
                      shouldValidate: true,
                    });

                    if (value !== "Pago de cuota") {
                      setValue("installments", [], {
                        shouldDirty: true,
                        shouldValidate: false,
                      });

                      clearErrors("installments");
                    }
                  }}
                />

                {/* ======================================
                    MULTI COBRO
                ====================================== */}

                {paymentType === "Pago de cuota" && (
                  <div className="collections-payment-methods">
                    <div className="collections-payment-header">
                      <span>Cuotas a cobrar</span>

                      <small>Podés seleccionar una o varias cuotas</small>
                    </div>

                    <div className="collections-payment-options">
                      {installments.map((installment) => {
                        const checked =
                          selectedInstallments.includes(installment);

                        return (
                          <label
                            key={installment}
                            className="collections-payment-option"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleInstallment(installment)}
                            />

                            <span>{installment}</span>
                          </label>
                        );
                      })}
                    </div>

                    {errors.installments?.message && (
                      <span className="field-error">
                        {errors.installments.message}
                      </span>
                    )}
                  </div>
                )}

                {/* ======================================
                    IMPORTE
                ====================================== */}

                <Field
                  label="Importe recibido *"
                  placeholder="Ej. 420000"
                  inputMode="decimal"
                  error={errors.amount?.message}
                  {...register("amount", {
                    required: "Ingresá el importe recibido.",

                    validate: (value) => {
                      const amount = String(value || "").trim();

                      if (!amount) {
                        return "Ingresá el importe recibido.";
                      }

                      if (!/^\d+([.,]\d{1,2})?$/.test(amount)) {
                        return "Ingresá un importe válido.";
                      }

                      return true;
                    },
                  })}
                />

                {/* ======================================
                    MONEDA
                ====================================== */}

                <SelectField
                  label="Moneda"
                  options={CURRENCIES}
                  value={currency || ""}
                  error={errors.currency?.message}
                  onChange={(event) => {
                    setValue("currency", event.target.value, {
                      shouldDirty: true,
                      shouldValidate: true,
                    });

                    clearErrors("currency");
                  }}
                />

                {/* ======================================
                    FECHA
                ====================================== */}

                <Field
                  label="Fecha de cobro *"
                  type="date"
                  error={errors.paymentDate?.message}
                  {...register("paymentDate", {
                    required: "Ingresá la fecha de cobro.",
                  })}
                />

                {/* ======================================
                    MEDIOS DE PAGO
                ====================================== */}

                <div className="collections-payment-methods">
                  <div className="collections-payment-header">
                    <span>Medios de pago *</span>

                    <small>Podés seleccionar uno o varios</small>
                  </div>

                  <div className="collections-payment-options">
                    {PAYMENT_METHODS.map((method) => {
                      const checked = selectedPaymentMethods.includes(method);

                      return (
                        <label
                          key={method}
                          className="collections-payment-option"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePaymentMethod(method)}
                          />

                          <span>{method}</span>
                        </label>
                      );
                    })}
                  </div>

                  {errors.paymentMethods?.message && (
                    <span className="field-error">
                      {errors.paymentMethods.message}
                    </span>
                  )}
                </div>

                {/* ======================================
                    COMPROBANTE
                ====================================== */}

                <div className="collections-observations">
                  <span>Comprobante de pago</span>

                  <input
                    id="receipt"
                    type="file"
                    accept="image/*,.pdf"
                    {...register("receipt")}
                    style={{
                      display: "none",
                    }}
                  />

                  <Button
                    type="button"
                    onClick={() => {
                      document.getElementById("receipt")?.click();
                    }}
                  >
                    Seleccionar comprobante
                  </Button>

                  {receipt?.[0]?.name ? (
                    <small>Archivo seleccionado: {receipt[0].name}</small>
                  ) : (
                    <small>
                      Podés adjuntar una imagen o PDF del comprobante.
                    </small>
                  )}
                </div>
              </div>

              {/* ========================================
                  OBSERVACIONES
              ======================================== */}

              <label className="collections-observations">
                <span>Observaciones</span>

                <textarea
                  placeholder="Detalle opcional del cobro"
                  className="collections-textarea"
                  {...register("observations")}
                />
              </label>

              {/* ========================================
                  BOTÓN
              ======================================== */}

              <div className="collections-actions">
                <Button type="submit" disabled={isSubmitting}>
                  <CircleDollarSign className="collections-icon" />

                  {isSubmitting ? "Registrando..." : "Registrar cobro"}
                </Button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

export default Collections;
