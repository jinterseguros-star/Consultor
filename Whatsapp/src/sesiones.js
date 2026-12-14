// Guarda en memoria quién tiene la sesión abierta. Si el bot se reinicia,
// todas las sesiones se cierran y hay que volver a enviar la palabra clave.
import { config } from "./config.js";

const sesiones = new Map(); // numero -> { token, paso, timer }

export function obtener(numero) {
  return sesiones.get(numero);
}

export function abrir(numero, token, alVencer) {
  cerrar(numero);
  const sesion = { token, paso: "menu", timer: null, alVencer };
  sesiones.set(numero, sesion);
  renovar(numero);
  return sesion;
}

// Reinicia el reloj de inactividad (se llama con cada mensaje del trabajador).
export function renovar(numero) {
  const sesion = sesiones.get(numero);
  if (!sesion) return;
  clearTimeout(sesion.timer);
  sesion.timer = setTimeout(() => {
    sesiones.delete(numero);
    sesion.alVencer?.();
  }, config.minutosInactividad * 60 * 1000);
}

export function cerrar(numero) {
  const sesion = sesiones.get(numero);
  if (sesion) clearTimeout(sesion.timer);
  sesiones.delete(numero);
}
