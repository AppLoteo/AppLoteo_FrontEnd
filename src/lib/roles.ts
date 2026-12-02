// @ts-nocheck
/*
 * =====================================================
 * MANEJO DE ROLES (robusto)
 * -----------------------------------------------------
 * El backend define el rol del usuario y lo manda como
 * texto (ej: "ADMIN", "VENTAS", "COBRANZA", "CLIENTE",
 * "REPORTES"). Para que el login NUNCA se rompa aunque
 * el rol venga con otro nombre/variante, normalizamos
 * todo a un conjunto conocido con alias.
 * =====================================================
 */

// Variantes aceptadas -> rol canonico que entiende el front
const ROLE_ALIASES = {
  ADMIN: "ADMIN",
  ADMINISTRADOR: "ADMIN",
  ADMINISTRATOR: "ADMIN",
  SUPERADMIN: "ADMIN",

  VENTAS: "VENTAS",
  VENTA: "VENTAS",
  VENDEDOR: "VENTAS",
  VENDEDORA: "VENTAS",

  REPORTES: "REPORTES",
  REPORTE: "REPORTES",

  COBRANZA: "COBRANZA",
  COBRANZAS: "COBRANZA",
  COBRADOR: "COBRANZA",

  CLIENTE: "CLIENTE",
  CLIENTES: "CLIENTE",
};

// Normaliza un rol crudo del back a su forma canonica.
// Si no lo conoce, devuelve el texto en mayusculas tal cual
// (no rompe: luego se trata como "shell administrativo").
export const canonicalRole = (role) => {
  const r = String(role || "").trim().toUpperCase();
  return ROLE_ALIASES[r] || r;
};

// Roles que ven el panel administrativo completo.
export const ADMIN_SHELL_ROLES = ["ADMIN", "VENTAS", "REPORTES"];

export const isAdmin = (role) => canonicalRole(role) === "ADMIN";
export const isCobranza = (role) => canonicalRole(role) === "COBRANZA";
export const isCliente = (role) => canonicalRole(role) === "CLIENTE";

// Cualquier rol que NO sea cobranza ni cliente entra al panel
// administrativo. Asi un rol desconocido no deja a nadie afuera.
export const usesAdminShell = (role) => {
  const r = canonicalRole(role);
  return r !== "COBRANZA" && r !== "CLIENTE";
};

// A donde navegar apenas inicia sesion, segun el rol.
export const landingPathForRole = (role) => {
  const r = canonicalRole(role);
  if (r === "COBRANZA") return "/cobranzas";
  if (r === "CLIENTE") return "/perfil";
  if (r === "VENTAS") return "/loteos";
  if (r === "ADMIN") return "/dashboard";
  return "/dashboard"; // reportes y cualquier otro
};

// Menu (keys de navItems) que ve cada rol en el sidebar.
// - ADMIN: menu completo, incluidas Herramientas.
// - VENTAS: clientes, lotes, reservas y ventas.
// - COBRANZA: solo cobranzas.
// - REPORTES: resumen y reportes.
// - Roles desconocidos: solo resumen.
export const navKeysForRole = (role) => {
  const r = canonicalRole(role);
  if (r === "ADMIN")
    return [
      "dashboard",
      "loteos",
      "manzanas",
      "lotes",
      "reservas",
      "clientes",
      "ventas",
      "cobranzas",
      "reportes",
      "usuarios",
      "herramientas",
    ];
  if (r === "VENTAS") return ["clientes", "lotes", "reservas", "ventas"];
  if (r === "COBRANZA") return ["cobranzas"];
  if (r === "REPORTES") return ["dashboard", "reportes"];
  return ["dashboard"];
};

export const allowedViewsForRole = (role) => [
  ...navKeysForRole(role),
  "perfil",
];

export const canAccessView = (role, view) =>
  allowedViewsForRole(role).includes(view);

// Solo el ADMIN puede crear lotes.
export const canCreateLote = (role) => isAdmin(role);

export const canCreateReserva = (role) => {
  const r = canonicalRole(role);
  return r === "ADMIN" || r === "VENTAS";
};

export const canModifyReserva = (role) => canonicalRole(role) === "ADMIN";
