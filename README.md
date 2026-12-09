# Giftcards

App de tarjetas navideñas en español. La vista previa se actualiza al escribir. Al crear una tarjeta, se genera un enlace corto y un QR vectorial para descargar o imprimir. La persona que recibe el QR puede abrirlo sin cuenta.

## Ejecutar localmente

Requiere Node.js 24. Ejecuta `npm ci` y `npm start`. Abre http://localhost:3000.

## Coolify

Usa el Dockerfile en la raíz, expón el puerto 3000, configura el dominio `https://instagra.click` y monta un volumen persistente en `/app/data`. Ajusta `PUBLIC_URL` si cambias el dominio. SQLite guarda las tarjetas en ese volumen. Conserva el volumen y sus copias de seguridad para mantener operativos los QR ya impresos.

Cualquier persona con el enlace de una tarjeta puede verla. Los enlaces usan identificadores aleatorios y la app no publica una lista de tarjetas.
