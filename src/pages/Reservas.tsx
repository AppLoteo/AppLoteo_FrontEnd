// @ts-nocheck
import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Check, Trash2, X } from "lucide-react";

import Button from "../components/Button.tsx";
import Field from "../components/Field.tsx";
import SelectField from "../components/SelectField.tsx";
import PageHeading from "../components/PageHeading.tsx";
import * as api from "../lib/api.ts";
import {
  buscarClientePorDni,
  datosClienteParaFormulario,
} from "../lib/clientes.ts";

import "./Reservas.css";

// Formatea un numero como moneda USD (dolares)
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

const toNumber = (value) => {
  const digits = String(value ?? "").replace(/[^0-9.]/g, "");
  const n = Number(digits);
  return Number.isFinite(n) ? n : 0;
};

const normalize = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase();

const todayISO = () => new Date().toISOString().slice(0, 10);

const ESTADO_LABEL = {
  ACTIVA: "Activa",
  CONVERTIDA: "Convertida en venta",
  CANCELADA: "Cancelada",
};

function Reservas({ onReloadLots }) {
  const [lotes, setLotes] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [clienteRoleId, setClienteRoleId] = useState(null);
  const [reservas, setReservas] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");

  // Formulario
  const [loteId, setLoteId] = useState("");
  const [dni, setDni] = useState("");
  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [telefono, setTelefono] = useState("");
  const [mail, setMail] = useState("");
  const [monto, setMonto] = useState("");
  const [fecha, setFecha] = useState(todayISO());
  const [vencimiento, setVencimiento] = useState("");
  const [observaciones, setObservaciones] = useState("");

  const cargarTodo = async () => {
    const [lotesRaw, usuarios, roles, reservasRaw] = await Promise.all([
      api.getLotes({}),
      api.getUsuarios(),
      api.getRoles(),
      api.getReservas(),
    ]);
    setLotes(lotesRaw.map(api.mapLote));
    const rolCliente = roles.find((r) => api.esRolCliente(r.nombre));
    setClienteRoleId(rolCliente?.id ?? null);
    setClientes(
      usuarios.map(api.mapUsuario).filter((u) => api.esRolCliente(u.role)),
    );
    setReservas(reservasRaw.map(api.mapReserva));
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await cargarTodo();
      } catch (e) {
        if (!cancelled)
          setError(e?.message || "No se pudieron cargar los datos.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Lotes que se pueden reservar (solo los libres)
  const lotesLibres = useMemo(
    () => lotes.filter((l) => normalize(l.estado) === "libre"),
    [lotes],
  );

  const clienteExistente = useMemo(
    () => buscarClientePorDni(clientes, dni),
    [clientes, dni],
  );

  useEffect(() => {
    if (!clienteExistente) return;
    const datos = datosClienteParaFormulario(clienteExistente);
    setNombre(datos.nombre);
    setApellido(datos.apellido);
    setTelefono(datos.telefono);
    setMail(datos.mail);
  }, [clienteExistente]);

  const loteSel = useMemo(
    () => lotes.find((l) => String(l._id) === String(loteId)) || null,
    [lotes, loteId],
  );

  const precioLote = loteSel
    ? Number(loteSel.precioListaNumber ?? loteSel.precioNumber ?? 0)
    : 0;
  const montoNum = toNumber(monto);
  const valorRestante = Math.max(0, precioLote - montoNum);

  const limpiarForm = () => {
    setLoteId("");
    setDni("");
    setNombre("");
    setApellido("");
    setTelefono("");
    setMail("");
    setMonto("");
    setFecha(todayISO());
    setVencimiento("");
    setObservaciones("");
  };

  const guardar = async () => {
    setError("");
    setOk("");

    if (!loteId) {
      setError("Elegí el lote que querés reservar.");
      return;
    }
    const dniLimpio = String(dni || "").trim();
    if (!dniLimpio) {
      setError("Ingresá el DNI del cliente que reserva.");
      return;
    }
    if (montoNum <= 0) {
      setError(
        "Ingresá el monto de la seña (en dólares) tomado en la reserva.",
      );
      return;
    }
    if (precioLote > 0 && montoNum > precioLote) {
      setError("La seña no puede ser mayor que el precio del lote.");
      return;
    }

    setSaving(true);
    try {
      // 1) Resolver el cliente: si existe por DNI, lo usamos; si no, lo creamos.
      let cliente =
        clienteExistente ||
        clientes.find((c) => normalize(c.dni) === normalize(dniLimpio));
      if (!cliente) {
        if (!clienteRoleId) {
          setError(
            "No se encontró el rol Cliente en el sistema. Revisá que la base de datos tenga los roles cargados.",
          );
          setSaving(false);
          return;
        }
        const creado = await api.createUsuario({
          roleId: clienteRoleId,
          nombre: nombre || "Cliente",
          apellido: apellido || dniLimpio,
          dni: dniLimpio,
          email: mail || `${dniLimpio}@sincorreo.com`,
          telefono: telefono || "0000000000",
          password: "Cliente123!",
        });
        cliente = api.mapUsuario(creado);
        setClientes((prev) => [...prev, cliente]);
      }

      // 2) Crear la reserva
      await api.createReserva({
        loteId: loteSel._id ?? loteSel.id,
        clienteId: cliente.id,
        monto: montoNum,
        fechaReserva: fecha || todayISO(),
        vencimiento: vencimiento || null,
        observaciones: observaciones || null,
      });

      setOk("La reserva se registró correctamente. El lote quedó reservado.");
      limpiarForm();
      await cargarTodo();
      if (typeof onReloadLots === "function") onReloadLots();
    } catch (e) {
      setError(e?.message || "No se pudo registrar la reserva.");
    } finally {
      setSaving(false);
    }
  };

  const cancelar = async (id) => {
    setError("");
    setOk("");
    try {
      await api.cancelarReserva(id);
      setOk("La reserva se canceló. El lote volvió a estar libre.");
      await cargarTodo();
      if (typeof onReloadLots === "function") onReloadLots();
    } catch (e) {
      setError(e?.message || "No se pudo cancelar la reserva.");
    }
  };

  const eliminar = async (id) => {
    setError("");
    setOk("");
    try {
      await api.deleteReserva(id);
      setOk("La reserva se eliminó.");
      await cargarTodo();
    } catch (e) {
      setError(e?.message || "No se pudo eliminar la reserva.");
    }
  };

  const opcionesLotes = lotesLibres.map((l) => ({
    value: String(l._id),
    label: `${l.id} · Mz ${l.block} · ${l.loteo} \u2014 ${money(
      l.precioListaNumber ?? l.precioNumber,
    )}`,
  }));

  return (
    <section className="reservas-page">
      <PageHeading
        eyebrow="Gestión de lotes"
        title="Reservas"
        description="Tomá una seña en dólares y dejá el lote reservado. El valor de venta del lote se muestra con la seña ya descontada."
      />

      {error && (
        <div className="reservas-alert reservas-alert-error">{error}</div>
      )}
      {ok && <div className="reservas-alert reservas-alert-ok">{ok}</div>}

      {/* FORMULARIO NUEVA RESERVA */}
      <div className="reservas-card">
        <h2 className="reservas-card-title">Nueva reserva</h2>

        <div className="reservas-grid">
          <SelectField
            label="Lote a reservar (solo lotes libres)"
            placeholder="Elegí un lote libre"
            options={opcionesLotes}
            value={loteId}
            onChange={(e) => setLoteId(e.target.value)}
          />
          <Field
            label="DNI del cliente"
            placeholder="Sin puntos"
            inputMode="numeric"
            value={dni}
            onChange={(e) =>
              setDni(e.target.value.replace(/\D/g, "").slice(0, 8))
            }
          />
          <Field
            label="Nombre (si es cliente nuevo)"
            placeholder="Nombre"
            value={nombre}
            readOnly={!!clienteExistente}
            onChange={(e) => setNombre(e.target.value)}
          />
          <Field
            label="Apellido (si es cliente nuevo)"
            placeholder="Apellido"
            value={apellido}
            readOnly={!!clienteExistente}
            onChange={(e) => setApellido(e.target.value)}
          />
          <Field
            label="Teléfono (opcional)"
            placeholder="Teléfono"
            value={telefono}
            readOnly={!!clienteExistente}
            onChange={(e) => setTelefono(e.target.value)}
          />
          <Field
            label="Email (opcional)"
            placeholder="correo@ejemplo.com"
            value={mail}
            readOnly={!!clienteExistente}
            onChange={(e) => setMail(e.target.value)}
          />
          <Field
            label="Seña tomada (US$)"
            placeholder="Ej: 2000"
            inputMode="numeric"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
          />
          <Field
            label="Fecha de la reserva"
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
          />
          <Field
            label="Vence el (opcional)"
            type="date"
            value={vencimiento}
            onChange={(e) => setVencimiento(e.target.value)}
          />
          <Field
            label="Observaciones (opcional)"
            placeholder="Notas de la reserva"
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
          />
        </div>

        {clienteExistente && (
          <p className="reservas-hint">
            Cliente existente: los datos se completaron automáticamente.
          </p>
        )}

        {loteSel && (
          <div className="reservas-resumen">
            <div>
              <span className="reservas-resumen-k">Precio del lote</span>
              <strong>{money(precioLote)}</strong>
            </div>
            <div>
              <span className="reservas-resumen-k">Seña tomada</span>
              <strong>{money(montoNum)}</strong>
            </div>
            <div>
              <span className="reservas-resumen-k">
                Valor de venta restante
              </span>
              <strong className="reservas-resumen-destacado">
                {money(valorRestante)}
              </strong>
            </div>
          </div>
        )}

        <div className="reservas-actions">
          <Button onClick={guardar} disabled={saving}>
            {saving ? "Guardando..." : "Registrar reserva"}
          </Button>
        </div>
      </div>

      {/* LISTADO DE RESERVAS */}
      <div className="reservas-card">
        <h2 className="reservas-card-title">
          <CalendarClock className="reservas-icon" /> Reservas registradas
        </h2>

        {loading ? (
          <p className="reservas-empty">Cargando reservas...</p>
        ) : reservas.length === 0 ? (
          <p className="reservas-empty">Todavía no hay reservas registradas.</p>
        ) : (
          <div className="reservas-table-wrap">
            <table className="reservas-table">
              <thead>
                <tr>
                  <th>Lote</th>
                  <th>Cliente</th>
                  <th>Seña (US$)</th>
                  <th>Precio lote</th>
                  <th>Valor restante</th>
                  <th>Fecha</th>
                  <th>Estado</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {reservas.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.loteNombre}</strong>
                      <div className="reservas-sub">
                        Mz {r.manzanaNombre} · {r.loteoNombre}
                      </div>
                    </td>
                    <td>
                      {r.clienteNombre}
                      <div className="reservas-sub">DNI {r.clienteDni}</div>
                    </td>
                    <td>{money(r.monto)}</td>
                    <td>{money(r.precioLote)}</td>
                    <td className="reservas-resumen-destacado">
                      {money(r.valorVentaRestante)}
                    </td>
                    <td>{r.fechaReserva}</td>
                    <td>
                      <span
                        className={`reservas-badge reservas-badge-${normalize(
                          r.estado,
                        )}`}
                      >
                        {ESTADO_LABEL[r.estado] || r.estado}
                      </span>
                    </td>
                    <td className="reservas-row-actions">
                      {r.estado === "ACTIVA" && (
                        <Button
                          variant="ghost"
                          onClick={() => cancelar(r.id)}
                          title="Cancelar reserva (el lote vuelve a libre)"
                        >
                          <X className="reservas-icon" /> Cancelar
                        </Button>
                      )}
                      {r.estado !== "ACTIVA" && (
                        <Button
                          variant="ghost"
                          onClick={() => eliminar(r.id)}
                          title="Eliminar del historial"
                        >
                          <Trash2 className="reservas-icon" /> Eliminar
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

export default Reservas;
