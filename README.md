# Giftcards

App de tarjetas navideñas en español. La vista previa se actualiza al escribir. Al crear una tarjeta, se genera un enlace corto y un QR vectorial para descargar o imprimir. La persona que recibe el QR puede abrirlo sin cuenta.

## Ejecutar localmente

Requiere Node.js 24. Ejecuta `npm ci` y `npm start`. Abre http://localhost:3000.

## Coolify

Usa el Dockerfile en la raíz, expón el puerto 3000, configura el dominio `https://instagra.click` y monta un volumen persistente en `/app/data`. Ajusta `PUBLIC_URL` si cambias el dominio. SQLite guarda las tarjetas en ese volumen. Conserva el volumen y sus copias de seguridad para mantener operativos los QR ya impresos.

Cualquier persona con el enlace de una tarjeta puede verla. Los enlaces usan identificadores aleatorios y la app no publica una lista de tarjetas.

## Sugerencias de mensajes

En Coolify, agrega `OPENAI_API_KEY` como secreto disponible en tiempo de ejecución y vuelve a desplegar. `OPENAI_MODEL` es opcional y usa `gpt-5-mini` por defecto. El servidor solicita mensajes genéricos, sin enviar nombres, dedicatorias ni otros datos del formulario. El editor usa mensajes de muestra si falta la clave, falla la API o se alcanzan 60 solicitudes de IA en un día UTC.

## Mis tarjetas

Configura `GIFTCARDS_OWNER_PASSWORD` en Coolify (mínimo 12 caracteres, solo en tiempo de ejecución) y vuelve a desplegar. La sección muestra todas las tarjetas guardadas en la instalación, incluidas las anteriores a esta función. Los QR descargados conservan las URL originales.
