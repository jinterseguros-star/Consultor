// Lee la configuración del archivo .env de esta carpeta (Whatsapp/.env)
import "dotenv/config";

function requerido(nombre) {
  const valor = process.env[nombre];
  if (!valor || !valor.trim()) {
    console.error(`Falta ${nombre} en el archivo Whatsapp/.env (mira .env.example)`);
    process.exit(1);
  }
  return valor.trim();
}

export const config = {
  backendUrl: requerido("BACKEND_URL").replace(/\/+$/, ""),
  palabraClave: requerido("PALABRA_CLAVE"),
  palabraSalir: (process.env.PALABRA_SALIR || "salir").trim().toLowerCase(),
  minutosInactividad: Number(process.env.MINUTOS_INACTIVIDAD || 5),
  codigoPais: (process.env.CODIGO_PAIS || "").replace(/\D/g, ""),
  maxResultados: Number(process.env.MAX_RESULTADOS || 5),
};
