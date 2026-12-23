# AGENTS.md · Anzuelo (para cualquier IA o persona que trabaje aquí)

- Proyecto de Cristian Vaca. Responder y documentar en español; README.en.md es la versión en inglés.
- Python estándar, sin dependencias. Antes de añadir una, auditarla (skill `auditor-seguridad`) y explicársela al autor.
- Pruebas: `python3 -m unittest discover -s pruebas -v` deben pasar siempre. Si cambias pesos de reglas, revisa que
  las 7 muestras sigan dando lo esperado (`muestras/LEEME.md`).
- Muestras: solo sintéticas, con dominios inventados o de documentación (`example.org`, 203.0.113.0/24). **Nunca** subir
  correos reales: si analizas uno, va en `reales/` o `informes/` (ignorados por git).
- La IA nunca decide sola: no cambies `ia.combinar` para que la IA pueda bajar un veredicto «malicioso».
- **Versión web (0.2):** `web/motor/` es el motor (JavaScript sin dependencias, igual en navegador y Node), `worker/` el
  servidor de IA, `pruebas-web/` sus pruebas (`npm test`). Marcas en `web/motor/marcas.js`. `confundibles.js` se genera, no se edita.
  Reglas: nunca decir «es seguro»; nunca `innerHTML` con texto de la persona; no registrar textos en el servidor; toda
  regla nueva lleva un caso fraudulento y uno normal en las pruebas; vigilar expresiones regulares lentas.
- **Adjuntos:** `web/motor/adjuntos.js` y `pdf.js` leen documentos en el navegador (nunca se envían); `web/adjuntar.js` maneja el botón y el permiso; `/api/leer` copia el
  texto de una captura y exige `acepto`. Nunca enviar una imagen sin mostrarla y sin la casilla. Todo lector nuevo lleva su archivo hostil en `adjuntos.test.mjs`.
- **Diseño web («la lámpara»):** el mensaje se revisa como un billete. De día, papel de seguridad (#d3e8dd) con grabado en dos tintas que
  `web/sello.js` genera a partir del texto; al revisar, un tubo de luz baja y la página queda en violeta (#1b0f52, clase `lampara`) con lo
  sospechoso brillando (#e9ff70). Las roturas del grabado = señales del motor; es adorno, no prueba. No imitar billetes reales. Letra Overpass
  (OFL); el mensaje va en la letra del sistema. Primero el veredicto y qué hacer, luego el detalle. «Sin señales» nunca en verde.
- **Publicación:** página en Pages (`wrangler.toml`, `web/`, `functions/api` es solo un puente) e IA en `worker/wrangler.toml` sin dirección pública. Dirección elegida: `pilasconeso.pages.dev`
  (sale en `web/index.html`, `web/404.html` y `publicar.sh`). Tras publicar: `./publicar.sh comprobar`. Logo y guía: `marca/kit/`.
- **Nombre público: «Pilas con eso»**. «Anzuelo» queda para la herramienta de Python, la carpeta y el repositorio.
- Publicar solo con `./publicar.sh` y con permiso del autor. Usa una sesión de Cloudflare propia
