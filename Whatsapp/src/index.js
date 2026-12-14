// Bot de WhatsApp para GeBroker.
// - No responde nada hasta recibir la palabra clave.
// - Con la palabra clave, toma el número de quien escribe (sin código de país)
//   y hace login en el backend con usuario = contraseña = número.
// - Si el login funciona, abre una sesión con menú; si no, no responde nada.
// - La sesión se cierra tras N minutos sin mensajes o con la palabra de salida.
import path from "node:path";
import { fileURLToPath } from "node:url";
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  isJidGroup,
  isLidUser,
  isPnUser,
  jidDecode,
  useMultiFileAuthState,
} from "baileys";
import pino from "pino";
import qrcode from "qrcode-terminal";

import { config } from "./config.js";
import * as backend from "./backend.js";
import * as sesiones from "./sesiones.js";
import { MENU, textos, formatearResultados } from "./menu.js";

const carpetaBot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const carpetaSesionWhatsapp = path.join(carpetaBot, "auth_info");
const MAX_ANTIGUEDAD_SEG = 120; // ignora mensajes viejos que llegan al reconectar

let sock;

// Muestra solo los últimos 3 dígitos en la consola, para no dejar números completos en pantalla.
const ocultar = (numero) => "***" + String(numero).slice(-3);

function textoDe(msg) {
  const m = msg.message;
  if (!m) return "";
  return (m.conversation || m.extendedTextMessage?.text || "").trim();
}

// Obtiene el número de teléfono de quien escribió, sin código de país.
// WhatsApp a veces identifica a la persona con un "LID" en vez del número,
// por eso se revisan varias fuentes.
async function numeroDe(key) {
  let jidTelefono = null;
  if (isPnUser(key.remoteJid)) jidTelefono = key.remoteJid;
  else if (isPnUser(key.remoteJidAlt)) jidTelefono = key.remoteJidAlt;
  else if (isLidUser(key.remoteJid)) {
    jidTelefono = await sock.signalRepository?.lidMapping?.getPNForLID(key.remoteJid);
  }
  const digitos = jidDecode(jidTelefono || undefined)?.user?.replace(/\D/g, "");
  if (!digitos) return null;
  if (config.codigoPais && digitos.startsWith(config.codigoPais) && digitos.length > config.codigoPais.length + 5) {
    return digitos.slice(config.codigoPais.length);
  }
  return digitos;
}

async function enviar(jid, texto) {
  await sock.sendMessage(jid, { text: texto });
}

// Hace una consulta al backend; si el token venció, vuelve a hacer login y reintenta una vez.
async function consultarConSesion(numero, sesion, consulta) {
  try {
    return await consulta(sesion.token);
  } catch (err) {
    if (!(err instanceof backend.NoAutorizado)) throw err;
    const nuevoToken = await backend.login(numero);
    if (!nuevoToken) throw new backend.NoAutorizado();
    sesion.token = nuevoToken;
    return await consulta(sesion.token);
  }
}

async function manejarMensaje(msg) {
  const key = msg.key;
  if (!key || key.fromMe || !msg.message) return;
  if (!key.remoteJid || isJidGroup(key.remoteJid) || key.remoteJid === "status@broadcast") return;
  if (key.remoteJid.endsWith("@newsletter") || key.remoteJid.endsWith("@broadcast")) return;

  const marca = Number(msg.messageTimestamp || 0);
  if (marca && Date.now() / 1000 - marca > MAX_ANTIGUEDAD_SEG) return;

  const texto = textoDe(msg);
  if (!texto) return;

  const numero = await numeroDe(key);
  if (!numero) return;

  const jid = key.remoteJid;
  const sesion = sesiones.obtener(numero);

  // Sin sesión: solo se reacciona a la palabra clave. Todo lo demás se ignora.
  if (!sesion) {
    if (texto !== config.palabraClave) return;
    const token = await backend.login(numero);
    if (!token) {
      console.log(`Palabra clave desde ${ocultar(numero)}: sin usuario en el sistema, se ignora.`);
      return;
    }
    sesiones.abrir(numero, token, () => {
      console.log(`Sesión de ${ocultar(numero)} cerrada por inactividad.`);
      enviar(jid, textos.sesionVencida).catch(() => {});
    });
    console.log(`Sesión iniciada para ${ocultar(numero)}.`);
    await enviar(jid, textos.sesionIniciada);
    return;
  }

  // Con sesión abierta.
  sesiones.renovar(numero);
  const minuscula = texto.toLowerCase();

  if (minuscula === config.palabraSalir || (sesion.paso === "menu" && texto === "0")) {
    sesiones.cerrar(numero);
    console.log(`Sesión de ${ocultar(numero)} cerrada por el usuario.`);
    await enviar(jid, textos.sesionCerrada);
    return;
  }

  if (texto === config.palabraClave || minuscula === "menu" || minuscula === "menú") {
    sesion.paso = "menu";
    await enviar(jid, MENU);
    return;
  }

  try {
    if (sesion.paso === "menu") {
      if (texto === "1") {
        sesion.paso = "placa";
        await enviar(jid, textos.pedirPlaca);
      } else if (texto === "2") {
        sesion.paso = "compania";
        await enviar(jid, textos.pedirCompania);
      } else {
        await enviar(jid, textos.opcionInvalida);
      }
      return;
    }

    if (sesion.paso === "placa") {
      if (texto.replace(/\s/g, "").length < 3) {
        await enviar(jid, textos.placaCorta);
        return;
      }
      const filas = await consultarConSesion(numero, sesion, (t) => backend.buscarPolizas(texto, t));
      sesion.paso = "menu";
      await enviar(jid, formatearResultados(filas));
      return;
    }

    if (sesion.paso === "compania") {
      if (!/^\d+$/.test(texto)) {
        await enviar(jid, textos.companiaInvalida);
        return;
      }
      const filas = await consultarConSesion(numero, sesion, (t) => backend.numerosCompania(texto, t));
      sesion.paso = "menu";
      await enviar(jid, formatearResultados(filas));
      return;
    }
  } catch (err) {
    sesion.paso = "menu";
    if (err instanceof backend.NoAutorizado) {
      // El usuario ya no puede entrar al sistema (por ejemplo, fue desactivado).
      sesiones.cerrar(numero);
      await enviar(jid, textos.sesionCerrada);
      return;
    }
    console.error(`Error consultando el backend: ${err.message}`);
    await enviar(jid, textos.errorBackend + "\n\n" + MENU);
  }
}

async function iniciar() {
  const { state, saveCreds } = await useMultiFileAuthState(carpetaSesionWhatsapp);
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: "silent" }),
    markOnlineOnConnect: false,
    syncFullHistory: false,
    // El bot no necesita el historial de chats: no descargarlo evita trabajo y desconexiones.
    shouldSyncHistoryMessage: () => false,
  });
  const esteSocket = sock;
  let reconexionProgramada = false;

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      console.log("\nEscanea este código QR con el WhatsApp del número del bot");
      console.log("(WhatsApp > Dispositivos vinculados > Vincular un dispositivo):\n");
      qrcode.generate(qr, { small: true });
    }
    if (connection === "open") {
      console.log(`[${new Date().toLocaleTimeString()}] ✅ Bot conectado a WhatsApp. Esperando la palabra clave...`);
    }
    if (connection === "close") {
      // Evita reconectar dos veces por el mismo socket, o por uno que ya fue reemplazado.
      if (reconexionProgramada || esteSocket !== sock) return;
      reconexionProgramada = true;

      const codigo = lastDisconnect?.error?.output?.statusCode;
      const motivo = Object.keys(DisconnectReason).find((k) => DisconnectReason[k] === codigo) || "desconocido";
      const hora = new Date().toLocaleTimeString();

      if (codigo === DisconnectReason.loggedOut) {
        console.log(`[${hora}] ⚠️ Se cerró la sesión de WhatsApp. Borra la carpeta Whatsapp\\auth_info y vuelve a iniciar para escanear el QR.`);
        process.exit(1);
      }
      if (codigo === DisconnectReason.connectionReplaced) {
        console.log(`[${hora}] ⚠️ Otra copia del bot se conectó con este mismo número. Cierra las otras terminales del bot; esta se detiene.`);
        process.exit(1);
      }
      if (codigo === DisconnectReason.restartRequired) {
        // Normal justo después de escanear el QR o al terminar la primera sincronización.
        iniciar().catch(fatal);
        return;
      }
      console.log(`[${hora}] Conexión cerrada (motivo: ${motivo}, código ${codigo ?? "-"}), reconectando en 3 segundos...`);
      setTimeout(() => iniciar().catch(fatal), 3000);
    }
  });

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;
    for (const msg of messages) {
      try {
        await manejarMensaje(msg);
      } catch (err) {
        console.error(`Error procesando un mensaje: ${err.message}`);
      }
    }
  });
}

function fatal(err) {
  console.error("Error al iniciar el bot:", err.message);
  process.exit(1);
}

console.log(`Bot GeBroker iniciando. Backend: ${config.backendUrl}`);
iniciar().catch(fatal);
