// @ts-nocheck

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";

import Button from "../components/Button.tsx";
import Field from "../components/Field.tsx";
import SelectField from "../components/SelectField.tsx";
import Modal from "../components/Modal.tsx";
import PageHeading from "../components/PageHeading.tsx";

import { Map, Plus } from "lucide-react";

import "./Manzanas.css";

const normalize = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase();

/*
 * ---------------------------------------------------------
 * DEFAULT VALUES
 * ---------------------------------------------------------
 */

const getDefaultValues = (loteos = []) => ({
  name: "",

  loteo: loteos.length > 0 ? String(loteos[0]).trim() : "",

  circunscripcion: "",

  seccion: "",

  quinta: "",

  parcela: "",

  calle_par_1: "",

  calle_par_2: "",

  calle_impar_1: "",

  calle_impar_2: "",
});

function Manzanas({ manzanas = [], setManzanas, setView, loteos = [] }) {
  const [open, setOpen] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    setError,
    clearErrors,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: getDefaultValues(loteos),
    mode: "onBlur",
  });

  const loteoSeleccionado = watch("loteo");

  /*
   * ---------------------------------------------------------
   * ACTUALIZAR DEFAULTS
   * ---------------------------------------------------------
   */

  useEffect(() => {
    if (!open) {
      reset(getDefaultValues(loteos));
    }
  }, [loteos, open, reset]);

  /*
   * ---------------------------------------------------------
   * ABRIR MODAL
   * ---------------------------------------------------------
   */

  const openCreateModal = () => {
    clearErrors();

    reset(getDefaultValues(loteos));

    setOpen(true);
  };

  /*
   * ---------------------------------------------------------
   * CERRAR MODAL
   * ---------------------------------------------------------
   */

  const closeModal = () => {
    setOpen(false);

    clearErrors();

    reset(getDefaultValues(loteos));
  };

  /*
   * ---------------------------------------------------------
   * SIGUIENTE MANZANA
   * ---------------------------------------------------------
   */

  const getNextBlockName = (loteo) => {
    const bloquesDelLoteo = manzanas
      .filter((manzana) => normalize(manzana?.loteo) === normalize(loteo))
      .map((manzana) => {
        const match = String(manzana?.name || "").match(/^manzana\s+([a-z])$/i);

        return match ? match[1].toUpperCase() : null;
      })
      .filter(Boolean);

    let index = 0;

    while (bloquesDelLoteo.includes(String.fromCharCode(65 + index))) {
      index++;
    }

    return `Manzana ${String.fromCharCode(65 + index)}`;
  };

  /*
   * ---------------------------------------------------------
   * GUARDAR
   * ---------------------------------------------------------
   */

  const onSubmit = (data) => {
    /*
     * -------------------------------------------------------
     * LOTEO
     * -------------------------------------------------------
     */

    const loteo = String(data.loteo || "").trim();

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

    /*
     * -------------------------------------------------------
     * NOMBRE DE MANZANA
     * -------------------------------------------------------
     */

    const nombreIngresado = String(data.name || "").trim();

    if (!nombreIngresado) {
      setError("name", {
        type: "manual",
        message: "Ingresá el nombre de la manzana.",
      });

      return;
    }

    if (nombreIngresado.length > 50) {
      setError("name", {
        type: "manual",
        message: "El nombre de la manzana no puede superar los 50 caracteres.",
      });

      return;
    }

    let nombreNormalizado = nombreIngresado;

    if (!/^manzana\s+/i.test(nombreNormalizado)) {
      nombreNormalizado = `Manzana ${nombreNormalizado}`;
    }

    /*
     * -------------------------------------------------------
     * CIRCUNSCRIPCIÓN
     * -------------------------------------------------------
     */

    const circunscripcion = String(data.circunscripcion || "").trim();

    if (!circunscripcion) {
      setError("circunscripcion", {
        type: "manual",
        message: "Ingresá la circunscripción.",
      });

      return;
    }

    /*
     * -------------------------------------------------------
     * SECCIÓN
     * -------------------------------------------------------
     */

    const seccion = String(data.seccion || "").trim();

    if (!seccion) {
      setError("seccion", {
        type: "manual",
        message: "Ingresá la sección.",
      });

      return;
    }

    /*
     * -------------------------------------------------------
     * QUINTA
     * -------------------------------------------------------
     */

    const quinta = String(data.quinta || "").trim();

    if (!quinta) {
      setError("quinta", {
        type: "manual",
        message: "Ingresá la quinta o chacra.",
      });

      return;
    }

    /*
     * -------------------------------------------------------
     * PARCELA
     * -------------------------------------------------------
     */

    const parcela = String(data.parcela || "").trim();

    if (!parcela) {
      setError("parcela", {
        type: "manual",
        message: "Ingresá la parcela.",
      });

      return;
    }

    /*
     * -------------------------------------------------------
     * CALLE PAR 1
     * -------------------------------------------------------
     */

    const callePar1 = String(data.calle_par_1 || "").trim();

    if (!callePar1) {
      setError("calle_par_1", {
        type: "manual",
        message: "Ingresá la Calle Par/Nombre 1.",
      });

      return;
    }

    /*
     * -------------------------------------------------------
     * CALLE PAR 2
     * -------------------------------------------------------
     */

    const callePar2 = String(data.calle_par_2 || "").trim();

    if (!callePar2) {
      setError("calle_par_2", {
        type: "manual",
        message: "Ingresá la Calle Par/Nombre 2.",
      });

      return;
    }

    /*
     * -------------------------------------------------------
     * CALLE IMPAR 1
     * -------------------------------------------------------
     */

    const calleImpar1 = String(data.calle_impar_1 || "").trim();

    if (!calleImpar1) {
      setError("calle_impar_1", {
        type: "manual",
        message: "Ingresá la Calle Impar/Nombre 1.",
      });

      return;
    }

    /*
     * -------------------------------------------------------
     * CALLE IMPAR 2
     * -------------------------------------------------------
     */

    const calleImpar2 = String(data.calle_impar_2 || "").trim();

    if (!calleImpar2) {
      setError("calle_impar_2", {
        type: "manual",
        message: "Ingresá la Calle Impar/Nombre 2.",
      });

      return;
    }

    /*
     * -------------------------------------------------------
     * DUPLICADO
     * -------------------------------------------------------
     */

    const existe = manzanas.some(
      (manzana) =>
        normalize(manzana?.loteo) === normalize(loteo) &&
        normalize(manzana?.name) === normalize(nombreNormalizado),
    );

    if (existe) {
      setError("name", {
        type: "manual",
        message:
          `La ${nombreNormalizado} ya existe ` + `en el loteo "${loteo}".`,
      });

      return;
    }

    /*
     * -------------------------------------------------------
     * NUEVA MANZANA
     * -------------------------------------------------------
     */

    const nuevaManzana = {
      name: nombreNormalizado,

      loteo,

      circunscripcion,

      seccion,

      quinta,

      parcela,

      calle_par_1: callePar1,

      calle_par_2: callePar2,

      calle_impar_1: calleImpar1,

      calle_impar_2: calleImpar2,
    };

    /*
     * -------------------------------------------------------
     * GUARDAR
     * -------------------------------------------------------
     */

    setManzanas((items) => [...items, nuevaManzana]);

    closeModal();
  };

  /*
   * ---------------------------------------------------------
   * RENDER
   * ---------------------------------------------------------
   */

  return (
    <div className="manzanas-container">
      <PageHeading
        title="Manzanas"
        eyebrow="Estructura del proyecto"
        description="Organizá y consultá las manzanas que componen el loteo."
        action={
          <Button type="button" onClick={openCreateModal}>
            <Plus className="manzanas-element-1" />
            Crear manzana
          </Button>
        }
      />

      <div className="manzanas-element-2">
        {manzanas.map((m) => (
          <button
            type="button"
            key={`${m.loteo}-${m.name}`}
            onClick={() => setView("lotes")}
            className="manzanas-element-3"
          >
            <span className="manzanas-element-4">
              <Map className="manzanas-element-5" />
            </span>

            <h2 className="manzanas-element-6">{m.name}</h2>

            <p className="manzanas-element-7">Loteo {m.loteo}</p>

            <div className="manzanas-element-8">
              <span>
                <strong className="manzanas-element-9">
                  {m.circunscripcion || "—"}
                </strong>

                <span className="manzanas-element-10">Circunscripción</span>
              </span>

              <span>
                <strong className="manzanas-element-9">
                  {m.seccion || "—"}
                </strong>

                <span className="manzanas-element-10">Sección</span>
              </span>

              <span>
                <strong className="manzanas-element-9">
                  {m.quinta || "—"}
                </strong>

                <span className="manzanas-element-10">Quinta/Chacra</span>
              </span>

              <span>
                <strong className="manzanas-element-11">
                  {m.parcela || "—"}
                </strong>

                <span className="manzanas-element-12">Parcela</span>
              </span>

              <span>
                <strong className="manzanas-element-11">
                  {m.calle_par_1 || "—"}
                </strong>

                <span className="manzanas-element-12">Calle Par/Nombre 1</span>
              </span>

              <span>
                <strong className="manzanas-element-11">
                  {m.calle_par_2 || "—"}
                </strong>

                <span className="manzanas-element-12">Calle Par/Nombre 2</span>
              </span>

              <span>
                <strong className="manzanas-element-11">
                  {m.calle_impar_1 || "—"}
                </strong>

                <span className="manzanas-element-12">Calle Impar/Nombre 1</span>
              </span>

              <span>
                <strong className="manzanas-element-11">
                  {m.calle_impar_2 || "—"}
                </strong>

                <span className="manzanas-element-12">Calle Impar/Nombre 2</span>
              </span>
            </div>
          </button>
        ))}
      </div>

      {open && (
        <Modal title="Crear manzana" onClose={closeModal}>
          <form
            className="manzanas-form"
            onSubmit={handleSubmit(onSubmit)}
            noValidate
          >
            {/* =================================================
                SECCIÓN 1 - UBICACIÓN
            ================================================= */}

            <section className="manzanas-form-section">
              <div className="manzanas-form-section-header">
                <h3 className="manzanas-form-section-title">Ubicación</h3>

                <p className="manzanas-form-section-description">
                  Seleccioná el loteo e indicá el nombre de la manzana.
                </p>
              </div>

              <div className="manzanas-form-grid">
                {/* LOTEO */}

                <div className="manzanas-field-wrapper">
                  <SelectField
                    label="Seleccionar loteo *"
                    options={loteos}
                    value={loteoSeleccionado || ""}
                    placeholder="Seleccioná un loteo"
                    onChange={(event) => {
                      const nuevoLoteo = String(
                        event?.target?.value ?? "",
                      ).trim();

                      setValue("loteo", nuevoLoteo, {
                        shouldValidate: true,
                        shouldDirty: true,
                      });

                      clearErrors("loteo");
                    }}
                  />

                  {errors.loteo && (
                    <span className="field-error">{errors.loteo.message}</span>
                  )}
                </div>

                {/* MANZANA */}

                <div className="manzanas-field-wrapper">
                  <Field
                    label="Manzana *"
                    placeholder="Ej. Manzana A"
                    error={errors.name?.message}
                    {...register("name", {
                      required: "Ingresá el nombre de la manzana.",

                      validate: (value) => {
                        const nombre = String(value || "").trim();

                        if (!nombre) {
                          return "Ingresá el nombre de la manzana.";
                        }

                        if (nombre.length > 50) {
                          return (
                            "El nombre de la manzana no puede " +
                            "superar los 50 caracteres."
                          );
                        }

                        return true;
                      },
                    })}
                  />
                </div>
              </div>
            </section>

            {/* =================================================
                SECCIÓN 2 - INFORMACIÓN CATASTRAL
            ================================================= */}

            <section className="manzanas-form-section">
              <div className="manzanas-form-section-header">
                <h3 className="manzanas-form-section-title">
                  Información catastral
                </h3>

                <p className="manzanas-form-section-description">
                  Completá los datos catastrales correspondientes a la manzana.
                </p>
              </div>

              <div className="manzanas-form-grid">
                {/* CIRCUNSCRIPCIÓN */}

                <div className="manzanas-field-wrapper">
                  <Field
                    label="Circunscripción *"
                    placeholder="Ej. I"
                    error={errors.circunscripcion?.message}
                    {...register("circunscripcion", {
                      required: "Ingresá la circunscripción.",

                      validate: (value) =>
                        String(value || "").trim().length > 0 ||
                        "Ingresá la circunscripción.",
                    })}
                  />
                </div>

                {/* SECCIÓN */}

                <div className="manzanas-field-wrapper">
                  <Field
                    label="Sección *"
                    placeholder="Ej. A"
                    error={errors.seccion?.message}
                    {...register("seccion", {
                      required: "Ingresá la sección.",

                      validate: (value) =>
                        String(value || "").trim().length > 0 ||
                        "Ingresá la sección.",
                    })}
                  />
                </div>

                {/* QUINTA */}

                <div className="manzanas-field-wrapper">
                  <Field
                    label="Quinta / Chacra *"
                    placeholder="Ej. 12"
                    error={errors.quinta?.message}
                    {...register("quinta", {
                      required: "Ingresá la quinta o chacra.",

                      validate: (value) =>
                        String(value || "").trim().length > 0 ||
                        "Ingresá la quinta o chacra.",
                    })}
                  />
                </div>

                {/* PARCELA */}

                <div className="manzanas-field-wrapper">
                  <Field
                    label="Parcela *"
                    placeholder="Ej. 05"
                    error={errors.parcela?.message}
                    {...register("parcela", {
                      required: "Ingresá la parcela.",

                      validate: (value) =>
                        String(value || "").trim().length > 0 ||
                        "Ingresá la parcela.",
                    })}
                  />
                </div>
              </div>
            </section>

            {/* =================================================
                SECCIÓN 3 - CALLES
            ================================================= */}

            <section className="manzanas-form-section">
              <div className="manzanas-form-section-header">
                <h3 className="manzanas-form-section-title">
                  Calles que delimitan la manzana
                </h3>

                <p className="manzanas-form-section-description">
                  Indicá las dos calles pares y las dos calles impares que
                  delimitan la manzana.
                </p>
              </div>

              <div className="manzanas-form-grid">
                {/* CALLE PAR 1 */}

                <div className="manzanas-field-wrapper">
                  <Field
                    label="Calle Par/Nombre 1 *"
                    placeholder="Ej. Calle 10"
                    error={errors.calle_par_1?.message}
                    {...register("calle_par_1", {
                      required: "Ingresá la Calle Par/Nombre 1.",

                      validate: (value) =>
                        String(value || "").trim().length >= 2 ||
                        "Ingresá una Calle Par/Nombre 1 válida.",
                    })}
                  />
                </div>

                {/* CALLE PAR 2 */}

                <div className="manzanas-field-wrapper">
                  <Field
                    label="Calle Par/Nombre 2 *"
                    placeholder="Ej. Calle 12"
                    error={errors.calle_par_2?.message}
                    {...register("calle_par_2", {
                      required: "Ingresá la Calle Par/Nombre 2.",

                      validate: (value) =>
                        String(value || "").trim().length >= 2 ||
                        "Ingresá una Calle Par/Nombre 2 válida.",
                    })}
                  />
                </div>

                {/* CALLE IMPAR 1 */}

                <div className="manzanas-field-wrapper">
                  <Field
                    label="Calle Impar/Nombre 1 *"
                    placeholder="Ej. Calle 07"
                    error={errors.calle_impar_1?.message}
                    {...register("calle_impar_1", {
                      required: "Ingresá la Calle Impar/Nombre 1.",

                      validate: (value) =>
                        String(value || "").trim().length >= 2 ||
                        "Ingresá una Calle Impar/Nombre 1 válida.",
                    })}
                  />
                </div>

                {/* CALLE IMPAR 2 */}

                <div className="manzanas-field-wrapper">
                  <Field
                    label="Calle Impar/Nombre 2 *"
                    placeholder="Ej. Calle 09"
                    error={errors.calle_impar_2?.message}
                    {...register("calle_impar_2", {
                      required: "Ingresá la Calle Impar/Nombre 2.",

                      validate: (value) =>
                        String(value || "").trim().length >= 2 ||
                        "Ingresá una Calle Impar/Nombre 2 válida.",
                    })}
                  />
                </div>
              </div>
            </section>

            {/* =================================================
                BOTONES
            ================================================= */}

            <div className="manzanas-form-actions">
              <Button type="button" variant="outline" onClick={closeModal}>
                Cancelar
              </Button>

              <Button
                type="submit"
                disabled={isSubmitting || loteos.length === 0}
              >
                {isSubmitting ? "Guardando..." : "Generar Manzana"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default Manzanas;
