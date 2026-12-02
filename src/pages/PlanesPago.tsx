import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import Button from "../components/Button.tsx";
import Field from "../components/Field.tsx";
import Modal from "../components/Modal.tsx";
import PageHeading from "../components/PageHeading.tsx";
import * as api from "../lib/api.ts";
import { money } from "../lib/reservas.ts";
import "./PlanesPago.css";

interface PlanPago {
  id: number;
  nombre: string;
  cantidadCuotas: number;
  interes: number;
  bonificaciones: number;
  anticipo: number;
}

interface PlanForm {
  nombre: string;
  cantidadCuotas: string;
  interes: string;
  bonificaciones: string;
  anticipo: string;
}

const FORM_VACIO: PlanForm = {
  nombre: "",
  cantidadCuotas: "",
  interes: "0",
  bonificaciones: "0",
  anticipo: "0",
};

const numero = (valor: string): number => {
  const n = Number(valor);
  return Number.isFinite(n) ? n : 0;
};

function PlanesPago() {
  const [planes, setPlanes] = useState<PlanPago[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [form, setForm] = useState<PlanForm>(FORM_VACIO);
  const [eliminarPlan, setEliminarPlan] = useState<PlanPago | null>(null);

  const cargar = async () => {
    const datos = await api.getPlanes();
    setPlanes(datos.map(api.mapPlan) as PlanPago[]);
  };

  useEffect(() => {
    let cancelado = false;
    (async () => {
      try {
        await cargar();
      } catch (e: any) {
        if (!cancelado)
          setError(e?.message || "No se pudieron cargar los planes de pago.");
      } finally {
        if (!cancelado) setLoading(false);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, []);

  const formValido =
    form.nombre.trim().length >= 2 &&
    numero(form.cantidadCuotas) >= 0 &&
    Number.isInteger(numero(form.cantidadCuotas)) &&
    numero(form.interes) >= 0 &&
    numero(form.interes) <= 1000 &&
    numero(form.bonificaciones) >= 0 &&
    numero(form.bonificaciones) <= 100 &&
    numero(form.anticipo) >= 0 &&
    !saving;

  const abrirFormulario = () => {
    setError("");
    setOk("");
    setForm(FORM_VACIO);
    setMostrarFormulario(true);
  };

  const guardar = async () => {
    if (!formValido) return;
    setError("");
    setSaving(true);
    try {
      await api.createPlan({
        nombre: form.nombre.trim(),
        cantidadCuotas: numero(form.cantidadCuotas),
        interes: numero(form.interes),
        bonificaciones: numero(form.bonificaciones),
        anticipo: numero(form.anticipo),
      });
      await cargar();
      setMostrarFormulario(false);
      setOk("El plan de pago se creó correctamente.");
    } catch (e: any) {
      setError(e?.message || "No se pudo crear el plan de pago.");
    } finally {
      setSaving(false);
    }
  };

  const eliminar = async () => {
    if (!eliminarPlan) return;
    setError("");
    setSaving(true);
    try {
      await api.deletePlan(eliminarPlan.id);
      await cargar();
      setEliminarPlan(null);
      setOk("El plan de pago se eliminó correctamente.");
    } catch (e: any) {
      setEliminarPlan(null);
      setError(
        e?.message ||
          "No se pudo eliminar el plan. Puede estar asociado a reservas o ventas.",
      );
    } finally {
      setSaving(false);
    }
  };

  const actualizarCampo = (campo: keyof PlanForm) => (event: any) => {
    setForm((actual) => ({ ...actual, [campo]: event.target.value }));
  };

  return (
    <section className="planes-page">
      <PageHeading
        eyebrow="Configuración"
        title="Herramientas"
        description="Administrá los planes de pago disponibles y sus reglas de intereses, bonificaciones y anticipos."
        action={
          <Button type="button" onClick={abrirFormulario}>
            <Plus className="planes-icon" /> Crear plan de pago
          </Button>
        }
      />

      {error ? (
        <div className="planes-alert planes-alert-error" role="alert">
          {error}
        </div>
      ) : null}
      {ok ? <div className="planes-alert planes-alert-ok">{ok}</div> : null}

      <div className="planes-card">
        <div className="planes-card-header">
          <h2>Planes de pago existentes</h2>
          <span>{planes.length} plan(es)</span>
        </div>

        {loading ? (
          <p className="planes-empty">Cargando planes de pago...</p>
        ) : planes.length === 0 ? (
          <p className="planes-empty">Todavía no hay planes de pago cargados.</p>
        ) : (
          <div className="planes-table-wrap">
            <table className="planes-table">
              <thead>
                <tr>
                  <th>Plan</th>
                  <th>Cuotas</th>
                  <th>Interés</th>
                  <th>Bonificación</th>
                  <th>Anticipo</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {planes.map((plan) => (
                  <tr key={plan.id}>
                    <td>
                      <strong>{plan.nombre}</strong>
                    </td>
                    <td>{plan.cantidadCuotas || "Contado"}</td>
                    <td>{plan.interes}%</td>
                    <td>{plan.bonificaciones}%</td>
                    <td>{money(plan.anticipo)}</td>
                    <td>
                      <Button
                        type="button"
                        variant="ghost"
                        className="planes-action-danger"
                        aria-label={`Eliminar ${plan.nombre}`}
                        title="Eliminar plan"
                        onClick={() => {
                          setError("");
                          setOk("");
                          setEliminarPlan(plan);
                        }}
                      >
                        <Trash2 className="planes-icon" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {mostrarFormulario ? (
        <Modal title="Crear plan de pago" onClose={() => setMostrarFormulario(false)}>
          <div className="planes-form">
            <Field
              label="Nombre del plan"
              placeholder="Ej: Plan 60 cuotas"
              value={form.nombre}
              onChange={actualizarCampo("nombre")}
            />
            <div className="planes-form-grid">
              <Field
                label="Cantidad de cuotas"
                type="number"
                min="0"
                step="1"
                value={form.cantidadCuotas}
                onChange={actualizarCampo("cantidadCuotas")}
              />
              <Field
                label="Interés (%)"
                type="number"
                min="0"
                max="1000"
                step="0.01"
                value={form.interes}
                onChange={actualizarCampo("interes")}
              />
              <Field
                label="Bonificación (%)"
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={form.bonificaciones}
                onChange={actualizarCampo("bonificaciones")}
              />
              <Field
                label="Anticipo (US$)"
                type="number"
                min="0"
                step="0.01"
                value={form.anticipo}
                onChange={actualizarCampo("anticipo")}
              />
            </div>
            <div className="planes-form-actions">
              <Button
                type="button"
                variant="outline"
                onClick={() => setMostrarFormulario(false)}
              >
                Cancelar
              </Button>
              <Button type="button" onClick={guardar} disabled={!formValido}>
                {saving ? "Guardando..." : "Crear plan"}
              </Button>
            </div>
          </div>
        </Modal>
      ) : null}

      {eliminarPlan ? (
        <Modal
          title="Eliminar plan de pago"
          onClose={() => setEliminarPlan(null)}
        >
          <div className="planes-confirm">
            <p>
              ¿Eliminar el plan <strong>{eliminarPlan.nombre}</strong>? Esta
              acción no se puede deshacer.
            </p>
            <div className="planes-form-actions">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEliminarPlan(null)}
              >
                Volver
              </Button>
              <Button type="button" variant="danger" onClick={eliminar}>
                Eliminar plan
              </Button>
            </div>
          </div>
        </Modal>
      ) : null}
    </section>
  );
}

export default PlanesPago;
