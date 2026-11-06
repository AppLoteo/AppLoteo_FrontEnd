// @ts-nocheck
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { Building2, Plus, Pencil, Trash2, MapPin, Search } from "lucide-react";
import Button from "../components/Button.tsx";
import Field from "../components/Field.tsx";
import Modal from "../components/Modal.tsx";
import PageHeading from "../components/PageHeading.tsx";
import "./Loteos.css";

const getDefaultValues = () => ({
  name: "",
  descripcion: "",
  ubicacion: "",
});

const normalize = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase();

// Cuenta los lotes de un loteo por estado (a partir de los datos reales).
const statsDeLoteo = (lots, nombreLoteo) => {
  const propios = lots.filter(
    (lot) => normalize(lot.loteo) === normalize(nombreLoteo),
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

function Loteos({
  loteos = [],
  lots = [],
  onCreateLoteo,
  onUpdateLoteo,
  onDeleteLoteo,
}) {
  const [open, setOpen] = useState(false);

  // Texto del buscador libre de loteos.
  const [query, setQuery] = useState("");
  // null = creando, objeto = editando ese loteo
  const [editing, setEditing] = useState(null);
  const [saveError, setSaveError] = useState("");

  // Loteo marcado para eliminar (muestra el modal de confirmacion)
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: getDefaultValues(),
    mode: "onBlur",
  });

  // Lista de nombres (para validar duplicados)
  const nombres = loteos.map((l) =>
    typeof l === "string" ? l : l?.nombre || "",
  );

  // Loteos visibles segun el buscador (nombre, descripcion o ubicacion).
  const loteosFiltrados = useMemo(() => {
    const search = normalize(query);
    if (!search) return loteos;
    return loteos.filter((loteo) => {
      const obj =
        typeof loteo === "string"
          ? { nombre: loteo, descripcion: "", ubicacion: "" }
          : loteo || {};
      const texto = normalize(
        `${obj.nombre ?? ""} ${obj.descripcion ?? ""} ${obj.ubicacion ?? ""}`,
      );
      return texto.includes(search);
    });
  }, [loteos, query]);

  const openCreateModal = () => {
    setEditing(null);
    setSaveError("");
    reset(getDefaultValues());
    setOpen(true);
  };

  const openEditModal = (loteo) => {
    setEditing(loteo);
    setSaveError("");
    reset({
      name: loteo.nombre || "",
      descripcion: loteo.descripcion || "",
      ubicacion: loteo.ubicacion || "",
    });
    setOpen(true);
  };

  const closeModal = () => {
    setOpen(false);
    setEditing(null);
    setSaveError("");
    reset(getDefaultValues());
  };

  const onSubmit = async (data) => {
    const nombre = data.name.trim();
    const extra = {
      descripcion: data.descripcion?.trim() || null,
      ubicacion: data.ubicacion?.trim() || "",
    };

    try {
      setSaveError("");
      if (editing) {
        await onUpdateLoteo(editing.id, { nombre, ...extra });
      } else {
        await onCreateLoteo(nombre, extra);
      }
      closeModal();
    } catch (err) {
      setSaveError(
        err?.message ||
          (editing
            ? "No se pudo actualizar el loteo. Intentá de nuevo."
            : "No se pudo crear el loteo. Intentá de nuevo."),
      );
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      setDeleteError("");
      await onDeleteLoteo(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(
        err?.message ||
          "No se pudo eliminar el loteo. Puede tener manzanas o lotes asociados.",
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="loteos-container">
      <PageHeading
        title="Loteos"
        description="Consultá y administrá los loteos generados."
        action={
          <Button type="button" onClick={openCreateModal}>
            <Plus className="loteos-element-1" />
            Crear loteo
          </Button>
        }
      />

      {/* BUSCADOR LIBRE DE LOTEOS */}
      <div className="loteos-search">
        <Search className="loteos-search-icon" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar loteo por nombre, descripción o ubicación..."
          className="loteos-search-input"
        />
      </div>

      <div className="loteos-element-2">
        {loteosFiltrados.map((loteo) => {
          const nombre = typeof loteo === "string" ? loteo : loteo?.nombre;
          const obj =
            typeof loteo === "string"
              ? { id: null, nombre: loteo, descripcion: "", ubicacion: "" }
              : loteo;
          const stats = statsDeLoteo(lots, nombre);
          return (
            <div key={nombre} className="loteos-element-3">
              <div className="loteos-card-top">
                <span className="loteos-element-4">
                  <Building2 className="loteos-element-5" />
                </span>
                <div className="loteos-card-actions">
                  <button
                    type="button"
                    className="loteos-icon-btn"
                    aria-label={`Modificar ${nombre}`}
                    title="Modificar"
                    onClick={() => openEditModal(obj)}
                  >
                    <Pencil className="loteos-icon" />
                  </button>
                  <button
                    type="button"
                    className="loteos-icon-btn loteos-icon-btn-danger"
                    aria-label={`Eliminar ${nombre}`}
                    title="Eliminar"
                    onClick={() => {
                      setDeleteError("");
                      setDeleteTarget(obj);
                    }}
                  >
                    <Trash2 className="loteos-icon" />
                  </button>
                </div>
              </div>

              <h2 className="loteos-element-6">{nombre}</h2>

              {obj.descripcion ? (
                <p className="loteos-element-7">{obj.descripcion}</p>
              ) : (
                <p className="loteos-element-7">
                  Loteo activo para administrar
                </p>
              )}

              {obj.ubicacion ? (
                <p className="loteos-card-ubicacion">
                  <MapPin className="loteos-card-ubicacion-icon" />
                  {obj.ubicacion}
                </p>
              ) : null}

              {/* ESTADISTICAS DEL LOTEO (calculadas de datos reales) */}
              <div className="loteos-stats">
                <div className="loteos-stat loteos-stat-libre">
                  <span className="loteos-stat-num">{stats.libres}</span>
                  <span className="loteos-stat-label">Libres</span>
                </div>
                <div className="loteos-stat loteos-stat-reservado">
                  <span className="loteos-stat-num">{stats.reservados}</span>
                  <span className="loteos-stat-label">Reservados</span>
                </div>
                <div className="loteos-stat loteos-stat-vendido">
                  <span className="loteos-stat-num">{stats.vendidos}</span>
                  <span className="loteos-stat-label">Vendidos</span>
                </div>
                <div className="loteos-stat loteos-stat-total">
                  <span className="loteos-stat-num">{stats.total}</span>
                  <span className="loteos-stat-label">Total</span>
                </div>
              </div>
            </div>
          );
        })}

        {loteosFiltrados.length === 0 && (
          <p className="loteos-empty">
            {loteos.length === 0
              ? "Todavía no hay loteos creados."
              : "Sin resultados para tu búsqueda."}
          </p>
        )}
      </div>

      {open && (
        <Modal
          title={editing ? "Modificar loteo" : "Crear loteo"}
          onClose={closeModal}
        >
          <form
            className="loteos-element-8"
            onSubmit={handleSubmit(onSubmit)}
            noValidate
          >
            <Field
              label="Nombre del loteo"
              placeholder="Ej. Balcarce Norte"
              error={errors.name?.message}
              {...register("name", {
                validate: (value) => {
                  const nombre = value?.trim() || "";

                  if (!nombre) {
                    return "Ingresá el nombre del loteo";
                  }

                  if (nombre.length < 3) {
                    return "El nombre debe tener al menos 3 caracteres";
                  }

                  if (nombre.length > 100) {
                    return "El nombre no puede superar los 100 caracteres";
                  }

                  const existe = nombres.some(
                    (n) =>
                      n.trim().toLowerCase() === nombre.toLowerCase() &&
                      // al editar, el propio nombre no cuenta como duplicado
                      !(editing && n === editing.nombre),
                  );

                  if (existe) {
                    return "Ya existe un loteo con ese nombre";
                  }

                  return true;
                },
              })}
            />

            <Field
              label="Descripción"
              placeholder="Ej. Loteo residencial zona norte"
              error={errors.descripcion?.message}
              {...register("descripcion", {
                validate: (value) => {
                  const descripcion = value?.trim() || "";

                  if (!descripcion) {
                    return "La descripción del loteo es obligatoria";
                  }

                  if (descripcion.length < 2 || descripcion.length > 255) {
                    return "La descripción debe tener entre 2 y 255 caracteres";
                  }

                  return true;
                },
              })}
            />

            <Field
              label="Ubicación"
              placeholder="Ej. Ruta 55 km 3, Balcarce"
              error={errors.ubicacion?.message}
              {...register("ubicacion", {
                validate: (value) => {
                  const ubicacion = value?.trim() || "";

                  if (!ubicacion) {
                    return "La ubicación del loteo es obligatoria";
                  }

                  if (ubicacion.length < 2 || ubicacion.length > 255) {
                    return "La ubicación debe tener entre 2 y 255 caracteres";
                  }

                  return true;
                },
              })}
            />

            {saveError && (
              <p className="field-error" style={{ marginTop: "0.25rem" }}>
                {saveError}
              </p>
            )}

            <div className="loteos-element-9">
              <Button type="button" variant="outline" onClick={closeModal}>
                Cancelar
              </Button>

              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting
                  ? "Guardando..."
                  : editing
                    ? "Guardar cambios"
                    : "Crear loteo"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <Modal
          title="Eliminar loteo"
          onClose={() => (deleting ? null : setDeleteTarget(null))}
        >
          <div className="loteos-delete-modal">
            <p>
              ¿Seguro que querés eliminar el loteo{" "}
              <strong>"{deleteTarget.nombre}"</strong>?
            </p>
            <p className="loteos-delete-modal-hint">
              Esta acción no se puede deshacer.
            </p>

            {deleteError && (
              <p className="field-error" style={{ marginTop: "0.5rem" }}>
                {deleteError}
              </p>
            )}

            <div className="loteos-element-9">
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

export default Loteos;
