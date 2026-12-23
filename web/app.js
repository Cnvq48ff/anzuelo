import { analizar } from "./motor/mensajes.js";
import { resaltar } from "./motor/resaltar.js";
import { sello } from "./sello.js";
import { prepararAdjuntos } from "./adjuntar.js";
import { combinar, enmascarar, MAX_TEXTO } from "./motor/opinion.js";

const $ = (id) => document.getElementById(id);
/** Crea elementos siempre con textContent: lo que pega la persona nunca se interpreta como HTML. */
function el(tag, attrs = {}, ...hijos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) k === "class" ? (e.className = v) : e.setAttribute(k, v);
  e.append(...hijos.filter((h) => h !== null && h !== undefined));
  return e;
}

const EJEMPLOS = [
  ["Enlace con letras falsas", "Bancolombia: detectamos un ingreso inusual. Verifique su cuenta en https://bаnсоlоmbіа.com/ingreso"],
  ["Paquete retenido", "Su paquete está retenido por dirección incompleta. Actualice sus datos hoy mismo: https://envios-co.example.top/pago"],
  ["Amenaza por un cobro", "Pague hoy los 800 mil o vamos a su casa. Sabemos dónde trabaja. No llame a la policía."],
  ["Mensaje normal", "Hola ma, ya salí del trabajo. ¿Compro pan? Te consigno lo del recibo mañana."],
];
const TITULOS = { alto: "No respondas ni pagues", medio: "Desconfía de este mensaje", bajo: "Sin señales claras" };
const RIESGO = { alto: "Riesgo alto.", medio: "Riesgo medio.", bajo: "Riesgo bajo, pero no cero." };
let actual = null, iaDisponible = false, turno = 0, pausa;

const listaCon = (textos) => el("ol", {}, ...textos.map((t) => el("li", {}, t)));
const bloque = (titulo, ...hijos) => el("section", { class: "bloque" }, el("h2", {}, titulo), ...hijos);
const esExtorsion = (r, tipoIA) => r.modalidad?.tipo === "extorsion" || (tipoIA === "extorsion" && r.nivel !== "bajo");

function consejos(r, tipoIA) {
  if (esExtorsion(r, tipoIA)) {
    const c = ["Llama al 165 aunque ya hayas pagado.", "No borres nada. Guarda capturas, números, audios y comprobantes: sirven para la denuncia."];
    if (r.modalidad?.id === "retenido") c.unshift("Cuelga y llama a tu familiar al número de siempre. No des nombres ni datos: suelen completar la historia con lo que tú dices.");
    if (r.modalidad?.id === "sextorsion") c.push("No envíes más fotos ni dinero. No es tu culpa: habla con alguien de confianza. Si hay un menor de edad, reporta también en teprotejo.org.");
    else c.push("No enfrentes a quien te amenaza ni vayas a citas por tu cuenta.");
    return c;
  }
  if (r.nivel === "bajo") return ["Que no haya señales no significa que sea seguro. Esta herramienta puede equivocarse.",
    "Si te piden plata, claves o códigos, confirma por un canal que tú busques, no por el que viene en el mensaje."];
  return ["No abras el enlace, no respondas y no entregues claves ni códigos.",
    "Entra a la aplicación oficial, o escribe tú la dirección de la entidad, para comprobar si es cierto.",
    "Si ya diste datos o plata, llama a tu banco ahora para bloquear y guarda las pruebas. Puedes reportarlo en caivirtual.policia.gov.co."];
}

/** La dirección letra por letra, con las falsas marcadas. */
function notaDireccion(d) {
  const linea = el("p", { class: "letras", translate: "no" });
  const inicio = d.letras.length - [...(d.registrableVisible ?? "")].length;
  d.letras.forEach((l, i) => linea.append(l.rara ? el("mark", { title: `${l.alfabeto}, ${l.codigo}` }, l.c) : i < inicio ? el("span", { class: "tenue" }, l.c) : l.c));
  if (!d.letras.length) linea.append(d.entrada.slice(0, 120));
  const partes = [linea], raras = [...new Map(d.letras.filter((l) => l.rara).map((l) => [l.c, l])).values()].slice(0, 8);
  for (const h of d.hallazgos) partes.push(el("strong", {}, h.titulo), el("p", {}, h.detalle));
  if (raras.length) partes.push(el("p", {}, `Las letras marcadas (${raras.map((l) => l.c).join(", ")}) parecen normales, pero son de otro alfabeto: ${[...new Set(raras.map((l) => l.alfabeto))].join(" y ")}.`));
  if (d.oficial) partes.push(el("p", {}, `Coincide con una dirección oficial de ${d.oficial} en nuestra lista.`));
  else if (inicio > 0) partes.push(el("p", {}, "El dueño de la dirección lo indica el final: ", el("strong", { translate: "no" }, d.registrableVisible), "."));
  return partes;
}

function dibujar(r, opinion = null) {
  const fin = opinion ? combinar(r.nivel, opinion) : { nivel: r.nivel };
  const vista = { ...r, nivel: fin.nivel }, caja = $("resultado");
  const roturas = r.hallazgos.length + r.direcciones.reduce((n, d) => n + d.hallazgos.length, 0);
  const dibujo = el("canvas", { class: "sello", "aria-hidden": "true" });
  caja.className = fin.nivel;
  caja.replaceChildren(dibujo, el("div", { class: "veredicto" }, el("h2", { id: "veredicto" }, TITULOS[fin.nivel]),
    el("p", {}, RIESGO[fin.nivel], r.modalidad ? ` Se parece a: ${r.modalidad.nombre}.` : ""),
    esExtorsion(vista, opinion?.tipo) ? el("div", { class: "llamar" }, el("a", { href: "tel:123" }, el("strong", {}, "123"), "Si hay peligro ahora"), el("a", { href: "tel:165" }, el("strong", {}, "165"), "GAULA, extorsión. Gratis")) : null));

  // Las notas se numeran en el orden en que aparecen al leer el mensaje
  const trozos = resaltar(actual.texto.slice(0, 20000), r.hallazgos, r.direcciones);
  const total = r.hallazgos.length + r.direcciones.length, marcadas = trozos.map((t) => t.nota).filter((n) => n !== null);
  const orden = [...new Set([...marcadas, ...Array.from({ length: total }, (_, i) => i)])];
  const notas = orden.map((n) => {
    const h = r.hallazgos[n];
    return h ? [el("strong", {}, h.titulo), marcadas.includes(n) ? null : el("p", {}, h.detalle)] : notaDireccion(r.direcciones[n - r.hallazgos.length]);
  });
  const mensaje = el("div", { class: "mensaje", tabindex: "0", role: "region", "aria-label": "Tu mensaje, con las partes sospechosas marcadas" });
  for (const t of trozos) {
    const num = orden.indexOf(t.nota) + 1;
    mensaje.append(t.nota === null ? t.texto : el("a", { href: `#nota-${num}` }, el("mark", {}, t.texto), el("sup", {}, String(num))));
  }
  const tuMensaje = bloque(notas.length ? "Lo que marcamos" : "Tu mensaje", mensaje,
    r.recortado ? el("p", {}, "El texto era muy largo: solo se revisaron los primeros 20.000 caracteres.") : null,
    notas.length ? el("ol", { class: "notas" }, ...notas.map((n, i) => el("li", { id: `nota-${i + 1}` }, el("span", { class: "num", "aria-hidden": "true" }, String(i + 1)), el("div", {}, ...n.filter(Boolean))))) : null);

  caja.append(bloque("Qué hacer ahora", listaCon(consejos(vista, opinion?.tipo))), tuMensaje);
  tuMensaje.classList.add("tu-mensaje");
  if (opinion) {
    caja.append(bloque("Opinión de la IA", el("p", {}, `Ve ${{ alto: "riesgo alto", medio: "riesgo medio", bajo: "riesgo bajo" }[opinion.riesgo]}${opinion.modalidad ? ` (${opinion.modalidad})` : ""}. ${fin.motivo}`),
      opinion.manipulacion ? el("p", {}, "El mensaje intenta darle órdenes a la IA. Eso es una mala señal.") : null, el("ul", {}, ...opinion.razones.map((x) => el("li", {}, x)))));
  } else if (iaDisponible) {
    const b = el("button", { type: "button", class: "principal", id: "pedir-ia" }, "Pedir opinión a la IA");
    b.addEventListener("click", abrirDialogo);
    caja.append(bloque("¿Te quedó la duda?", el("p", {}, "Una IA puede notar cosas que las reglas no ven. Antes de enviar nada te mostramos el texto y tú decides."), el("div", { class: "acciones" }, b), el("p", { class: "estado", id: "estado-ia", role: "status" })));
  }
  caja.hidden = false;
  sello(dibujo, actual.texto, roturas);
}

/** Apaga la luz del día y pasa la lámpara de arriba abajo. Sin soporte o con movimiento reducido, cambia de una vez. */
function lampara(encender, cambio) {
  const hacer = () => { cambio(); document.documentElement.classList.toggle("lampara", encender); document.querySelector('meta[name="theme-color"]').content = encender ? "#1b0f52" : "#d3e8dd"; };
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) hacer();
  else document.startViewTransition(hacer).ready.catch(() => {}); // si se interrumpe, el resultado ya quedó puesto
}

function revisar() {
  const texto = $("texto").value;
  turno++;
  $("error").textContent = texto.trim() ? "" : "La hoja está vacía. Pega primero el mensaje o el enlace.";
  $("limpiar").hidden = !texto;
  if (!texto.trim()) { apagar(); $("texto").focus(); return; }
  actual = { texto, r: analizar(texto) };
  lampara(true, () => {
    dibujar(actual.r);
    $("resultado").focus({ preventScroll: true });
    $("resultado").scrollIntoView({ block: "start" });
  });
}

function apagar() {
  $("resultado").replaceChildren();
  $("resultado").hidden = true;
  document.documentElement.classList.remove("lampara");
  document.querySelector('meta[name="theme-color"]').content = "#d3e8dd";
}

function abrirDialogo() {
  $("texto-ia").value = enmascarar(actual.texto).slice(0, MAX_TEXTO);
  $("acepto").checked = false;
  $("enviar-ia").disabled = true;
  $("dialogo-ia").showModal();
}

async function pedirOpinion() {
  const mio = turno, { r } = actual, texto = $("texto-ia").value;
  const senales = [...new Set([...r.hallazgos, ...r.direcciones.flatMap((d) => d.hallazgos)].map((h) => h.id))];
  $("dialogo-ia").close();
  const boton = $("pedir-ia"), estado = $("estado-ia");
  boton.disabled = true;
  estado.textContent = "La IA está leyendo el mensaje…";
  let error = "La IA no respondió. El resultado de arriba sigue siendo válido.";
  try {
    const resp = await fetch("api/opinion", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texto, senales, acepto: true }), signal: AbortSignal.timeout(45000) });
    const d = await resp.json();
    if (mio !== turno) return;
    if (resp.ok) { dibujar(r, d); $("resultado").focus({ preventScroll: true }); return; }
    if (d.error) error = d.error;
  } catch { if (mio !== turno) return; }
  boton.disabled = false;
  estado.textContent = error;
}

const adjuntos = prepararAdjuntos({
  agregar(texto) {
    const caja = $("texto");
    caja.value = [caja.value.trim(), texto].filter(Boolean).join("\n\n");
    caja.dispatchEvent(new Event("input"));
  },
  hayIA: () => iaDisponible,
  turno: () => turno,
});
$("formulario").addEventListener("submit", (e) => { e.preventDefault(); revisar(); });
$("limpiar").addEventListener("click", () => { turno++; actual = null; $("texto").value = ""; $("texto-ia").value = ""; adjuntos.limpiar(); apagar(); sello($("sello"), ""); $("limpiar").hidden = true; $("error").textContent = ""; $("texto").focus(); });
$("texto").addEventListener("input", (e) => { $("limpiar").hidden = !e.target.value; $("error").textContent = ""; clearTimeout(pausa); pausa = setTimeout(() => sello($("sello"), $("texto").value), 180); });
for (const [nombre, texto] of EJEMPLOS) {
  const b = el("button", { type: "button" }, nombre);
  b.addEventListener("click", () => { $("texto").value = texto; sello($("sello"), texto); revisar(); });
  $("ejemplos").append(b);
}
$("acepto").addEventListener("change", (e) => { $("enviar-ia").disabled = !e.target.checked; });
$("cancelar-ia").addEventListener("click", () => $("dialogo-ia").close());
$("enviar-ia").addEventListener("click", pedirOpinion);

// Solo pregunta si la IA está configurada; no manda nada de lo que se pegó.
fetch("api/estado").then((r) => (r.ok ? r.json() : null)).then((d) => { iaDisponible = d?.ia === true; if (iaDisponible && actual && !$("pedir-ia")) dibujar(actual.r); }).catch(() => {});
sello($("sello"), $("texto").value);
