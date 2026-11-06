// @ts-nocheck

import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";

import Button from "../components/Button.tsx";
import Field from "../components/Field.tsx";
import SelectField from "../components/SelectField.tsx";
import Modal from "../components/Modal.tsx";
import PageHeading from "../components/PageHeading.tsx";

import { Map, Plus, Pencil, Trash2, Search } from "lucide-react";

import "./Manzanas.css";

const normalize = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase();

// Cuenta los lotes de una manzana por estado (datos reales).
const statsDeManzana = (lots, manzana) => {
  const propios = lots.filter(
    (l) =>
      normalize(l.loteo) === normalize(manzana?.loteo) &&
      normalize(`manzana ${l.block}`) === normalize(manzana?.name),
  );
  const libres = propios.filter((l) => normalize(l.status) === "libre").length;
  const reservados = propios.filter(
    (l) => normalize(l.status) === "reservado",
  ).length;
  const vendidos = propios.filter(
    (l) => normalize(l.status) === "vendido",
  ).length;
  return { libres, reservados, vendidos, total: propios.length };
};

/*
 * ---------------------------------------------------------
 * DEFAULT VALUES
 * ---------------------------------------------------------
 */

const getDefaultValues = (loteos = [], preferido = "") => ({
  name: "",

  loteo:
    preferido && loteos.some((l) => normalize(l) === normalize(preferido))
      ? String(preferido).trim()
      : loteos.length > 0
        ? String(loteos[0]).trim()
        : "",

  circunscripcion: "",

  seccion: "",

  quinta: "",

  parcela: "",

  calle_par_1: "",

  calle_par_2: "",

  calle_impar_1: "",

  calle_impar_2: "",
});

function Manzanas({
  manzanas = [],
  lots = [],
  onCreateManzana,
  onUpdateManzana,
  onDeleteManzana,
  loteos = [],
  selectedLoteo = "",
}) {
  const [open, setOpen] = useState(false);
  // null = creando, objeto = editando esa manzana
  const [editing, setEditing] = useState(null);
  const [saveError, setSaveError] = useState("");

  // Selector LOCAL e independiente de la sección Manzanas.
  // Por defecto "Todos los loteos" (cadena vacía).
  const [localLoteo, setLocalLoteo] = useState("");

  // Buscador libre de manzanas.
  const [query, setQuery] = useState("");

  // Manzana resaltada (consulta informativa, sin navegación).
  const [highlightedKey, setHighlightedKey] = useState("");

  // Manzana marcada para eliminar (modal de confirmacion)
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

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
    defaultValues: getDefaultValues(loteos, localLoteo),
    mode: "onBlur",
    reValidateMode: "onChange",
    criteriaMode: "firstError",
  });

  const loteoSeleccionado = watch("loteo");

  /*
   * ---------------------------------------------------------
   * ACTUALIZAR DEFAULTS
   * ---------------------------------------------------------
   */

  useEffect(() => {
    if (!open) {
      reset(getDefaultValues(loteos, localLoteo));
    }
  }, [loteos, localLoteo, open, reset]);

  /*
   * ---------------------------------------------------------
   * ABRIR MODAL
   * ---------------------------------------------------------
   */

  const openCreateModal = () => {
    clearErrors();

    setEditing(null);
    setSaveError("");

    reset(getDefaultValues(loteos, localLoteo));

    setOpen(true);
  };

  const openEditModal = (m) => {
    clearErrors();

    setEditing(m);
    setSaveError("");

    // Mostramos el nombre sin el prefijo "Manzana " para editar comodo
    const nombreCorto = String(m.name || "").replace(/^manzana\s+/i, "");

    reset({
      name: nombreCorto,
      loteo: m.loteo || "",
      circunscripcion: m.circunscripcion || "",
      seccion: m.seccion || "",
      quinta: m.quinta || "",
      parcela: m.parcela || "",
      calle_par_1: m.calle_par_1 || "",
      calle_par_2: m.calle_par_2 || "",
      calle_impar_1: m.calle_impar_1 || "",
      calle_impar_2: m.calle_impar_2 || "",
    });

    setOpen(true);
  };

  /*
   * ---------------------------------------------------------
   * CERRAR MODAL
   * ---------------------------------------------------------
   */

  const closeModal = () => {
    setOpen(false);

    setEditing(null);

    clearErrors();

    setSaveError("");

    reset(getDefaultValues(loteos, localLoteo));
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      setDeleteError("");
      await onDeleteManzana(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(
        err?.message ||
          "No se pudo eliminar la manzana. Puede tener lotes asociados.",
      );
    } finally {
      setDeleting(false);
    }
  };

  // Manzanas visibles: filtradas por el selector local y el buscador.
  const manzanasView = useMemo(() => {
    const search = normalize(query);
    return manzanas.filter((m) => {
      const coincideLoteo =
        !localLoteo || normalize(m.loteo) === normalize(localLoteo);
      if (!coincideLoteo) return false;
      if (!search) return true;
      const texto = normalize(`${m.name ?? ""} ${m.loteo ?? ""}`);
      return texto.includes(search);
    });
  }, [manzanas, localLoteo, query]);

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

  const onSubmit = async (data) => {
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
     * DATOS CATASTRALES (todos opcionales)
     * -------------------------------------------------------
     */

    const circunscripcion = String(data.circunscripcion || "").trim();
    const seccion = String(data.seccion || "").trim();
    const quinta = String(data.quinta || "").trim();
    const parcela = String(data.parcela || "").trim();
    const callePar1 = String(data.calle_par_1 || "").trim();
    const callePar2 = String(data.calle_par_2 || "").trim();
    const calleImpar1 = String(data.calle_impar_1 || "").trim();
    const calleImpar2 = String(data.calle_impar_2 || "").trim();

    /*
     * -------------------------------------------------------
     * DUPLICADO
     * -------------------------------------------------------
     */

    const existe = manzanas.some(
      (manzana) =>
        normalize(manzana?.loteo) === normalize(loteo) &&
        normalize(manzana?.name) === normalize(nombreNormalizado) &&
        // al editar, la propia manzana no cuenta como duplicado
        !(editing && manzana?.id === editing.id),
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
     * GUARDAR (contra el backend)
     * -------------------------------------------------------
     */

    try {
      setSaveError("");
      if (editing) {
        await onUpdateManzana(editing.id, nuevaManzana);
      } else {
        await onCreateManzana(nuevaManzana);
      }
      closeModal();
    } catch (err) {
      setSaveError(
        err?.message ||
          (editing
            ? "No se pudo actualizar la manzana. Intent\u00e1 de nuevo."
            : "No se pudo crear la manzana. Intent\u00e1 de nuevo."),
      );
    }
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
        description="Organizá y consultá las manzanas que componen el loteo."
        action={
          <Button type="button" onClick={openCreateModal}>
            <Plus className="manzanas-element-1" />
            Crear manzana
          </Button>
        }
      />

      {/* FILTROS: selector local + buscador libre */}
      <div className="manzanas-filters">
        <label className="manzanas-loteo-selector">
          <span className="manzanas-loteo-selector-label">Loteo</span>
          <select
            value={localLoteo}
            onChange={(e) => setLocalLoteo(e.target.value)}
            className="manzanas-loteo-selector-input"
          >
            <option value="">Todos los loteos</option>
            {loteos.map((loteo) => (
              <option key={loteo} value={loteo}>
                {loteo}
              </option>
            ))}
          </select>
        </label>

        <div className="manzanas-search">
          <Search className="manzanas-search-icon" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por manzana o loteo..."
            className="manzanas-search-input"
          />
        </div>
      </div>

      <div className="manzanas-element-2">
        {manzanasView.map((m) => {
          const cardKey = `${m.loteo}-${m.name}`;
          const stats = statsDeManzana(lots, m);
          const activa = highlightedKey === cardKey;
          return (
            <div
              key={cardKey}
              onClick={() =>
                setHighlightedKey((prev) => (prev === cardKey ? "" : cardKey))
              }
              className={`manzanas-element-3 manzanas-card${
                activa ? " manzanas-card-active" : ""
              }`}
              role="button"
              tabIndex={0}
              aria-pressed={activa}
            >
              <div className="manzanas-card-top">
                <span className="manzanas-element-4">
                  <Map className="manzanas-element-5" />
                </span>

                <div className="manzanas-card-actions">
                  <button
                    type="button"
                    className="manzanas-icon-btn"
                    aria-label={`Modificar ${m.name}`}
                    title="Modificar"
                    onClick={(e) => {
                      e.stopPropagation();
                      openEditModal(m);
                    }}
                  >
                    <Pencil className="manzanas-icon" />
                  </button>
                  <button
                    type="button"
                    className="manzanas-icon-btn manzanas-icon-btn-danger"
                    aria-label={`Eliminar ${m.name}`}
                    title="Eliminar"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteError("");
                      setDeleteTarget(m);
                    }}
                  >
                    <Trash2 className="manzanas-icon" />
                  </button>
                </div>
              </div>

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

                  <span className="manzanas-element-12">
                    Calle Par/Nombre 1
                  </span>
                </span>

                <span>
                  <strong className="manzanas-element-11">
                    {m.calle_par_2 || "—"}
                  </strong>

                  <span className="manzanas-element-12">
                    Calle Par/Nombre 2
                  </span>
                </span>

                <span>
                  <strong className="manzanas-element-11">
                    {m.calle_impar_1 || "—"}
                  </strong>

                  <span className="manzanas-element-12">
                    Calle Impar/Nombre 1
                  </span>
                </span>

                <span>
                  <strong className="manzanas-element-11">
                    {m.calle_impar_2 || "—"}
                  </strong>

                  <span className="manzanas-element-12">
                    Calle Impar/Nombre 2
                  </span>
                </span>
              </div>

              {/* ESTADISTICAS POR MANZANA (datos reales) */}
              <div className="manzanas-stats">
                <div className="manzanas-stat manzanas-stat-libre">
                  <span className="manzanas-stat-num">{stats.libres}</span>
                  <span className="manzanas-stat-label">Libres</span>
                </div>
                <div className="manzanas-stat manzanas-stat-reservado">
                  <span className="manzanas-stat-num">{stats.reservados}</span>
                  <span className="manzanas-stat-label">Reservados</span>
                </div>
                <div className="manzanas-stat manzanas-stat-vendido">
                  <span className="manzanas-stat-num">{stats.vendidos}</span>
                  <span className="manzanas-stat-label">Vendidos</span>
                </div>
                <div className="manzanas-stat manzanas-stat-total">
                  <span className="manzanas-stat-num">{stats.total}</span>
                  <span className="manzanas-stat-label">Total</span>
                </div>
              </div>
            </div>
          );
        })}

        {manzanasView.length === 0 && (
          <p className="manzanas-empty">
            {manzanas.length === 0
              ? "Todavía no hay manzanas cargadas."
              : "Sin resultados para tu búsqueda."}
          </p>
        )}
      </div>

      {open && (
        <Modal
          title={editing ? "Modificar manzana" : "Crear manzana"}
          onClose={closeModal}
        >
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
                    placeholder="Ej. A"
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
                  Completá los datos catastrales correspondientes a la manzana
                  (opcionales).
                </p>
              </div>

              <div className="manzanas-form-grid">
                {/* CIRCUNSCRIPCIÓN */}

                <div className="manzanas-field-wrapper">
                  <Field
                    label="Circunscripción"
                    placeholder="Ej. I"
                    error={errors.circunscripcion?.message}
                    {...register("circunscripcion")}
                  />
                </div>

                {/* SECCIÓN */}

                <div className="manzanas-field-wrapper">
                  <Field
                    label="Sección"
                    placeholder="Ej. A"
                    error={errors.seccion?.message}
                    {...register("seccion")}
                  />
                </div>

                {/* QUINTA */}

                <div className="manzanas-field-wrapper">
                  <Field
                    label="Quinta / Chacra"
                    placeholder="Ej. 12"
                    error={errors.quinta?.message}
                    {...register("quinta")}
                  />
                </div>

                {/* PARCELA */}

                <div className="manzanas-field-wrapper">
                  <Field
                    label="Parcela"
                    placeholder="Ej. 05"
                    error={errors.parcela?.message}
                    {...register("parcela")}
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
                    label="Calle Par/Nombre 1"
                    placeholder="Ej. Calle 10"
                    error={errors.calle_par_1?.message}
                    {...register("calle_par_1", {
                      required: "Ingresá la calle Par/Nombre 1.",
                      validate: (value) => {
                        if (String(value || "").trim().length > 50) {
                          return "La calle par 1 no puede superar los 50 caracteres.";
                        }
                        return true;
                      },
                    })}
                  />
                </div>
                {/* CALLE PAR 2 */}
                <div className="manzanas-field-wrapper">
                  <Field
                    label="Calle Par/Nombre 2"
                    placeholder="Ej. Calle 12"
                    error={errors.calle_par_2?.message}
                    {...register("calle_par_2", {
                      required: "Ingresá la calle Par/Nombre 2.",
                      validate: (value) => {
                        if (String(value || "").trim().length > 50) {
                          return "La calle par 2 no puede superar los 50 caracteres.";
                        }
                        return true;
                      },
                    })}
                  />
                </div>
                {/* CALLE IMPAR 1 */}
                <div className="manzanas-field-wrapper">
                  <Field
                    label="Calle Impar/Nombre 1"
                    placeholder="Ej. Calle 07"
                    error={errors.calle_impar_1?.message}
                    {...register("calle_impar_1", {
                      required: "Ingresá la calle Impar/Nombre 1.",
                      validate: (value) => {
                        if (String(value || "").trim().length > 50) {
                          return "La calle impar 1 no puede superar los 50 caracteres.";
                        }
                        return true;
                      },
                    })}
                  />
                </div>
                {/* CALLE IMPAR 2 */}
                <div className="manzanas-field-wrapper">
                  <Field
                    label="Calle Impar/Nombre 2"
                    placeholder="Ej. Calle 09"
                    error={errors.calle_impar_2?.message}
                    {...register("calle_impar_2", {
                      required: "Ingresá la calle Impar/Nombre 2.",
                      validate: (value) => {
                        if (String(value || "").trim().length > 50) {
                          return "La calle impar 2 no puede superar los 50 caracteres.";
                        }
                        return true;
                      },
                    })}
                  />
                </div>{" "}
              </div>
            </section>

            {/* =================================================
                BOTONES
            ================================================= */}

            {saveError && (
              <p className="field-error" style={{ marginTop: "0.25rem" }}>
                {saveError}
              </p>
            )}

            <div className="manzanas-form-actions">
              <Button type="button" variant="outline" onClick={closeModal}>
                Cancelar
              </Button>

              <Button
                type="submit"
                disabled={isSubmitting || loteos.length === 0}
              >
                {isSubmitting
                  ? "Guardando..."
                  : editing
                    ? "Guardar cambios"
                    : "Generar Manzana"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <Modal
          title="Eliminar manzana"
          onClose={() => (deleting ? null : setDeleteTarget(null))}
        >
          <div className="manzanas-delete-modal">
            <p>
              ¿Seguro que querés eliminar la{" "}
              <strong>"{deleteTarget.name}"</strong> del loteo{" "}
              <strong>{deleteTarget.loteo}</strong>?
            </p>
            <p className="manzanas-delete-modal-hint">
              Esta acción no se puede deshacer.
            </p>

            {deleteError && (
              <p className="field-error" style={{ marginTop: "0.5rem" }}>
                {deleteError}
              </p>
            )}

            <div className="manzanas-form-actions">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Cancelar
              </Button>

              <Button
                type="button"
                variant="danger"
                onClick={confirmDelete}
                disabled={deleting}
              >
                {deleting ? "Eliminando..." : "Eliminar"}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default Manzanas;
