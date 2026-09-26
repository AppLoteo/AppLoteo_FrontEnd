// @ts-nocheck
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Building2, Plus } from "lucide-react";
import Button from "../components/Button.tsx";
import Field from "../components/Field.tsx";
import Modal from "../components/Modal.tsx";
import PageHeading from "../components/PageHeading.tsx";
import "./Loteos.css";

const getDefaultValues = () => ({
  name: "",
});

function Loteos({ loteos = [], setLoteos }) {
  const [open, setOpen] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: getDefaultValues(),
    mode: "onBlur",
  });

  const openCreateModal = () => {
    reset(getDefaultValues());
    setOpen(true);
  };

  const closeModal = () => {
    setOpen(false);
    reset(getDefaultValues());
  };

  const onSubmit = (data) => {
    const nombre = data.name.trim();

    setLoteos((items) => [...items, nombre]);

    closeModal();
  };

  return (
    <div className="loteos-container">
      <PageHeading
        title="Loteos"
        eyebrow="Proyectos"
        description="Consultá y administrá los loteos generados."
        action={
          <Button type="button" onClick={openCreateModal}>
            <Plus className="loteos-element-1" />
            Crear loteo
          </Button>
        }
      />

      <div className="loteos-element-2">
        {loteos.map((loteo) => (
          <div key={loteo} className="loteos-element-3">
            <span className="loteos-element-4">
              <Building2 className="loteos-element-5" />
            </span>

            <h2 className="loteos-element-6">{loteo}</h2>

            <p className="loteos-element-7">Loteo activo para administrar</p>
          </div>
        ))}
      </div>

      {open && (
        <Modal title="Crear loteo" onClose={closeModal}>
          <form
            className="loteos-element-8"
            onSubmit={handleSubmit(onSubmit)}
            noValidate
          >
            <Field
              label="Agregar nombre del Loteo"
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

                  const existe = loteos.some(
                    (loteo) =>
                      loteo.trim().toLowerCase() === nombre.toLowerCase(),
                  );

                  if (existe) {
                    return "Ya existe un loteo con ese nombre";
                  }

                  return true;
                },
              })}
            />

            <div className="loteos-element-9">
              <Button type="button" variant="outline" onClick={closeModal}>
                Cancelar
              </Button>

              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Guardando..." : "Crear loteo"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default Loteos;
