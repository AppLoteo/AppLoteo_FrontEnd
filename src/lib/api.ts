// @ts-nocheck
/*
 * =====================================================
 * CAPA DE CONEXIÓN CON EL BACKEND (NestJS)
 * -----------------------------------------------------
 * Centraliza todas las llamadas HTTP al back.
 * El back corre en http://localhost:3000 con prefijo
 * global "api/v1" (ver main.ts del backend).
 * Se puede sobrescribir con la variable de entorno
 * VITE_API_URL en el archivo .env del front.
 * =====================================================
 */

import { roundUp2 } from "./ventas.ts";

// Por defecto usamos una ruta relativa ("/api/v1"). Al correr con
// "npm run dev", Vite reenvía esas llamadas al backend (ver vite.config.ts),
// evitando problemas de CORS entre el navegador y el puerto 3000.
// Si se define VITE_API_URL en un archivo .env, se usa esa URL tal cual.
export const API_URL =
  (import.meta as any).env?.VITE_API_URL?.trim() || "/api/v1";

const TOKEN_KEY = "loteo_token";
const USER_KEY = "loteo_user";

/* =====================================================
   TOKEN / SESIÓN
===================================================== */

export const getToken = () => localStorage.getItem(TOKEN_KEY) || "";

export const setToken = (token) => {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
};

export const getStoredUser = () => {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const setStoredUser = (user) => {
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
  else localStorage.removeItem(USER_KEY);
};

export const clearSession = () => {
  setToken("");
  setStoredUser(null);
};

/* =====================================================
   FETCH BASE
===================================================== */

export async function uploadFile(file) {
  const form = new FormData();
  form.append("file", file);
  const token = getToken();
  const res = await fetch(`${API_URL}/uploads`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    const raw = payload?.message ?? payload?.error ?? "";
    const message = Array.isArray(raw) ? raw.join(", ") : String(raw);
    const error = new Error(message || "No se pudo subir el archivo.");
    error.status = res.status;
    throw error;
  }
  return {
    url: payload?.data?.url ?? payload?.url ?? "",
    filename: payload?.data?.filename ?? payload?.filename ?? "",
  };
}

async function request(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
    });
  } catch {
    // La petición ni siquiera llegó al servidor (backend apagado,
    // puerto 3000 cerrado, sin red, etc.)
    throw new Error(
      "No se pudo conectar con el servidor. Verificá que el backend esté encendido en el puerto 3000.",
    );
  }

  let body = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }

  if (!res.ok) {
    let message =
      body?.message ||
      body?.error ||
      `Error ${res.status} al comunicarse con el servidor`;
    message = Array.isArray(message) ? message.join(". ") : message;

    // Mensajes más claros para los casos típicos
    if (res.status === 401) {
      // Si el 401 NO es del login, significa que el token venció o dejó
      // de ser válido: cerramos la sesión y avisamos a la app para que
      // vuelva automáticamente a la pantalla de inicio de sesión.
      if (path !== "/auth/login") {
        clearSession();
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("loteo:session-expired"));
        }
        message = "Tu sesión expiró. Volvé a iniciar sesión.";
      } else {
        message = body?.message || "DNI o contraseña incorrectos.";
      }
    } else if (res.status === 500) {
      message =
        "El servidor tuvo un error interno (500). Suele pasar cuando la base " +
        "de datos del backend todavía no está creada o cargada con los datos " +
        "iniciales. Revisá la base de datos del backend.";
    }

    const err = new Error(message);
    (err as any).status = res.status;
    (err as any).code = body?.code;
    throw err;
  }

  // El back responde siempre con { statusCode, message, data }
  return body?.data !== undefined ? body.data : body;
}

/* =====================================================
   AUTENTICACIÓN
===================================================== */

export async function login(dni, password) {
  const data = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ dni: String(dni).trim(), password }),
  });
  // data = { access_token, user }
  if (data?.access_token) setToken(data.access_token);
  if (data?.user) setStoredUser(data.user);
  return data;
}

export async function me() {
  return request("/auth/me");
}

export async function register(payload) {
  const res = await request("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res;
}

export async function verifyEmail(email, code) {
  const res = await request("/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ email: String(email).trim(), code: String(code).trim() }),
  });
  return res?.message || "Cuenta confirmada.";
}

export async function resendVerification(email) {
  const res = await request("/auth/resend-verification", {
    method: "POST",
    body: JSON.stringify({ email: String(email).trim() }),
  });
  return res?.message || "Te enviamos un nuevo código.";
}

// Pide el código de recuperación. El back siempre responde OK (no revela
// si el mail existe). Devuelve el mensaje para mostrarlo al usuario.
export async function forgotPassword(email) {
  const res = await request("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email: String(email).trim() }),
  });
  return (
    res?.message || "Si el correo está registrado, te enviamos un código."
  );
}

export async function verifyResetCode(email, code) {
  const res = await request("/auth/verify-reset-code", {
    method: "POST",
    body: JSON.stringify({
      email: String(email).trim(),
      code: String(code).trim(),
    }),
  });
  return res?.resetToken || "";
}

// Define la nueva contraseña a partir del token recibido por mail.
export async function resetPassword(token, password) {
  const res = await request("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token: String(token), password }),
  });
  return res?.message || "Contraseña actualizada.";
}

// Verifica si un token de recuperación sigue siendo válido.
export async function checkResetToken(token) {
  try {
    const res = await request(
      `/auth/reset-password/${encodeURIComponent(token)}`,
    );
    return !!(res?.valido ?? res?.data?.valido);
  } catch {
    return false;
  }
}

/* =====================================================
   COTIZACIÓN DÓLAR
===================================================== */

// Devuelve el valor de venta del dólar más alto (número) o null si falla.
export async function getDolar() {
  try {
    const data = await request("/cotizacion/dolar");
    const valor = data?.dolarMasAltoVenta ?? data?.venta ?? null;
    return valor != null ? Number(valor) : null;
  } catch {
    return null;
  }
}

/* =====================================================
   LOTEOS
===================================================== */

export async function getLoteos() {
  const data = await request("/loteos?limit=100&orderby=nombre:ASC");
  return Array.isArray(data) ? data : [];
}

export async function createLoteo(payload) {
  return request("/loteos", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateLoteo(id, payload) {
  return request(`/loteos/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteLoteo(id) {
  return request(`/loteos/${id}`, { method: "DELETE" });
}

/* =====================================================
   PLANES DE PAGO
===================================================== */

// Trae los planes de pago cargados en la base (contado, 24, 60, 120, etc.).
export async function getPlanes() {
  const data = await request("/planes-pago?limit=100&orderby=id:ASC");
  return Array.isArray(data) ? data : [];
}

export async function getPlan(id) {
  return request(`/planes-pago/${id}`);
}

// Backend PlanPago -> shape simple para la UI.
export async function createPlan(payload) {
  return request("/planes-pago", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updatePlan(id, payload) {
  return request(`/planes-pago/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deletePlan(id) {
  return request(`/planes-pago/${id}`, { method: "DELETE" });
}

export const mapPlan = (p) => ({
  id: p.id,
  nombre: p.nombre,
  cantidadCuotas: Number(p.cantidadCuotas || 0),
  interes: Number(p.interes || 0),
  bonificaciones: Number(p.bonificaciones || 0),
  anticipo: Number(p.anticipo || 0),
});

/* =====================================================
   MANZANAS
===================================================== */

export async function getManzanas() {
  const data = await request("/manzanas?limit=100&orderby=nombre:ASC");
  return Array.isArray(data) ? data : [];
}

export async function createManzana(payload) {
  return request("/manzanas", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateManzana(id, payload) {
  return request(`/manzanas/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteManzana(id) {
  return request(`/manzanas/${id}`, { method: "DELETE" });
}

/* =====================================================
   LOTES
===================================================== */

export async function getLotes(params = {}) {
  const search = new URLSearchParams();
  search.set("limit", "100");
  if (params.loteoId) search.set("loteoId", String(params.loteoId));
  if (params.manzanaId) search.set("manzanaId", String(params.manzanaId));
  if (params.estado) search.set("estado", String(params.estado));
  const data = await request(`/lotes?${search.toString()}`);
  return Array.isArray(data) ? data : [];
}

export async function createLote(payload) {
  return request("/lotes", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateLote(id, payload) {
  return request(`/lotes/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteLote(id) {
  return request(`/lotes/${id}`, { method: "DELETE" });
}

/* =====================================================
   SERVICIOS
===================================================== */

export async function getServicios() {
  try {
    const data = await request("/servicios?limit=100&orderby=nombre:ASC");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export const mapServicio = (s) => ({
  id: s.id,
  nombre: s.nombre ?? "",
});

/* =====================================================
   ROLES
===================================================== */

export async function getRoles() {
  try {
    const data = await request("/roles?limit=100");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

/* =====================================================
   USUARIOS / CLIENTES
===================================================== */

export async function getUsuarios() {
  const data = await request("/usuarios?limit=200&orderby=apellido:ASC");
  return Array.isArray(data) ? data : [];
}

export async function createUsuario(payload) {
  return request("/usuarios", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateUsuario(id, payload) {
  return request(`/usuarios/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteUsuario(id) {
  return request(`/usuarios/${id}`, { method: "DELETE" });
}

// Rol que se considera "Cliente" (texto robusto)
export const esRolCliente = (nombre) => /cliente/i.test(String(nombre ?? ""));

// Backend usuario -> shape que usa la UI de Clientes
export const mapUsuario = (u) => ({
  id: u.id,
  roleId: u.roleId ?? null,
  role: u.role ?? "",
  nombre: u.nombre ?? "",
  apellido: u.apellido ?? "",
  dni: u.dni ?? "",
  email: u.email ?? "",
  telefono: u.telefono ?? "",
  telefono2: u.telefono2 ?? "",
  email2: u.email2 ?? "",
  domicilio: u.domicilio ?? "",
});

/* =====================================================
   VENTAS / CUOTAS (para el estado de cuenta del cliente)
===================================================== */

export async function getVentas() {
  try {
    const data = await request("/ventas?limit=500");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function getCuotas() {
  try {
    const data = await request("/cuotas?limit=2000");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function createVenta(payload) {
  return request("/ventas", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getVenta(id) {
  return request(`/ventas/${id}`);
}

// Backend Venta -> shape para la UI de Ventas
export const mapVenta = (v) => {
  const clienteNombre = v.comprador
    ? `${v.comprador.nombre ?? ""} ${v.comprador.apellido ?? ""}`.trim()
    : "";
  const cuotas = Array.isArray(v.cuotas)
    ? v.cuotas.map((c) => ({
        id: c.id,
        numero: Number(c.numero || 0),
        fechaVencimiento: c.fechaVencimiento ?? "",
        importe: Number(c.importe || 0),
        saldo: Number(c.saldo || 0),
        estado: c.estado ?? "PENDIENTE",
      }))
    : [];
  const importeAFinanciar = Number(v.importeFinanciado || 0);
  const interes = Number(v.interes || 0);
  const cantidadCuotas = Number(v.cantidadCuotas || 0);
  const importeInteres = roundUp2(importeAFinanciar * (interes / 100));
  const importeFinanciado = roundUp2(importeAFinanciar + importeInteres);
  const importeTotalAPagar = roundUp2(
    Number(v.precioFinal || 0) + importeInteres,
  );
  const valorCuota =
    cantidadCuotas > 0
      ? roundUp2(importeFinanciado / cantidadCuotas)
      : 0;
  const garantes = [v.garante1, v.garante2, v.garante3]
    .filter((g) => g && typeof g === "object")
    .map((g) => ({
      nombre: String(g.nombre ?? ""),
      apellido: String(g.apellido ?? ""),
      dni: String(g.dni ?? ""),
      telefono: String(g.telefono ?? ""),
      direccion: String(g.direccion ?? g.domicilio ?? ""),
    }));
  return {
    id: v.id,
    compradorId: v.compradorId ?? v.comprador?.id ?? null,
    clienteNombre,
    clienteDni: v.comprador?.dni ?? "",
    loteId: v.loteId ?? v.lote?.id ?? null,
    loteNombre: v.lote?.nombre ?? "",
    manzanaNombre: v.lote?.manzana?.nombre ?? "",
    loteoNombre: v.lote?.manzana?.loteo?.nombre ?? "",
    planPagoId: v.planPagoId ?? null,
    planNombre: v.planPago?.nombre ?? "",
    reservaId: v.reservaId ?? null,
    estado: v.estado ?? "ACTIVA",
    fechaVenta: v.fechaVenta ?? "",
    precioLista: Number(v.precioLista || 0),
    bonificacionPorcentaje: Number(v.bonificacionPorcentaje || 0),
    bonificacionImporte: Number(v.bonificacionImporte || 0),
    precioFinal: Number(v.precioFinal || 0),
    anticipo: Number(v.anticipo || 0),
    entrega: Number(v.entrega || 0),
    importeFinanciado,
    importeAFinanciar,
    importeTotalAPagar,
    cantidadCuotas,
    interes,
    importeInteres,
    valorCuota,
    garantes,
    boletoUrl: v.boletoUrl ?? "",
    cuotas,
  };
};

/* =====================================================
   RESERVAS (toma de seña en US$; el lote queda Reservado)
===================================================== */

export async function getReservas(params = {}) {
  try {
    const search = new URLSearchParams();
    search.set("limit", String(params.limit ?? 500));
    if (params.skip !== undefined) search.set("skip", String(params.skip));
    if (params.dni) search.set("dni", String(params.dni));
    if (params.cliente) search.set("cliente", String(params.cliente));
    if (params.lote) search.set("lote", String(params.lote));
    if (params.estado) search.set("estado", String(params.estado));
    const data = await request(`/reservas?${search.toString()}`);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function createReserva(payload) {
  return request("/reservas", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// Cancela una reserva: el lote vuelve a estar Disponible.
export async function updateReserva(id, payload) {
  return request(`/reservas/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function cancelarReserva(id) {
  return request(`/reservas/${id}/cancelar`, { method: "PATCH" });
}

export async function deleteReserva(id) {
  return request(`/reservas/${id}`, { method: "DELETE" });
}

// Backend Reserva -> shape para la UI de Reservas
export const mapReserva = (r) => {
  const clienteNombre = r.cliente
    ? `${r.cliente.nombre ?? ""} ${r.cliente.apellido ?? ""}`.trim()
    : "";
  const vendedorNombre = r.vendedor
    ? `${r.vendedor.nombre ?? ""} ${r.vendedor.apellido ?? ""}`.trim()
    : "";
  const loteNombre = r.lote?.nombre ?? "";
  const manzanaNombre = r.lote?.manzana?.nombre ?? "";
  const loteoNombre = r.lote?.manzana?.loteo?.nombre ?? "";
  return {
    id: r.id,
    clienteId: r.clienteId ?? r.cliente?.id ?? null,
    clienteNombre,
    clienteDni: r.cliente?.dni ?? "",
    vendedorNombre,
    loteId: r.loteId ?? r.lote?.id ?? null,
    loteNombre,
    manzanaNombre,
    loteoNombre,
    monto: Number(r.monto || 0),
    precioLote: Number(r.precioLote || 0),
    valorVentaRestante: Number(r.valorVentaRestante ?? 0),
    fechaReserva: r.fechaReserva ?? "",
    vencimiento: r.vencimiento ?? null,
    observaciones: r.observaciones ?? "",
    estado: r.estado ?? "ACTIVA",
    planesPagoId: r.planesPagoId ?? r.planes_pago ?? null,
    planesPago: r.planesPago
      ? {
          id: r.planesPago.id,
          nombre: r.planesPago.nombre ?? "",
          cantidadCuotas: Number(r.planesPago.cantidadCuotas || 0),
          interes: Number(r.planesPago.interes || 0),
          bonificaciones: Number(r.planesPago.bonificaciones || 0),
          anticipo: Number(r.planesPago.anticipo || 0),
        }
      : null,
    cantidadCuotas: Number(r.cantidadCuotas || 0),
    interes: Number(r.interes || 0),
    importeInteres: Number(r.importeInteres || 0),
    bonificacionImporte: Number(r.bonificacionImporte || 0),
    bonificacionPorcentaje: Number(r.bonificacionPorcentaje || 0),
    anticipo: Number(r.anticipo || 0),
    importeFinanciado: Number(r.importeFinanciado || 0),
    valorCuota: Number(r.valorCuota || 0),
    importeTotalAPagar: Number(r.importeTotalAPagar || 0),
  };
};

/* =====================================================
   COBRANZAS
===================================================== */

// Listado de compradores con deuda (ADMIN / COBRANZA)
export async function getDeudores() {
  try {
    const data = await request("/cobranzas/deudores");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

// Cuenta corriente completa de un comprador
export async function getCuentaComprador(id) {
  return request(`/cobranzas/comprador/${id}`);
}

// Registrar un pago (aplica el saldo a las cuotas seleccionadas)
export async function createPago(payload) {
  return request("/pagos", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// Historial de pagos de una venta
export async function getPagos(limit = 500) {
  try {
    const data = await request(`/pagos?limit=${limit}`);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

// Medios de pago cargados en el sistema
export async function getMediosPago() {
  try {
    const data = await request("/medios-pago?limit=100");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

// Cuotas de una venta puntual
export async function getCuotasDeVenta(ventaId) {
  try {
    const data = await request(`/cuotas/venta/${ventaId}`);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

// Cuotas del cliente autenticado
export async function getMisCuotas() {
  try {
    const data = await request("/cuotas/mis-cuotas");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

/* =====================================================
   REPORTES
===================================================== */

export async function getReporteVentas() {
  return request("/reportes/ventas");
}

export async function getReporteDeudores() {
  const data = await request("/reportes/deudores");
  return Array.isArray(data) ? data : [];
}

export async function getReporteCobranzas(desde = "", hasta = "") {
  const params = new URLSearchParams();
  if (desde) params.set("desde", desde);
  if (hasta) params.set("hasta", hasta);
  const qs = params.toString();
  return request(`/reportes/cobranzas${qs ? `?${qs}` : ""}`);
}

/* =====================================================
   MAPEADORES  back  <->  shapes que usa la UI del front
===================================================== */

// Quita el prefijo "Manzana " para quedarnos con la letra/código
export const blockFromName = (name) =>
  String(name ?? "")
    .trim()
    .replace(/^manzana\s+/i, "")
    .trim();

// Backend Loteo -> string (nombre) + guardamos el id aparte en App
export const mapLoteo = (l) => ({
  id: l.id,
  nombre: l.nombre,
  descripcion: l.descripcion ?? "",
  ubicacion: l.ubicacion ?? "",
});

// Backend Manzana -> shape que espera la UI (name, loteo, calles, etc.)
export const mapManzana = (m) => ({
  id: m.id,
  loteoId: m.loteoId ?? m.loteo?.id ?? null,
  name: m.nombre,
  loteo: m.loteo?.nombre ?? "",
  circunscripcion: m.circunscripcion ?? "",
  seccion: m.seccion ?? "",
  quinta: m.quinta ?? "",
  parcela: m.parcela ?? "",
  calle_par_1: m.callePar1 ?? "",
  calle_par_2: m.callePar2 ?? "",
  calle_impar_1: m.calleImpar1 ?? "",
  calle_impar_2: m.calleImpar2 ?? "",
});

const formatPrice = (value) => {
  const n = Number(value || 0);
  try {
    return n.toLocaleString("es-AR", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    });
  } catch {
    return `US$${n}`;
  }
};

// Backend Lote -> shape que espera la UI de Lots.tsx
export const mapLote = (l) => {
  const serviciosArr = Array.isArray(l.servicios) ? l.servicios : [];

  const servicios = serviciosArr
    .map((s) => (typeof s === "string" ? s : s?.nombre))
    .filter(Boolean);

  const serviciosIds = serviciosArr
    .map((s) => (typeof s === "string" ? null : s?.id))
    .filter((id) => id != null);

  const manzanaNombre = l.manzana?.nombre ?? "";
  const loteoNombre = l.manzana?.loteo?.nombre ?? "";

  const precioLista = Number(l.precio || 0);
  const montoReserva = Number(l.montoReserva || 0);

  const precioVenta =
    l.precioVenta != null
      ? Number(l.precioVenta)
      : Math.max(0, precioLista - montoReserva);

  return {
    _id: l.id,
    _manzanaId: l.manzanaId ?? l.manzana?.id ?? null,

    id: l.nombre,
    block: blockFromName(manzanaNombre),
    loteo: loteoNombre,

    largo: l.largo != null ? String(l.largo) : "",
    ancho: l.ancho != null ? String(l.ancho) : "",
    area: `${Number(l.superficie || 0)} m²`,

    price: formatPrice(precioVenta),
    precioNumber: precioVenta,
    precioListaNumber: precioLista,
    montoReserva,

    status: l.displayStatus || statusLabel(l.estado),
    estado: l.estado || "DISPONIBLE",

    // Datos de ubicación del lote
    calle_1: l.calle_1 ?? null,
    calle_2: l.calle_2 ?? null,
    calle_3: l.calle_3 ?? null,

    // Alias utilizados por otras pantallas
    direccion: l.calle_1 ?? "",
    entre_calle_1: l.calle_2 ?? "",
    entre_calle_2: l.calle_3 ?? "",

    parcela: l.parcela ?? "",

    service: servicios.length > 0 ? servicios.join(", ") : "Sin servicios",

    serviciosIds,

    comprador: l.comprador ?? null,
    compradorDni: l.compradorDni ?? null,
    compradorTelefono1: l.compradorTelefono1 ?? null,
    compradorTelefono2: l.compradorTelefono2 ?? null,

    // DATOS DE PLANES DE PAGO
    interes24: l.interes24 ?? null,
    interes24Cancelacion: l.interes24Cancelacion ?? null,
    interes60: l.interes60 ?? null,
    interes120: l.interes120 ?? null,
    interesOtro: l.interesOtro ?? null,
    planOtroNombre: l.planOtroNombre ?? "",
    precioContado: l.precioContado ?? l.precio ?? null,
  };
};

function statusLabel(estado) {
  const map = {
    DISPONIBLE: "Disponible",
    RESERVADO: "Reservado",
    VENDIDO: "Vendido",
  };
  return map[String(estado || "").toUpperCase()] || "Disponible";
}

// "Disponible"/"Reservado"/"Vendido"  ->  enum del back
export const estadoFromLabel = (label) => {
  const map = {
    disponible: "DISPONIBLE",
    reservado: "RESERVADO",
    vendido: "VENDIDO",
  };
  return (
    map[
      String(label || "")
        .trim()
        .toLowerCase()
    ] || "DISPONIBLE"
  );
};

// Convierte un precio escrito por el usuario ($18.000.000) a número
export const parsePrice = (value) => {
  const digits = String(value ?? "").replace(/[^0-9]/g, "");
  return digits ? Number(digits) : 0;
};
