<p align="center">
  <a href="https://pilasconeso.pages.dev"><img src="marca/github/lampara.webp" width="100%" alt="Una luz baja sobre un mensaje falso de un banco y deja brillando lo sospechoso: la amenaza de bloqueo, la petición de datos y un enlace con una letra cirílica."></a>
</p>

<h1 align="center">Pilas con eso</h1>

<p align="center"><strong>Pega un mensaje sospechoso y mira qué partes parecen fraude o extorsión.</strong><br>
Gratis, sin cuenta y pensado para Colombia.</p>

<p align="center">
  <a href="https://pilasconeso.pages.dev"><strong>Usar la página: pilasconeso.pages.dev</strong></a><br>
  <a href="docs/consola.md">Herramienta para analistas</a> · <a href="#cómo-funciona">Cómo funciona</a> · <a href="README.en.md">English</a>
</p>

<p align="center">
  <a href="https://github.com/Cnvq48ff/anzuelo/actions/workflows/pruebas.yml"><img src="https://github.com/Cnvq48ff/anzuelo/actions/workflows/pruebas.yml/badge.svg" alt="Estado de las pruebas"></a>
</p>

## La letra que no se ve

En `bancоlombia.com.co` la primera «o» es cirílica. A simple vista el enlace es igual al del banco, pero lleva a otro sitio.
Pilas con eso compara cada letra con la tabla de confundibles de Unicode, marca la que no corresponde y explica por qué.

| Antes de revisar | Después |
|---|---|
| <img src="marca/github/celular-dia.png" width="360" alt="La página en un celular con un mensaje pegado"> | <img src="marca/github/celular-noche.png" width="360" alt="El resultado: «No respondas ni pagues», qué hacer ahora y las partes marcadas"> |

## Qué revisa

- **Direcciones:** letras de otros alfabetos, punycode, dominios casi iguales, marcas puestas como subdominio, `@`, IP
  disfrazadas, acortadores y descargas.
- **Mensajes de fraude:** suplantación de bancos y entidades, préstamos con anticipo, empleos e inversiones falsas.
- **Extorsión:** amenazas y cobros, sextorsión, falso familiar retenido y mensajes a nombre de grupos armados.

El resultado empieza por qué hacer, con las líneas 123 y 165 cuando hay amenaza. Después muestra cada parte marcada y su razón.
Nunca dice «es seguro»: si no encuentra nada, lo aclara como «sin señales».

## Archivos adjuntos

| Archivo | Cómo se lee |
|---|---|
| PDF, Word, correo (`.eml`), HTML, texto y chat exportado de WhatsApp | En el navegador, con lectores propios y sin dependencias. No se envía. También muestra a dónde lleva cada enlace. |
| Capturas y fotos | Un modelo de IA copia el texto. Antes, la persona ve la imagen, puede tapar partes y debe aceptar. |
| APK, EXE y otros programas | No se abren: la página avisa que no se instalen, aunque les hayan cambiado el nombre. |

Límites: no lee audios, videos, archivos con clave ni PDF escaneados. La IA puede copiar mal una palabra, y en una captura no se
distinguen las letras falsas de un enlace.

## Cómo funciona

```mermaid
flowchart LR
  A["Mensaje pegado o documento"] --> B["Reglas en el navegador"]
  B --> C["Resultado y qué hacer"]
  F["Captura"] -. "solo si la persona acepta" .-> G["La IA copia el texto"]
  G --> A
  C -. "solo si la persona acepta" .-> D["Texto enmascarado"]
  D --> E["Modelo abierto en Workers AI"]
  E -- "puede subir el riesgo, nunca bajarlo" --> C
```

| Decisión | Razón |
|---|---|
| El análisis corre en el navegador | El mensaje no sale del celular, salvo que la persona pida la opinión de la IA y vea antes el texto que se envía. |
| La IA no puede bajar el riesgo | Un mensaje puede traer órdenes escondidas para la IA (inyección de prompt, OWASP LLM01). |
| Se enmascaran correos, celulares, cédulas y tarjetas | El modelo no los necesita para opinar. |
| El servidor no guarda los textos | Tampoco los escribe en sus registros cuando algo falla. |
| CSP sin terceros ni código en línea | Sin publicidad, cookies ni fuentes externas. Lo único que sale es un aviso anónimo al contador de visitas: suma uno por día y nunca lleva el mensaje. |

En un experimento propio, un correo con texto invisible engañó a un modelo local **5 de 5 veces** cuando se le pegó sin
protección. Con las defensas del proyecto, el veredicto final siguió siendo «malicioso» en las 10 corridas.
[Ver el experimento](experimentos/resultados-inyeccion.md).

## Dos herramientas, un proyecto

| | Pilas con eso | Anzuelo |
|---|---|---|
| Para quién | Cualquier persona | Analistas |
| Dónde corre | Navegador | Consola, Python 3.10+ sin dependencias |
| Entrada | Mensajes y enlaces | Correos `.eml` y SMS |
| Salida | Qué hacer y qué se marcó | Informe con hash, IOCs y técnicas de MITRE ATT&CK |
| Código | [`web/`](web), [`functions/`](functions), [`worker/`](worker) | [`anzuelo/`](anzuelo), [guía](docs/consola.md) |

## Probarlo en tu computador

```bash
git clone https://github.com/Cnvq48ff/anzuelo.git && cd anzuelo
python3 -m http.server 8798 --bind 127.0.0.1 -d web     # la página, sin IA
npm test                                               # pruebas de la web y del servidor
python3 -m anzuelo muestras/01-bancolombia-clave.eml    # la herramienta de consola
python3 -m unittest discover -s pruebas                # sus pruebas
```

No hay nada que instalar aparte de Node 22+ y Python 3.10+.

## Límites

- Las reglas se ajustaron con mensajes inventados. Todavía no hay una medición con casos reales, así que habrá aciertos y errores.
- No abre los enlaces ni consulta listas de reputación: un sitio falso nuevo y sin rasgos raros puede pasar.
- Es una ayuda para decidir, no un dictamen. Ante una amenaza, llama al 123 o al 165 (GAULA).

**Lo que sigue:** revisar chats largos de WhatsApp y el código fuente de páginas falsas.

## Autor

Cristian Vaca, Bogotá · [Portafolio](https://vacadfir.dpdns.org) · [LinkedIn](https://www.linkedin.com/in/cristian-vaca-quiroga-44b29a3a4)

Construido con ayuda de Claude Code. Código con licencia [MIT](LICENSE); letra Overpass con licencia [OFL](web/fuentes/OFL-Overpass.txt).
Proyecto independiente, sin relación con las entidades que aparecen en los ejemplos. Todos los mensajes de muestra son inventados.
¿Encontraste una falla de seguridad? [Cómo avisar](SECURITY.md).
