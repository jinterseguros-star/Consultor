// Llamadas al backend de Consultor. Solo usa endpoints de LECTURA:
//   POST /auth/login       (solo verifica usuario y contraseña)
//   GET  /polizas/buscar   (buscar por placa u otro texto)
//   GET  /polizas/numero   (números de una compañía)
// El bot nunca llama a endpoints que escriben (register, change-password, etc.).
import { config } from "./config.js";

export class NoAutorizado extends Error {}

async function pedir(ruta, opciones = {}) {
  const res = await fetch(config.backendUrl + ruta, {
    ...opciones,
    signal: AbortSignal.timeout(15000),
  });
  let cuerpo = null;
  try {
    cuerpo = await res.json();
  } catch {
    // respuesta sin JSON
  }
  return { status: res.status, cuerpo };
}

// Devuelve el token si el login funciona, o null si el usuario no existe / es incorrecto.
export async function login(numero) {
  const { status, cuerpo } = await pedir("/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usuario: numero, password: numero }),
  });
  if (status === 200 && cuerpo?.token) return cuerpo.token;
  if (status >= 500) throw new Error(`El backend respondió ${status} en el login`);
  return null;
}

async function consultar(ruta, token) {
  const { status, cuerpo } = await pedir(ruta, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (status === 401) throw new NoAutorizado();
  if (status !== 200) throw new Error(cuerpo?.message || `Error ${status}`);
  return cuerpo?.data || [];
}

export function buscarPolizas(texto, token) {
  return consultar(`/polizas/buscar?texto=${encodeURIComponent(texto)}`, token);
}

export function numerosCompania(companiaId, token) {
  return consultar(`/polizas/numero?compania_id=${encodeURIComponent(companiaId)}`, token);
}
