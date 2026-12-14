# Bot de WhatsApp para GeBroker (Consultor)

Bot que permite a los trabajadores consultar el sistema desde WhatsApp.
Vive solo en esta carpeta. No modifica nada de Backend/, Frontend/ ni DB/,
y no escribe en la base de datos: solo llama a lo que el backend ya ofrece.

## Cómo funciona

1. El bot se conecta a WhatsApp con un número propio, escaneando un código QR (librería Baileys).
2. Un trabajador escribe la palabra clave (por ejemplo `GeBroker123`).
3. El bot toma el número de teléfono de quien escribe y hace login en el backend
   (`POST /auth/login`) con usuario = número y contraseña = número,
   sin código de país (por ejemplo `71234567`, no `59171234567`).
4. Si el login funciona, responde "Sesión iniciada" y muestra el menú.
   Si no, el bot no responde nada.
5. Cualquier otro mensaje de un número sin sesión se ignora.
6. La sesión se cierra sola tras 5 minutos sin mensajes, o si el trabajador escribe la palabra de salida.
7. Como el token del backend vence rápido, el bot vuelve a hacer login por su cuenta mientras la sesión siga activa.

## Menú (solo funciones que ya existen en el backend)

- 1. Buscar pólizas por placa, nombre u otro texto (`GET /polizas/buscar?texto=...`)
- 2. Ver números de una compañía (`GET /polizas/numero?compania_id=...`)
- 0. Cerrar sesión

## Estructura prevista

```
Whatsapp/
  README.md        este archivo
  package.json     dependencias propias del bot (separadas del backend)
  .env.example     ejemplo de configuración, sin datos reales
  .env             configuración real (no se sube a git)
  .gitignore       excluye .env, node_modules y la sesión de WhatsApp
  src/
    index.js       conexión a WhatsApp y recepción de mensajes
    backend.js     llamadas al backend (login, buscar)
    sesiones.js    quién tiene sesión abierta y el cierre a los 5 minutos
    menu.js        textos del menú y formato de las respuestas
```

La carpeta donde Baileys guarda la sesión de WhatsApp (`auth_info/`) es tan
sensible como una contraseña: nunca se sube a git.

## Configuración (.env)

```
BACKEND_URL=http://localhost:3000
PALABRA_CLAVE=GeBroker123
PALABRA_SALIR=salir
MINUTOS_INACTIVIDAD=5
CODIGO_PAIS=591
MAX_RESULTADOS=5
```

## Cómo arrancarlo (en CMD)

Primero el backend debe estar corriendo en otra terminal (`npm start` dentro de `Backend`).

```
cd C:\Users\Aux01\Documents\Consultor\Whatsapp
npm install
npm start
```

La primera vez aparece un código QR en la terminal. En el celular del número del bot:
WhatsApp > Dispositivos vinculados > Vincular un dispositivo, y escanear el QR.
La conexión queda guardada en `auth_info/`; las siguientes veces ya no pide QR.

Para detener el bot: Ctrl+C en su terminal.

## Notas

- Solo responde a chats privados; los grupos se ignoran.
- Al reiniciar el bot, todas las sesiones se cierran y hay que volver a enviar la palabra clave.
- Dentro de la sesión, `menu` vuelve a mostrar el menú.
