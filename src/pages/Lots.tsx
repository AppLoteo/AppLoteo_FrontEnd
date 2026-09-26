// @ts-nocheck

import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";

import Button from "../components/Button.tsx";
import Field from "../components/Field.tsx";
import SelectField from "../components/SelectField.tsx";
import Modal from "../components/Modal.tsx";
import PageHeading from "../components/PageHeading.tsx";
import Status from "../components/Status.tsx";

import "./Lots.css";

const SERVICES = ["Red eléctrica", "Gas Natural", "Cloacas", "Agua Corriente"];

const STATUSES = ["Libre", "Reservado"];

/*
 * ---------------------------------------------------------
 * HELPERS
 * ---------------------------------------------------------
 */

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

/*
 * ---------------------------------------------------------
 * DEFAULT VALUES
 * ---------------------------------------------------------
 */

const getDefaultValues = (loteos = [], manzanas = []) => {
  const loteo = loteos.length > 0 ? loteos[0] : "";

  const manzanasDelLoteo = manzanas.filter((manzana) =>
    belongsToLoteo(manzana, loteo),
  );

  const block =
    manzanasDelLoteo.length > 0 ? getBlockName(manzanasDelLoteo[0].name) : "";

  return {
    loteo,
    block,

    largo: "",
    ancho: "",

    id: "",

    price: "",

    direccion: "",
    entre_calle_1: "",
    entre_calle_2: "",

    status: "Libre",

    services: [],
  };
};

function Lots({ lots = [], setLots, manzanas = [], loteos = [] }) {
  /*
   * -------------------------------------------------------
   * ESTADOS DEL LISTADO
   * -------------------------------------------------------
   */

  const [query, setQuery] = useState("");

  const [filterLoteo, setFilterLoteo] = useState("");

  const [filterBlock, setFilterBlock] = useState("");

  const [filterStatus, setFilterStatus] = useState("");

  /*
   * -------------------------------------------------------
   * ESTADOS DEL MODAL
   * -------------------------------------------------------
   */

  const [open, setOpen] = useState(false);

  const [edit, setEdit] = useState(null);

  /*
   * -------------------------------------------------------
   * FORMULARIO
   * -------------------------------------------------------
   */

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
    defaultValues: getDefaultValues(loteos, manzanas),
    mode: "onBlur",
  });

  const loteoSeleccionado = watch("loteo");

  const blockSeleccionado = watch("block");

  const largo = watch("largo");

  const ancho = watch("ancho");

  const statusSeleccionado = watch("status");

  /*
   * ---------------------------------------------------------
   * LOTEO ACTUAL DEL FORMULARIO
   * ---------------------------------------------------------
   */

  const loteoActual = String(loteoSeleccionado ?? "").trim();

  /*
   * ---------------------------------------------------------
   * MANZANAS DEL LOTEO DEL FORMULARIO
   * ---------------------------------------------------------
   */

  const manzanasDelLoteo = useMemo(() => {
    if (!loteoActual) {
      return [];
    }

    return manzanas.filter((manzana) => belongsToLoteo(manzana, loteoActual));
  }, [manzanas, loteoActual]);

  /*
   * ---------------------------------------------------------
   * OPCIONES DE MANZANAS DEL FORMULARIO
   * ---------------------------------------------------------
   */

  const opcionesManzanas = useMemo(() => {
    const resultado = [];

    for (const manzana of manzanasDelLoteo) {
      const block = getBlockName(manzana?.name);

      if (!block) {
        continue;
      }

      const existe = resultado.some(
        (item) => normalize(item) === normalize(block),
      );

      if (!existe) {
        resultado.push(block);
      }
    }

    return resultado;
  }, [manzanasDelLoteo]);

  /*
   * ---------------------------------------------------------
   * SINCRONIZAR MANZANA DEL FORMULARIO
   * ---------------------------------------------------------
   */

  useEffect(() => {
    if (!open) {
      return;
    }

    if (!loteoActual) {
      setValue("block", "", {
        shouldValidate: true,
        shouldDirty: true,
      });

      return;
    }

    if (opcionesManzanas.length === 0) {
      setValue("block", "", {
        shouldValidate: true,
        shouldDirty: true,
      });

      return;
    }

    const blockExiste = opcionesManzanas.some(
      (opcion) => normalize(opcion) === normalize(blockSeleccionado),
    );

    if (!blockExiste) {
      setValue("block", opcionesManzanas[0], {
        shouldValidate: true,
        shouldDirty: true,
      });

      clearErrors("block");
    }
  }, [
    open,
    loteoActual,
    opcionesManzanas,
    blockSeleccionado,
    setValue,
    clearErrors,
  ]);

  /*
   * ---------------------------------------------------------
   * ACTUALIZAR FORMULARIO CUANDO CAMBIAN LOS DATOS PADRE
   * ---------------------------------------------------------
   */

  useEffect(() => {
    if (!open) {
      reset(getDefaultValues(loteos, manzanas));
    }
  }, [loteos, manzanas, open, reset]);

  /*
   * ---------------------------------------------------------
   * MANZANAS DISPONIBLES PARA EL FILTRO
   * ---------------------------------------------------------
   */

  const filterManzanas = useMemo(() => {
    if (!filterLoteo) {
      return [];
    }

    const resultado = [];

    lots
      .filter((lot) => normalize(lot.loteo) === normalize(filterLoteo))
      .forEach((lot) => {
        const block = getBlockName(lot.block);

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
  }, [lots, filterLoteo]);

  /*
   * ---------------------------------------------------------
   * FILTRAR Y ORDENAR LOTES
   * ---------------------------------------------------------
   */

  const filtered = useMemo(() => {
    const search = normalize(query);

    const resultado = lots.filter((lot) => {
      const searchableText = normalize(
        `${lot.id ?? ""} ${lot.block ?? ""} ${lot.status ?? ""} ${
          lot.loteo ?? ""
        } ${lot.direccion ?? ""}`,
      );

      const matchesQuery = !search || searchableText.includes(search);

      const matchesLoteo =
        !filterLoteo || normalize(lot.loteo) === normalize(filterLoteo);

      const matchesBlock =
        !filterBlock ||
        normalize(getBlockName(lot.block)) === normalize(filterBlock);

      const matchesStatus =
        !filterStatus || normalize(lot.status) === normalize(filterStatus);

      return matchesQuery && matchesLoteo && matchesBlock && matchesStatus;
    });

    return resultado.sort((a, b) => {
      // -----------------------------------------------
      // 1. ORDENAR POR LOTEO
      // -----------------------------------------------

      const loteoA = normalize(a.loteo);
      const loteoB = normalize(b.loteo);

      const loteoCompare = loteoA.localeCompare(loteoB, "es", {
        numeric: true,
        sensitivity: "base",
      });

      if (loteoCompare !== 0) {
        return loteoCompare;
      }

      // -----------------------------------------------
      // 2. ORDENAR POR MANZANA A → Z
      // -----------------------------------------------

      const blockA = normalize(getBlockName(a.block));
      const blockB = normalize(getBlockName(b.block));

      const blockCompare = blockA.localeCompare(blockB, "es", {
        numeric: true,
        sensitivity: "base",
      });

      if (blockCompare !== 0) {
        return blockCompare;
      }

      // -----------------------------------------------
      // 3. DENTRO DE LA MISMA MANZANA,
      //    ORDENAR POR NÚMERO / ID DEL LOTE
      // -----------------------------------------------

      const idA = normalize(a.id);
      const idB = normalize(b.id);

      return idA.localeCompare(idB, "es", {
        numeric: true,
        sensitivity: "base",
      });
    });
  }, [lots, query, filterLoteo, filterBlock, filterStatus]);

  /*
   * ---------------------------------------------------------
   * LIMPIAR FILTROS
   * ---------------------------------------------------------
   */

  const clearFilters = () => {
    setQuery("");
    setFilterLoteo("");
    setFilterBlock("");
    setFilterStatus("");
  };

  /*
   * ---------------------------------------------------------
   * CAMBIAR LOTEO DEL FILTRO
   * ---------------------------------------------------------
   */

  const handleFilterLoteoChange = (value) => {
    setFilterLoteo(value);
    setFilterBlock("");
  };

  /*
   * ---------------------------------------------------------
   * CONTADORES
   * ---------------------------------------------------------
   */

  const libresCount = filtered.filter(
    (lot) => normalize(lot.status) === "libre",
  ).length;

  const reservadosCount = filtered.filter(
    (lot) => normalize(lot.status) === "reservado",
  ).length;

  const vendidosCount = filtered.filter(
    (lot) => normalize(lot.status) === "vendido",
  ).length;

  /*
   * ---------------------------------------------------------
   * COMPROBAR ID EXISTENTE
   * ---------------------------------------------------------
   */

  const isLotIdTaken = (id, loteo, block, currentLot = null) => {
    const normalizedId = normalize(id);

    const normalizedLoteo = normalize(loteo);

    const normalizedBlock = normalize(block);

    return lots.some((lot) => {
      if (
        currentLot &&
        normalize(lot.id) === normalize(currentLot.id) &&
        normalize(lot.loteo) === normalize(currentLot.loteo) &&
        normalize(lot.block) === normalize(currentLot.block)
      ) {
        return false;
      }

      return (
        normalize(lot.id) === normalizedId &&
        normalize(lot.loteo) === normalizedLoteo &&
        normalize(lot.block) === normalizedBlock
      );
    });
  };

  /*
   * ---------------------------------------------------------
   * ABRIR CREAR
   * ---------------------------------------------------------
   */

  const openCreateModal = () => {
    setEdit(null);

    clearErrors();

    reset(getDefaultValues(loteos, manzanas));

    setOpen(true);
  };

  /*
   * ---------------------------------------------------------
   * CERRAR MODAL
   * ---------------------------------------------------------
   */

  const closeModal = () => {
    setOpen(false);

    setEdit(null);

    clearErrors();

    reset(getDefaultValues(loteos, manzanas));
  };

  /*
   * ---------------------------------------------------------
   * EDITAR
   * ---------------------------------------------------------
   */

  const startEdit = (lot) => {
    setEdit(lot);

    clearErrors();

    const servicios =
      lot.service && lot.service !== "Sin servicios"
        ? lot.service
            .split(",")
            .map((service) => service.trim())
            .filter(Boolean)
        : [];

    reset({
      loteo: lot.loteo || "",
      block: getBlockName(lot.block || ""),
      largo: lot.largo || "",
      ancho: lot.ancho || "",
      id: lot.id || "",
      price: lot.price || "",
      direccion: lot.direccion || "",
      entre_calle_1: lot.entre_calle_1 || "",
      entre_calle_2: lot.entre_calle_2 || "",
      status: lot.status || "Libre",
      services: servicios,
    });

    setOpen(true);
  };

  /*
   * ---------------------------------------------------------
   * GUARDAR
   * ---------------------------------------------------------
   */

  const onSubmit = (data) => {
    const loteo = String(data.loteo || "").trim();

    const block = getBlockName(data.block || "");

    if (!loteo) {
      setError("loteo", {
        type: "manual",
        message: "Seleccioná un loteo.",
      });

      return;
    }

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
        message: `La manzana ${block} no pertenece al loteo "${loteo}".`,
      });

      return;
    }

    const lotId = String(data.id || "").trim();

    if (!lotId) {
      setError("id", {
        type: "manual",
        message: "Ingresá el nombre o número del lote.",
      });

      return;
    }

    if (isLotIdTaken(lotId, loteo, block, edit)) {
      setError("id", {
        type: "manual",
        message:
          `El lote "${lotId}" ya existe en la ` +
          `manzana ${block} del loteo "${loteo}".`,
      });

      return;
    }

    const largoNumber = Number(data.largo);

    const anchoNumber = Number(data.ancho);

    if (!Number.isFinite(largoNumber) || largoNumber <= 0) {
      setError("largo", {
        type: "manual",
        message: "El largo debe ser mayor a 0.",
      });

      return;
    }

    if (!Number.isFinite(anchoNumber) || anchoNumber <= 0) {
      setError("ancho", {
        type: "manual",
        message: "El ancho debe ser mayor a 0.",
      });

      return;
    }

    const area = largoNumber * anchoNumber;

    const price = String(data.price || "").trim();

    if (!price) {
      setError("price", {
        type: "manual",
        message: "Ingresá el valor del lote.",
      });

      return;
    }

    const direccion = String(data.direccion || "").trim();

    if (!direccion) {
      setError("direccion", {
        type: "manual",
        message: "Ingresá la calle principal.",
      });

      return;
    }

    const entreCalle1 = String(data.entre_calle_1 || "").trim();

    const entreCalle2 = String(data.entre_calle_2 || "").trim();

    if (!entreCalle1) {
      setError("entre_calle_1", {
        type: "manual",
        message: "Ingresá la primera calle entre las que se encuentra.",
      });

      return;
    }

    if (!entreCalle2) {
      setError("entre_calle_2", {
        type: "manual",
        message: "Ingresá la segunda calle entre las que se encuentra.",
      });

      return;
    }

    const status = String(data.status || "").trim();

    if (!status) {
      setError("status", {
        type: "manual",
        message: "Seleccioná un estado.",
      });

      return;
    }

    const services = Array.isArray(data.services)
      ? data.services.filter(Boolean)
      : [];

    const next = {
      id: lotId,
      loteo,
      block,
      largo: String(largoNumber),
      ancho: String(anchoNumber),
      area: `${area} m²`,
      price,
      status,
      direccion,
      entre_calle_1: entreCalle1,
      entre_calle_2: entreCalle2,
      service: services.length > 0 ? services.join(", ") : "Sin servicios",
    };

    setLots((items) => {
      if (!edit) {
        return [...items, next];
      }

      return items.map((lot) => {
        const sameLot =
          normalize(lot.id) === normalize(edit.id) &&
          normalize(lot.loteo) === normalize(edit.loteo) &&
          normalize(lot.block) === normalize(edit.block);

        return sameLot ? next : lot;
      });
    });

    closeModal();
  };

  /*
   * ---------------------------------------------------------
   * SUPERFICIE CALCULADA
   * ---------------------------------------------------------
   */

  const areaCalculada = Number(largo || 0) * Number(ancho || 0);

  /*
   * ---------------------------------------------------------
   * RENDER
   * ---------------------------------------------------------
   */

  return (
    <div className="lots-container">
      <PageHeading
        title="Lotes"
        eyebrow="Inventario disponible"
        description="Consultá el estado y la información comercial de cada lote."
        action={
          <Button type="button" onClick={openCreateModal}>
            <Plus className="lots-element-1" />
            Crear lote
          </Button>
        }
      />

      <div className="lots-element-2">
        {/* =================================================
            FILTROS
        ================================================= */}

        <div className="lots-filters">
          <div className="lots-filter-field">
            <label htmlFor="filter-loteo">Loteo</label>

            <select
              id="filter-loteo"
              value={filterLoteo}
              onChange={(e) => handleFilterLoteoChange(e.target.value)}
            >
              <option value="">Todos los loteos</option>

              {loteos.map((loteo) => (
                <option key={loteo} value={loteo}>
                  {loteo}
                </option>
              ))}
            </select>
          </div>

          <div className="lots-filter-field">
            <label htmlFor="filter-block">Manzana</label>

            <select
              id="filter-block"
              value={filterBlock}
              onChange={(e) => setFilterBlock(e.target.value)}
              disabled={!filterLoteo}
            >
              <option value="">
                {filterLoteo
                  ? "Todas las manzanas"
                  : "Primero seleccioná un loteo"}
              </option>

              {filterManzanas.map((manzana) => (
                <option key={manzana} value={manzana}>
                  Manzana {manzana}
                </option>
              ))}
            </select>
          </div>

          <div className="lots-filter-field">
            <label htmlFor="filter-status">Estado</label>

            <select
              id="filter-status"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="">Todos los estados</option>
              <option value="Libre">Libres</option>
              <option value="Reservado">Reservados</option>
              <option value="Vendido">Vendidos</option>
            </select>
          </div>

          <div className="lots-filter-search">
            <label htmlFor="lots-search">Buscar</label>

            <div className="lots-element-4">
              <Search className="lots-element-5" />

              <input
                id="lots-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Lote, manzana o dirección..."
                className="lots-element-6"
              />
            </div>
          </div>

          <button
            type="button"
            className="lots-filter-clear"
            onClick={clearFilters}
          >
            Limpiar filtros
          </button>
        </div>

        {/* =================================================
            RESUMEN
        ================================================= */}

        <div className="lots-element-3">
          <div className="lots-results-info">
            <strong>{filtered.length}</strong>

            <span>
              {filtered.length === 1
                ? " lote encontrado"
                : " lotes encontrados"}
            </span>
          </div>

          <div className="lots-element-7">
            <span className="lots-element-8">{libresCount} Libres</span>

            <span className="lots-element-9">{reservadosCount} Reservados</span>

            <span className="lots-element-44">{vendidosCount} Vendidos</span>
          </div>
        </div>

        {/* =================================================
            TARJETAS MOBILE
        ================================================= */}

        <div className="lots-mobile-list">
          {filtered.map((lot) => (
            <div
              key={`${lot.loteo}-${lot.block}-${lot.id}`}
              className="lots-element-11"
            >
              <div className="lots-element-12">
                <div>
                  <strong className="lots-element-13">Lote {lot.id}</strong>

                  <span className="lots-card-location">
                    {lot.loteo} · Manzana {lot.block}
                  </span>
                </div>

                <Status value={lot.status} />
              </div>

              <div className="lots-element-14">
                <span>
                  <strong className="lots-element-17">{lot.area}</strong>

                  <span className="lots-element-18">Superficie</span>
                </span>

                <span>
                  <strong className="lots-element-19">{lot.price}</strong>

                  <span className="lots-element-20">Valor</span>
                </span>

                <span>
                  <strong className="lots-element-21">{lot.service}</strong>

                  <span className="lots-element-22">Servicios</span>
                </span>

                <span>
                  <strong className="lots-element-15">{lot.direccion}</strong>

                  <span className="lots-element-16">Ubicación</span>
                </span>
              </div>

              <div className="lots-element-23">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => startEdit(lot)}
                >
                  <Pencil className="lots-element-24" />
                  Editar
                </Button>

                <Button
                  type="button"
                  variant="danger"
                  onClick={() =>
                    setLots((items) =>
                      items.filter(
                        (item) =>
                          !(
                            normalize(item.id) === normalize(lot.id) &&
                            normalize(item.loteo) === normalize(lot.loteo) &&
                            normalize(item.block) === normalize(lot.block)
                          ),
                      ),
                    )
                  }
                >
                  <Trash2 className="lots-element-25" />
                  Eliminar
                </Button>
              </div>
            </div>
          ))}

          {filtered.length === 0 && (
            <p className="lots-element-26">
              No se encontraron lotes con los filtros seleccionados.
            </p>
          )}
        </div>

        {/* =================================================
            TABLA DESKTOP
        ================================================= */}

        <div className="lots-element-27">
          <table className="lots-element-28">
            <thead className="lots-element-29">
              <tr>
                {[
                  "Lote",
                  "Loteo",
                  "Manzana",
                  "Superficie",
                  "Valor",
                  "Estado",
                  "Servicios",
                  "Acciones",
                ].map((h) => (
                  <th key={h} className="lots-element-30">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {filtered.map((lot) => (
                <tr
                  key={`${lot.loteo}-${lot.block}-${lot.id}`}
                  className="lots-element-31"
                >
                  <td className="lots-element-32">{lot.id}</td>

                  <td className="lots-element-33">{lot.loteo}</td>

                  <td className="lots-element-33">{lot.block}</td>

                  <td className="lots-element-34">{lot.area}</td>

                  <td className="lots-element-35">{lot.price}</td>

                  <td className="lots-element-36">
                    <Status value={lot.status} />
                  </td>

                  <td className="lots-element-37">{lot.service}</td>

                  <td className="lots-element-38">
                    <div className="lots-element-39">
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => startEdit(lot)}
                        className="lots-element-40"
                        aria-label={`Modificar ${lot.id}`}
                      >
                        <Pencil className="lots-element-41" />
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() =>
                          setLots((items) =>
                            items.filter(
                              (item) =>
                                !(
                                  normalize(item.id) === normalize(lot.id) &&
                                  normalize(item.loteo) ===
                                    normalize(lot.loteo) &&
                                  normalize(item.block) === normalize(lot.block)
                                ),
                            ),
                          )
                        }
                        className="lots-element-42"
                        aria-label={`Eliminar ${lot.id}`}
                      >
                        <Trash2 className="lots-element-43" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filtered.length === 0 && (
            <p className="lots-element-26">
              No se encontraron lotes con los filtros seleccionados.
            </p>
          )}
        </div>
      </div>

      {/* ===================================================
          MODAL
      =================================================== */}

      {open && (
        <Modal
          title={edit ? "Modificar lote" : "Crear lote"}
          onClose={closeModal}
        >
          <form
            className="lots-form"
            onSubmit={handleSubmit(onSubmit)}
            noValidate
          >
            <section className="lots-form-section">
              <div className="lots-form-section-header">
                <h3 className="lots-form-section-title">Ubicación del lote</h3>

                <p className="lots-form-section-description">
                  Seleccioná el loteo y la manzana donde se encuentra el lote.
                </p>
              </div>

              <div className="lots-form-grid">
                <div className="lots-field-wrapper">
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

                      const nuevasManzanas = manzanas.filter((manzana) =>
                        belongsToLoteo(manzana, nuevoLoteo),
                      );

                      const primeraManzana =
                        nuevasManzanas.length > 0
                          ? getBlockName(nuevasManzanas[0].name)
                          : "";

                      setValue("block", primeraManzana, {
                        shouldValidate: true,
                        shouldDirty: true,
                      });

                      clearErrors(["loteo", "block"]);
                    }}
                  />

                  {errors.loteo && (
                    <span className="field-error">{errors.loteo.message}</span>
                  )}
                </div>

                <div className="lots-field-wrapper">
                  <SelectField
                    label="Seleccionar manzana *"
                    options={opcionesManzanas}
                    value={blockSeleccionado || ""}
                    placeholder={
                      loteoSeleccionado
                        ? opcionesManzanas.length > 0
                          ? "Seleccioná una manzana"
                          : "Este loteo no tiene manzanas"
                        : "Primero seleccioná un loteo"
                    }
                    disabled={
                      !loteoSeleccionado || opcionesManzanas.length === 0
                    }
                    onChange={(event) => {
                      const nuevaManzana = getBlockName(
                        event?.target?.value ?? "",
                      );

                      setValue("block", nuevaManzana, {
                        shouldValidate: true,
                        shouldDirty: true,
                      });

                      clearErrors("block");
                    }}
                  />

                  {errors.block && (
                    <span className="field-error">{errors.block.message}</span>
                  )}
                </div>

                <div className="lots-field-wrapper">
                  <Field
                    label="Nombre / número de lote *"
                    placeholder="Ej. A-01"
                    error={errors.id?.message}
                    {...register("id", {
                      required: "Ingresá el nombre o número del lote.",

                      validate: (value) => {
                        const id = String(value || "").trim();

                        if (!id) {
                          return "Ingresá el nombre o número del lote.";
                        }

                        if (
                          isLotIdTaken(
                            id,
                            loteoSeleccionado,
                            blockSeleccionado,
                            edit,
                          )
                        ) {
                          return (
                            `El lote "${id}" ya existe ` +
                            `en la manzana ${blockSeleccionado} ` +
                            `del loteo "${loteoSeleccionado}".`
                          );
                        }

                        return true;
                      },
                    })}
                  />
                </div>
              </div>
            </section>

            <section className="lots-form-section">
              <div className="lots-form-section-header">
                <h3 className="lots-form-section-title">Dirección</h3>

                <p className="lots-form-section-description">
                  Indicá la ubicación exacta del lote.
                </p>
              </div>

              <div className="lots-form-grid">
                <div className="lots-field-wrapper">
                  <Field
                    label="Calle principal *"
                    placeholder="Ej. Av. San Martín"
                    error={errors.direccion?.message}
                    {...register("direccion", {
                      required: "Ingresá la calle principal.",

                      validate: (value) =>
                        String(value || "").trim().length >= 2 ||
                        "Ingresá una calle principal válida.",
                    })}
                  />
                </div>

                <div className="lots-field-wrapper">
                  <Field
                    label="Entre calle 1 *"
                    placeholder="Ej. Calle 10"
                    error={errors.entre_calle_1?.message}
                    {...register("entre_calle_1", {
                      required:
                        "Ingresá la primera calle entre las que se encuentra.",

                      validate: (value) =>
                        String(value || "").trim().length >= 2 ||
                        "Ingresá una calle secundaria válida.",
                    })}
                  />
                </div>

                <div className="lots-field-wrapper">
                  <Field
                    label="Entre calle 2 *"
                    placeholder="Ej. Calle 12"
                    error={errors.entre_calle_2?.message}
                    {...register("entre_calle_2", {
                      required:
                        "Ingresá la segunda calle entre las que se encuentra.",

                      validate: (value) =>
                        String(value || "").trim().length >= 2 ||
                        "Ingresá una calle secundaria válida.",
                    })}
                  />
                </div>
              </div>
            </section>

            <section className="lots-form-section">
              <div className="lots-form-section-header">
                <h3 className="lots-form-section-title">Dimensiones y valor</h3>

                <p className="lots-form-section-description">
                  Completá las medidas y el valor comercial del lote.
                </p>
              </div>

              <div className="lots-form-grid">
                <div className="lots-field-wrapper">
                  <Field
                    label="Largo *"
                    type="number"
                    min="0.01"
                    step="0.01"
                    error={errors.largo?.message}
                    {...register("largo", {
                      required: "Ingresá el largo del lote.",
                      valueAsNumber: true,
                      validate: (value) =>
                        Number.isFinite(value) && value > 0
                          ? true
                          : "El largo debe ser mayor a 0.",
                    })}
                  />
                </div>

                <div className="lots-field-wrapper">
                  <Field
                    label="Ancho *"
                    type="number"
                    min="0.01"
                    step="0.01"
                    error={errors.ancho?.message}
                    {...register("ancho", {
                      required: "Ingresá el ancho del lote.",
                      valueAsNumber: true,
                      validate: (value) =>
                        Number.isFinite(value) && value > 0
                          ? true
                          : "El ancho debe ser mayor a 0.",
                    })}
                  />
                </div>

                <div className="lots-field-wrapper">
                  <Field
                    label="Superficie calculada"
                    value={`${areaCalculada || 0} m²`}
                    readOnly
                  />
                </div>

                <div className="lots-field-wrapper">
                  <Field
                    label="Valor del lote *"
                    placeholder="$0"
                    error={errors.price?.message}
                    {...register("price", {
                      required: "Ingresá el valor del lote.",
                      validate: (value) =>
                        String(value || "").trim().length > 0 ||
                        "Ingresá el valor del lote.",
                    })}
                  />
                </div>
              </div>
            </section>

            <section className="lots-form-section">
              <div className="lots-form-section-header">
                <h3 className="lots-form-section-title">Estado y servicios</h3>

                <p className="lots-form-section-description">
                  Definí el estado inicial y los servicios disponibles en el
                  lote.
                </p>
              </div>

              <div className="lots-form-grid">
                <div className="lots-field-wrapper">
                  <SelectField
                    label="Estado inicial *"
                    options={STATUSES}
                    value={statusSeleccionado || ""}
                    placeholder="Seleccioná un estado"
                    onChange={(event) => {
                      const nuevoEstado = String(
                        event?.target?.value ?? "",
                      ).trim();

                      setValue("status", nuevoEstado, {
                        shouldValidate: true,
                        shouldDirty: true,
                      });

                      clearErrors("status");
                    }}
                  />

                  {errors.status && (
                    <span className="field-error">{errors.status.message}</span>
                  )}
                </div>

                <div className="lots-element-45">
                  <span>Servicios disponibles</span>

                  {SERVICES.map((service) => (
                    <label key={service} className="lots-element-46">
                      <input
                        type="checkbox"
                        value={service}
                        {...register("services")}
                      />

                      {service}
                    </label>
                  ))}
                </div>
              </div>
            </section>

            <div className="lots-form-actions">
              <Button type="button" variant="outline" onClick={closeModal}>
                Cancelar
              </Button>

              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting
                  ? "Guardando..."
                  : edit
                    ? "Guardar cambios"
                    : "Generar Lote"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default Lots;
