// @ts-nocheck

export const normalizarDni = (value) => String(value ?? "").replace(/\D/g, "");

export const buscarClientePorDni = (clientes, dni) => {
  const objetivo = normalizarDni(dni);
  if (objetivo.length < 7 || objetivo.length > 8) return null;
  return (
    (clientes || []).find((c) => normalizarDni(c.dni) === objetivo) ?? null
  );
};

// Datos de contacto del cliente en el shape que usan los formularios.
export const datosClienteParaFormulario = (cliente) => ({
  nombre: cliente?.nombre ?? "",
  apellido: cliente?.apellido ?? "",
  telefono: cliente?.telefono ?? "",
  mail: cliente?.email ?? "",
});
