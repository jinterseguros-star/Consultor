// Textos que el bot envía y formato de los resultados.
import { config } from "./config.js";

export const MENU =
  "*Menú GeBroker*\n" +
  "1. Buscar pólizas por placa\n" +
  "2. Ver números de una compañía\n" +
  `0. Cerrar sesión (o escribe *${config.palabraSalir}*)`;

export const textos = {
  sesionIniciada: "✅ Sesión iniciada.\n\n" + MENU,
  pedirPlaca: "Escribe la placa (o el texto) a buscar:",
  placaCorta: "Escribe al menos 3 caracteres de la placa (o el texto) a buscar:",
  pedirCompania: "Escribe el número (ID) de la compañía:",
  companiaInvalida: "El ID de la compañía debe ser un número. Inténtalo de nuevo:",
  opcionInvalida: "No entendí esa opción.\n\n" + MENU,
  sinResultados: "No se encontraron resultados.",
  sesionCerrada: "👋 Sesión cerrada.",
  sesionVencida: `⏱️ Sesión cerrada por ${config.minutosInactividad} minutos sin actividad.`,
  errorBackend: "⚠️ No se pudo consultar el sistema en este momento. Inténtalo más tarde.",
};

function valorLegible(v) {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v)) return v.slice(0, 10);
  return String(v);
}

// Convierte las filas que devuelve el backend en un texto para WhatsApp.
// Se muestran todas las columnas que traiga cada fila, sin las vacías.
export function formatearResultados(filas) {
  if (!filas.length) return textos.sinResultados;
  const mostrar = filas.slice(0, config.maxResultados);
  const bloques = mostrar.map((fila, i) => {
    const lineas = Object.entries(fila)
      .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== "")
      .map(([k, v]) => `*${k}:* ${valorLegible(v)}`);
    return `*Resultado ${i + 1}*\n` + lineas.join("\n");
  });
  let texto = `Se encontraron ${filas.length} resultado(s).\n\n` + bloques.join("\n\n");
  if (filas.length > mostrar.length) {
    texto += `\n\n(Se muestran solo los primeros ${mostrar.length}. Escribe un texto más específico.)`;
  }
  return texto + "\n\n" + MENU;
}
