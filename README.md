# Dashboard de Encuestas (Millas · Tababela)
Sin dependencias: solo requiere Node 18 o superior. `node server.js` y abra http://localhost:3000
Usuario inicial: `eficacia`. La contraseña inicial no está en el código, solo su hash scrypt.

## Seguridad
- El dashboard (`private/`) y los datos (`/api/data`) solo se entregan con sesión válida; sin sesión, `/` muestra el login y la API responde 401.
- Sesiones: id aleatorio de 256 bits en cookie HttpOnly, SameSite=Strict, Secure bajo HTTPS, caducidad de 8 h, cierre de sesión en el servidor.
- Bloqueo tras 5 intentos fallidos por IP durante 15 minutos. Cabeceras de seguridad y CSP.
- Cambiar usuario o clave: `node hash.js NUEVA_CLAVE` y defina `APP_USER` y `APP_PASS_HASH` como variables de entorno en el hosting.
- Importante: use HTTPS (lo dan Render, Railway, Fly.io) y cambie la clave inicial, pues fue compartida por chat.

## Publicar (ejemplo Render.com)
1. Suba esta carpeta a un repositorio de GitHub.
2. En Render: New > Web Service > conecte el repo. Runtime Node, Build command vacío, Start command `node server.js`.
3. Variables: `NODE_ENV=production`, `APP_PASS_HASH` (opcional, para otra clave).
4. Render entrega un enlace https://su-app.onrender.com.

## Actualizar la base de encuestas
Reemplace `data/encuestas.csv` por el nuevo export (mismas columnas, separador `;`, codificación Latin-1) y vuelva a desplegar (commit + push). El servidor relee el archivo si cambia, sin tocar el código. Si se sube un CSV nuevo directamente al servidor, no hace falta reiniciar.
Nota: el hosting gratuito tiene disco temporal, por eso los cambios deben hacerse en el repositorio.
