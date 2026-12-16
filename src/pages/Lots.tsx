// @ts-nocheck

import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { Eye, Pencil, Plus, Search, Trash2 } from "lucide-react";

import Button from "../components/Button.tsx";
import Field from "../components/Field.tsx";
import SelectField from "../components/SelectField.tsx";
import Modal from "../components/Modal.tsx";
import LoteDetalleModal from "../components/LoteDetalleModal.tsx";
import PageHeading from "../components/PageHeading.tsx";
import Status from "../components/Status.tsx";
import * as api from "../lib/api.ts";

import "./Lots.css";

const SERVICES = ["Red eléctrica", "Gas Natural", "Cloacas", "Agua Corriente"];

const STATUSES = ["Disponible", "Reservado"];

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

const esVendido = (lot) => normalize(lot?.status) === "vendido";

const propietarioDe = (lot) =>
  String(lot?.comprador ?? "").trim() || "Sin datos";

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

    esquina: false,

    parcela: "",

    status: "Disponible",

    services: [],
  };
};

// Formatea un importe como moneda USD (dólares). Devuelve "" si no hay valor.
const fmtMoney = (value) => {
  if (value == null || value === "" || Number(value) <= 0) return "";
  const n = Number(value);
  if (!Number.isFinite(n)) return "";
  try {
    return n.toLocaleString("es-AR", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    });
  } catch {
    return `$${n}`;
  }
};

// Arma la lista de planes de un lote para mostrar en las tarjetas.
// El precio de cada plan se CALCULA a partir del precio de contado y el
// porcentaje de interés cargado:  total = contado * (1 + interes/100).
// Si un plan no tiene interés cargado, se muestra "No informado".
const buildPlanes = (lot) => {
  const contado = Number(lot.precioContado ?? lot.precioNumber ?? 0);

  const totalConInteres = (interes) => {
    if (contado <= 0) return null;
    if (interes == null || interes === "") return null;
    const i = Number(interes);
    if (!Number.isFinite(i) || i < 0) return null;
    return Math.round(contado * (1 + i / 100));
  };

  const linea = (label, cuotas, interes) => {
    const total = totalConInteres(interes);
    if (total == null) {
      return { label, valor: "No informado" };
    }
    const i = Number(interes);
    const interesTxt = i > 0 ? `interés ${i}%` : "sin interés";
    if (cuotas > 0) {
      const cuotaMonto = Math.round(total / cuotas);
      return {
        label,
        valor: `${fmtMoney(total)} — ${cuotas} cuotas de ${fmtMoney(cuotaMonto)} (${interesTxt})`,
      };
    }
    return { label, valor: `${fmtMoney(total)} (${interesTxt})` };
  };

  const items = [
    {
      label: "Precio contado",
      valor: contado > 0 ? fmtMoney(contado) : "No informado",
    },
    linea("Plan 24 cuotas", 24, lot.interes24),
    linea("Plan 24 cuotas + cancelación", 24, lot.interes24Cancelacion),
    linea("Plan 60 cuotas", 60, lot.interes60),
    linea("Plan 120 cuotas", 120, lot.interes120),
  ];
  if (String(lot.planOtroNombre || "").trim()) {
    items.push(linea(String(lot.planOtroNombre).trim(), 0, lot.interesOtro));
  }
  return items;
};

function Lots({
  lots = [],
  manzanas = [],
  loteos = [],
  selectedLoteo = "",
  servicios = [],
  onCreateLote,
  onUpdateLote,
  onDeleteLote,
  canCreate = true,
}) {
  /*
   * -------------------------------------------------------
   * ESTADOS DEL LISTADO
   * -------------------------------------------------------
   */

  const [query, setQuery] = useState("");

  const [filterLoteo, setFilterLoteo] = useState(selectedLoteo || "");

  useEffect(() => {
    setFilterLoteo(selectedLoteo || "");
    setFilterBlock("");
  }, [selectedLoteo]);

  const [filterBlock, setFilterBlock] = useState("");

  const [filterStatus, setFilterStatus] = useState("");

  const [saveError, setSaveError] = useState("");

  const [deleteError, setDeleteError] = useState("");

  /*
   * -------------------------------------------------------
   * ESTADOS DEL MODAL
   * -------------------------------------------------------
   */

  const [open, setOpen] = useState(false);

  const [edit, setEdit] = useState(null);

  // Lote marcado para eliminar (muestra el modal de confirmacion)
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Lote seleccionado para ver el detalle (mismo modal que el Resumen general)
  const [loteDetalle, setLoteDetalle] = useState(null);

  // Planes de pago cargados en la base (contado / 24 / 60 / 120 / etc.).
  const [planes, setPlanes] = useState([]);
  useEffect(() => {
    let cancel = false;
    (async () => {
      try {
        const data = await api.getPlanes();
        if (!cancel) setPlanes((data || []).map(api.mapPlan));
      } catch {
        if (!cancel) setPlanes([]);
      }
    })();
    return () => {
      cancel = true;
    };
  }, []);

  // Manzana del lote abierto en el detalle (para mostrar sus datos).
  const manzanaDelLote = useMemo(() => {
    if (!loteDetalle) return null;
    return (
      manzanas.find(
        (m) =>
          belongsToLoteo(m, loteDetalle.loteo) &&
          normalize(getBlockName(m.name)) ===
            normalize(getBlockName(loteDetalle.block)),
      ) || null
    );
  }, [loteDetalle, manzanas]);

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
    formState: { errors, isSubmitting, isValid },
  } = useForm({
    defaultValues: getDefaultValues(loteos, manzanas),
    mode: "onChange",
  });

  const loteoSeleccionado = watch("loteo");

  const blockSeleccionado = watch("block");

  const largo = watch("largo");

  const ancho = watch("ancho");

  const statusSeleccionado = watch("status");

  const esquinaSeleccionada = watch("esquina");

  const precioValor = watch("price") ?? "";

  const handlePriceChange = (event) => {
    const soloDigitos = String(event?.target?.value ?? "")
      .replace(/\D/g, "")
      .slice(0, 12);

    setValue("price", soloDigitos, {
      shouldValidate: true,
      shouldDirty: true,
    });

    if (Number(soloDigitos) > 0) {
      clearErrors("price");
    }
  };

  const handlePriceBlur = () => {
    const actual = String(watch("price") ?? "").replace(/\D/g, "");

    if (!actual || Number(actual) <= 0) {
      setError("price", {
        type: "manual",
        message: "Ingresá un valor numérico mayor a 0.",
      });
      return;
    }

    setValue("price", actual, { shouldValidate: true });
  };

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
   * CALLES DE LA MANZANA SELECCIONADA (para los selects)
   * ---------------------------------------------------------
   */

  const opcionesCalles = useMemo(() => {
    const manzana = manzanasDelLoteo.find(
      (m) => normalize(getBlockName(m?.name)) === normalize(blockSeleccionado),
    );
    if (!manzana) return [];
    const calles = [
      manzana.calle_par_1,
      manzana.calle_par_2,
      manzana.calle_impar_1,
      manzana.calle_impar_2,
    ]
      .map((c) => String(c ?? "").trim())
      .filter(Boolean);
    // Quitar duplicados conservando el orden
    const unicas = [];
    for (const c of calles) {
      if (!unicas.some((x) => normalize(x) === normalize(c))) unicas.push(c);
    }
    return unicas;
  }, [manzanasDelLoteo, blockSeleccionado]);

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
   * MANZANAS DISPONIBLES PARA EL FILTRO
   * Se obtienen de manzanas, no de lots.
   */

  const filterManzanas = useMemo(() => {
    if (!filterLoteo) return [];

    const resultado = [];

    manzanas
      .filter((manzana) => belongsToLoteo(manzana, filterLoteo))
      .forEach((manzana) => {
        const block = getBlockName(manzana.name);

        if (!block) return;

        const existe = resultado.some(
          (item) => normalize(item) === normalize(block),
        );

        if (!existe) resultado.push(block);
      });

    return resultado.sort((a, b) =>
      a.localeCompare(b, "es", {
        numeric: true,
        sensitivity: "base",
      }),
    );
  }, [manzanas, filterLoteo]);

  /*
   * ---------------------------------------------------------
   * FILTRAR Y ORDENAR LOTES
   * ---------------------------------------------------------
   */

  const filtered = useMemo(() => {
    const search = normalize(query);

    return lots
      .filter((lot) => {
        const matchesSelectedLoteo =
          !selectedLoteo || normalize(lot.loteo) === normalize(selectedLoteo);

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

        return (
          matchesSelectedLoteo &&
          matchesQuery &&
          matchesLoteo &&
          matchesBlock &&
          matchesStatus
        );
      })
      .sort((a, b) => {
        const blockCompare = normalize(getBlockName(a.block)).localeCompare(
          normalize(getBlockName(b.block)),
          "es",
          { numeric: true, sensitivity: "base" },
        );

        if (blockCompare !== 0) return blockCompare;

        return normalize(a.id).localeCompare(normalize(b.id), "es", {
          numeric: true,
          sensitivity: "base",
        });
      });
  }, [lots, query, filterLoteo, filterBlock, filterStatus, selectedLoteo]);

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

  const disponiblesCount = filtered.filter(
    (lot) => normalize(lot.status) === "disponible",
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

    // Priorizar los filtros seleccionados.
    const defaults = getDefaultValues(loteos, manzanas);

    const loteoInicial = filterLoteo || selectedLoteo || defaults.loteo;

    // Obtener las manzanas del loteo seleccionado.
    const manzanasDisponibles = manzanas.filter((manzana) =>
      belongsToLoteo(manzana, loteoInicial),
    );

    const opciones = manzanasDisponibles
      .map((manzana) => getBlockName(manzana.name))
      .filter(Boolean);

    // Si hay una manzana seleccionada en el filtro,
    // conservarla. De lo contrario, seleccionar la primera.
    const manzanaFiltroExiste = opciones.some(
      (opcion) => normalize(opcion) === normalize(filterBlock),
    );

    const blockInicial = manzanaFiltroExiste ? filterBlock : opciones[0] || "";

    reset({
      ...defaults,
      loteo: loteoInicial,
      block: blockInicial,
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

    reset({
      loteo: lot.loteo || "",
      block: getBlockName(lot.block || ""),
      largo: lot.largo || "",
      ancho: lot.ancho || "",
      id: lot.id || "",
      price:
        lot.precioNumber != null && String(lot.precioNumber).trim() !== ""
          ? String(lot.precioNumber)
          : String(api.parsePrice(lot.price) || ""),
      direccion: lot.direccion || "",
      entre_calle_1: lot.entre_calle_1 || "",
      entre_calle_2: lot.entre_calle_2 || "",
      esquina: !String(lot.entre_calle_2 || "").trim(),
      parcela: lot.parcela || "",
      status: lot.status || "Disponible",
      services: Array.isArray(lot.serviciosIds)
        ? lot.serviciosIds.map((id) => String(id))
        : [],
    });

    setOpen(true);
  };

  /*
   * ---------------------------------------------------------
   * ELIMINAR (contra el backend)
   * ---------------------------------------------------------
   */

  const handleDelete = (lot) => {
    setDeleteError("");
    setDeleteTarget(lot);
  };

  // Confirmar la eliminacion desde el modal
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      setDeleteError("");
      await onDeleteLote(deleteTarget._id);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(
        err?.message || "No se pudo eliminar el lote. Intentá de nuevo.",
      );
    } finally {
      setDeleting(false);
    }
  };

  /*
   * ---------------------------------------------------------
   * GUARDAR
   * ---------------------------------------------------------
   */

  const onSubmit = async (data) => {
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
        message: "El frente debe ser mayor a 0 (no se permiten valores negativos ni cero).",
      });

      return;
    }

    if (!Number.isFinite(anchoNumber) || anchoNumber <= 0) {
      setError("ancho", {
        type: "manual",
        message: "El fondo debe ser mayor a 0 (no se permiten valores negativos ni cero).",
      });

      return;
    }

    const area = largoNumber * anchoNumber;

    const price = String(data.price || "").replace(/\D/g, "");

    if (!price || Number(price) <= 0) {
      setError("price", {
        type: "manual",
        message: "Ingresá un valor numérico mayor a 0.",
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

    const esEsquina = Boolean(data.esquina);

    const entreCalle2 = esEsquina
      ? ""
      : String(data.entre_calle_2 || "").trim();

    if (!entreCalle1) {
      setError("entre_calle_1", {
        type: "manual",
        message: "Ingresá la primera calle entre las que se encuentra.",
      });

      return;
    }

    if (!esEsquina && !entreCalle2) {
      setError("entre_calle_2", {
        type: "manual",
        message: "Ingresá la segunda calle entre las que se encuentra.",
      });

      return;
    }

    // El estado siempre arranca en "Disponible" para lotes nuevos.
    // Al editar se conserva el estado actual del lote.
    const status = edit
      ? String(edit.status || "Disponible").trim()
      : "Disponible";

    const serviciosIds = (Array.isArray(data.services) ? data.services : [])
      .map((v) => Number(v))
      .filter((v) => Number.isFinite(v) && v > 0);

    const parcela = String(data.parcela || "").trim();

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
      parcela,
      serviciosIds,
    };

    try {
      setSaveError("");
      if (!edit) {
        await onCreateLote(next);
      } else {
        await onUpdateLote(edit._id, next);
      }
      closeModal();
    } catch (err) {
      setSaveError(
        err?.message || "No se pudo guardar el lote. Intent\u00e1 de nuevo.",
      );
    }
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
        title={selectedLoteo ? `Lotes del Loteo ${selectedLoteo}` : "Lotes"}
        description="Consultá el estado y la información comercial de cada lote."
        action={
          canCreate ? (
            <Button type="button" onClick={openCreateModal}>
              <Plus className="lots-element-1" />
              Crear lote
            </Button>
          ) : null
        }
      />

      <div className="lots-element-2">
        {deleteError && (
          <p className="field-error" style={{ marginBottom: "0.75rem" }}>
            {deleteError}
          </p>
        )}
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
              <option value="Disponible">Disponibles</option>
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
            {disponiblesCount > 0 && (
              <span className="lots-element-8">
                {disponiblesCount} Disponibles
              </span>
            )}

            {reservadosCount > 0 && (
              <span className="lots-element-9">
                {reservadosCount} Reservados
              </span>
            )}

            {vendidosCount > 0 && (
              <span className="lots-element-44">{vendidosCount} Vendidos</span>
            )}
          </div>
        </div>

        {/* =================================================
            TARJETAS MOBILE
        ================================================= */}

        <div className="lots-mobile-list">
          {filtered.map((lot) => (
            <div
              key={`${lot.loteo}-${lot.block}-${lot.id}`}
              className="lots-element-11 lots-card-clickable"
              role="button"
              tabIndex={0}
              onClick={() => setLoteDetalle(lot)}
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

                {esVendido(lot) && (
                  <span>
                    <strong className="lots-element-17">
                      {propietarioDe(lot)}
                    </strong>

                    <span className="lots-element-18">
                      Propietario
                      {lot.compradorDni ? ` · DNI ${lot.compradorDni}` : ""}
                    </span>
                  </span>
                )}

                <span>
                  <strong className="lots-element-15">{lot.direccion}</strong>

                  <span className="lots-element-16">Ubicación</span>
                </span>
              </div>

              <div className="lots-element-23">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLoteDetalle(lot);
                  }}
                >
                  <Eye className="lots-element-24" />
                  Ver
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    startEdit(lot);
                  }}
                >
                  <Pencil className="lots-element-24" />
                  Editar
                </Button>

                <Button
                  type="button"
                  variant="danger"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(lot);
                  }}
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
                  "Propietario",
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
                  className="lots-element-31 lots-row-clickable"
                  onClick={() => setLoteDetalle(lot)}
                >
                  <td className="lots-element-32">{lot.id}</td>

                  <td className="lots-element-33">{lot.loteo}</td>

                  <td className="lots-element-33">{lot.block}</td>

                  <td className="lots-element-34">{lot.area}</td>

                  <td className="lots-element-35">{lot.price}</td>

                  <td className="lots-element-36">
                    <Status value={lot.status} />
                  </td>

                  <td className="lots-element-33">
                    {esVendido(lot) ? (
                      <>
                        <span>{propietarioDe(lot)}</span>
                        {lot.compradorDni ? (
                          <span className="lots-owner-dni">
                            DNI {lot.compradorDni}
                          </span>
                        ) : null}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>

                  <td className="lots-element-37">{lot.service}</td>

                  <td className="lots-element-38">
                    <div className="lots-element-39">
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          setLoteDetalle(lot);
                        }}
                        className="lots-element-40"
                        aria-label={`Ver ${lot.id}`}
                      >
                        <Eye className="lots-element-41" />
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          startEdit(lot);
                        }}
                        className="lots-element-40"
                        aria-label={`Modificar ${lot.id}`}
                      >
                        <Pencil className="lots-element-41" />
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(lot);
                        }}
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

                      onChange: (event) => {
                        // Fuerza mayúsculas y no permite puntos.
                        const limpio = String(event?.target?.value ?? "")
                          .toUpperCase()
                          .replace(/\./g, "");
                        setValue("id", limpio, { shouldValidate: false });
                      },

                      validate: (value) => {
                        const id = String(value || "").trim();

                        if (!id) {
                          return "Ingresá el nombre o número del lote.";
                        }

                        if (id.includes(".")) {
                          return "El nombre del lote no puede tener puntos.";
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

                <div className="lots-field-wrapper">
                  <Field
                    label="Parcela"
                    placeholder="Ej. 12"
                    error={errors.parcela?.message}
                    {...register("parcela")}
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
                  <SelectField
                    label="Calle principal *"
                    options={opcionesCalles}
                    value={watch("direccion") || ""}
                    placeholder={
                      opcionesCalles.length > 0
                        ? "Seleccioná una calle"
                        : "Primero seleccioná una manzana con calles"
                    }
                    disabled={opcionesCalles.length === 0}
                    onChange={(event) => {
                      setValue(
                        "direccion",
                        String(event?.target?.value ?? "").trim(),
                        { shouldValidate: true, shouldDirty: true },
                      );
                      clearErrors("direccion");
                    }}
                  />
                  {errors.direccion && (
                    <span className="field-error">
                      {errors.direccion.message}
                    </span>
                  )}
                </div>

                <div className="lots-field-wrapper">
                  <SelectField
                    label="Entre calle 1 *"
                    options={opcionesCalles}
                    value={watch("entre_calle_1") || ""}
                    placeholder={
                      opcionesCalles.length > 0
                        ? "Seleccioná una calle"
                        : "Primero seleccioná una manzana con calles"
                    }
                    disabled={opcionesCalles.length === 0}
                    onChange={(event) => {
                      setValue(
                        "entre_calle_1",
                        String(event?.target?.value ?? "").trim(),
                        { shouldValidate: true, shouldDirty: true },
                      );
                      clearErrors("entre_calle_1");
                    }}
                  />
                  {errors.entre_calle_1 && (
                    <span className="field-error">
                      {errors.entre_calle_1.message}
                    </span>
                  )}
                </div>

                <div className="lots-field-wrapper">
                  <SelectField
                    label="Entre calle 2"
                    options={opcionesCalles}
                    value={
                      esquinaSeleccionada ? "" : watch("entre_calle_2") || ""
                    }
                    placeholder={
                      esquinaSeleccionada
                        ? "El lote es esquina"
                        : opcionesCalles.length > 0
                          ? "Seleccioná una calle"
                          : "Primero seleccioná una manzana con calles"
                    }
                    disabled={
                      esquinaSeleccionada || opcionesCalles.length === 0
                    }
                    onChange={(event) => {
                      setValue(
                        "entre_calle_2",
                        String(event?.target?.value ?? "").trim(),
                        { shouldValidate: true, shouldDirty: true },
                      );
                      clearErrors("entre_calle_2");
                    }}
                  />
                  {errors.entre_calle_2 && (
                    <span className="field-error">
                      {errors.entre_calle_2.message}
                    </span>
                  )}
                </div>

                <div className="lots-field-wrapper">
                  <label className="lots-element-46">
                    <input
                      type="checkbox"
                      checked={Boolean(esquinaSeleccionada)}
                      onChange={(event) => {
                        const checked = event.target.checked;
                        setValue("esquina", checked, { shouldDirty: true });
                        if (checked) {
                          setValue("entre_calle_2", "", {
                            shouldValidate: true,
                          });
                          clearErrors("entre_calle_2");
                        }
                      }}
                    />
                    Es lote de esquina (no lleva segunda calle)
                  </label>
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
                    label="Frente *"
                    type="number"
                    min="0.01"
                    step="0.01"
                    error={errors.largo?.message}
                    {...register("largo", {
                      required: "Ingresá el frente del lote.",
                      valueAsNumber: true,
                      validate: (value) =>
                        Number.isFinite(value) && value > 0
                          ? true
                          : "El frente debe ser mayor a 0.",
                    })}
                  />
                </div>

                <div className="lots-field-wrapper">
                  <Field
                    label="Fondo *"
                    type="number"
                    min="0.01"
                    step="0.01"
                    error={errors.ancho?.message}
                    {...register("ancho", {
                      required: "Ingresá el fondo del lote.",
                      valueAsNumber: true,
                      validate: (value) =>
                        Number.isFinite(value) && value > 0
                          ? true
                          : "El fondo debe ser mayor a 0.",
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
                    label="Valor del lote (USD) *"
                    placeholder="Ej. 18000"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    error={errors.price?.message}
                    value={precioValor}
                    onChange={handlePriceChange}
                    onBlur={handlePriceBlur}
                  />
                </div>
              </div>
            </section>

            <section className="lots-form-section">
              <div className="lots-form-section-header">
                <h3 className="lots-form-section-title">Servicios</h3>

                <p className="lots-form-section-description">
                  Seleccioná los servicios disponibles en el lote.
                </p>
              </div>

              <div className="lots-form-grid">
                <div className="lots-element-45">
                  <span>Servicios disponibles</span>

                  {servicios.length === 0 && (
                    <p className="lots-form-section-description">
                      No hay servicios cargados en el sistema.
                    </p>
                  )}

                  {servicios.map((servicio) => (
                    <label key={servicio.id} className="lots-element-46">
                      <input
                        type="checkbox"
                        value={String(servicio.id)}
                        {...register("services")}
                      />

                      {servicio.nombre}
                    </label>
                  ))}
                </div>
              </div>
            </section>

            {saveError && (
              <p className="field-error" style={{ marginTop: "0.25rem" }}>
                {saveError}
              </p>
            )}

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

      {/* ===================================================
          MODAL DE CONFIRMACION DE ELIMINACION
      =================================================== */}

      {deleteTarget && (
        <Modal
          title="Eliminar lote"
          onClose={() => (deleting ? null : setDeleteTarget(null))}
        >
          <div className="lots-delete-modal">
            <p>
              ¿Seguro que querés eliminar el lote{" "}
              <strong>"{deleteTarget.id}"</strong>?
            </p>
            <p className="lots-delete-modal-hint">
              Esta acción no se puede deshacer.
            </p>

            {deleteError && (
              <p className="field-error" style={{ marginTop: "0.5rem" }}>
                {deleteError}
              </p>
            )}

            <div className="lots-form-actions">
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

      {/* ===================================================
          MODAL DE DETALLE DEL LOTE (mismo del Resumen general)
      =================================================== */}

      {loteDetalle && (
        <LoteDetalleModal
          lote={loteDetalle}
          planes={planes}
          manzana={manzanaDelLote}
          loteoName={loteDetalle.loteo}
          onClose={() => setLoteDetalle(null)}
        />
      )}
    </div>
  );
}

export default Lots;
