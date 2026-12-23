// Botón «Adjuntar archivo». Los documentos se leen aquí mismo; una captura solo sale del equipo si la persona la ve y acepta.
import { leerAdjunto, TOPE_ARCHIVO } from "./motor/adjuntos.js";

const $ = (id) => document.getElementById(id);
const LADO = 1600, PESO = 900_000, MAXIMO = 3;

/** @param {{agregar:(t:string)=>void, hayIA:()=>boolean, turno:()=>number}} pagina */
export function prepararAdjuntos({ agregar, hayIA, turno }) {
  const lista = $("adjuntos"), lienzo = $("foto"), ctx = lienzo.getContext("2d");
  let imagen = null, tapados = [], trazo = null, resolver = null, ocupado = false;

  const avisar = (nombre, texto, clase = "") => {
    const li = document.createElement("li"), b = document.createElement("strong");
    b.textContent = nombre.length > 60 ? `${nombre.slice(0, 40)}…${nombre.slice(-15)}` : nombre;
    li.className = clase; li.append(b, " ", texto);
    lista.append(li);
    return li;
  };

  async function recibir(archivos) {
    if (ocupado || !archivos.length) return;
    ocupado = true;
    $("adjuntar").disabled = true;
    lista.replaceChildren();
    $("error").textContent = "";
    const mio = turno();
    try {
      for (const a of [...archivos].slice(0, MAXIMO)) {
        const li = avisar(a.name, "Leyendo…");
        const r = a.size > TOPE_ARCHIVO ? { tipo: "error", aviso: "El archivo pesa más de 12 MB. Adjunta una captura o copia el texto." }
          : await a.arrayBuffer().then((b) => leerAdjunto(a.name, new Uint8Array(b))).catch(() => ({ tipo: "error", aviso: "No pudimos abrir el archivo." }));
        if (mio !== turno()) return;
        li.remove();
        if (r.tipo === "texto") { agregar(r.texto); avisar(a.name, `Texto agregado. El archivo no salió de tu equipo. ${r.aviso ?? ""}`.trim()); }
        else if (r.tipo === "peligro") avisar(a.name, "Es un programa. No lo abras ni lo instales: los bancos y las entidades no mandan programas por mensaje. Si ya lo instalaste, apaga los datos y el wifi, y llama a tu banco desde otro teléfono.", "grave");
        else if (r.tipo === "imagen") await leerImagen(a, mio);
        else avisar(a.name, r.aviso, "falla");
      }
      if (archivos.length > MAXIMO) avisar("Faltaron archivos.", `Puedes adjuntar ${MAXIMO} a la vez.`, "falla");
    } finally { ocupado = false; $("adjuntar").disabled = false; $("archivo").value = ""; }
  }

  async function leerImagen(archivo, mio) {
    try { imagen = await createImageBitmap(archivo); } catch { avisar(archivo.name, "Tu navegador no puede abrir esta imagen. Haz una captura de pantalla y adjúntala.", "falla"); return; }
    // El código QR se lee en el equipo, si el navegador sabe hacerlo
    let qr = [];
    if ("BarcodeDetector" in window) qr = await new window.BarcodeDetector({ formats: ["qr_code"] }).detect(imagen).then((l) => l.map((x) => x.rawValue).filter(Boolean), () => []);
    if (mio !== turno()) return;
    if (qr.length) { agregar(qr.join("\n").slice(0, 4000)); avisar(archivo.name, "Leímos el código QR en tu equipo y lo agregamos."); }
    if (!hayIA()) { if (!qr.length) avisar(archivo.name, "Ahora no podemos leer capturas. Copia el texto y pégalo en la hoja.", "falla"); return; }

    const datos = await pedirPermiso();
    if (mio !== turno()) return;
    if (!datos) { if (!qr.length) avisar(archivo.name, "No se envió."); return; }
    const li = avisar(archivo.name, "La IA está leyendo la captura…");
    let texto = "", error = "La IA no pudo leer la captura. Copia el texto y pégalo en la hoja.";
    try {
      const r = await fetch("api/leer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ imagen: datos, acepto: true }), signal: AbortSignal.timeout(60000) });
      const d = await r.json();
      if (r.ok) { texto = d.texto; if (!texto) error = "La IA no encontró texto en la imagen."; } else if (d.error) error = d.error;
    } catch { /* queda el aviso general */ }
    if (mio !== turno()) return;
    li.remove();
    if (!texto) { avisar(archivo.name, error, "falla"); return; }
    agregar(texto);
    avisar(archivo.name, "Texto agregado. Compáralo con tu captura: la IA puede equivocarse. En una imagen tampoco se notan las letras falsas de un enlace; si puedes copiarlo sin abrirlo, pégalo también.");
  }

  // Ventana de permiso: muestra la imagen exacta que se enviará y deja tapar partes
  function pintar() {
    const e = Math.min(1, LADO / Math.max(imagen.width, imagen.height), 1080 / Math.min(imagen.width, imagen.height));
    // una captura larga necesita más alto para que la letra se lea
    const f = imagen.height > imagen.width * 1.4 ? Math.min(1, 2200 / imagen.height, 1080 / imagen.width) : e;
    const an = Math.max(1, Math.round(imagen.width * f)), al = Math.max(1, Math.round(imagen.height * f));
    if (lienzo.width !== an || lienzo.height !== al) { lienzo.width = an; lienzo.height = al; }
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, an, al);
    ctx.drawImage(imagen, 0, 0, an, al);
    ctx.fillStyle = "#000";
    for (const [x, y, X, Y] of trazo ? [...tapados, trazo] : tapados) ctx.fillRect(Math.min(x, X), Math.min(y, Y), Math.abs(X - x), Math.abs(Y - y));
    $("destapar").hidden = !tapados.length;
  }
  function pedirPermiso() {
    tapados = []; trazo = null;
    $("acepto-foto").checked = false;
    $("enviar-foto").disabled = true;
    pintar();
    $("dialogo-foto").returnValue = "";
    $("dialogo-foto").showModal();
    return new Promise((r) => { resolver = r; });
  }
  async function comprimir() {
    for (const q of [0.85, 0.7, 0.5, 0.3]) {
      const b = await new Promise((r) => lienzo.toBlob(r, "image/jpeg", q)); // volver a dibujarla también borra la ubicación y los datos ocultos
      if (b && b.size <= PESO) return new Promise((r) => { const l = new FileReader(); l.onload = () => r(String(l.result).split(",")[1]); l.onerror = () => r(null); l.readAsDataURL(b); });
    }
    return null;
  }
  const punto = (e) => { const c = lienzo.getBoundingClientRect(); return [(e.clientX - c.left) * lienzo.width / c.width, (e.clientY - c.top) * lienzo.height / c.height]; };
  lienzo.addEventListener("pointerdown", (e) => { lienzo.setPointerCapture(e.pointerId); const p = punto(e); trazo = [...p, ...p]; });
  lienzo.addEventListener("pointermove", (e) => { if (trazo) { [trazo[2], trazo[3]] = punto(e); pintar(); } });
  lienzo.addEventListener("pointerup", () => { if (trazo && Math.abs(trazo[2] - trazo[0]) > 6 && Math.abs(trazo[3] - trazo[1]) > 6) tapados.push(trazo); trazo = null; pintar(); });
  lienzo.addEventListener("pointercancel", () => { trazo = null; pintar(); });
  $("destapar").addEventListener("click", () => { tapados = []; pintar(); $("acepto-foto").focus(); });
  $("acepto-foto").addEventListener("change", (e) => { $("enviar-foto").disabled = !e.target.checked; });
  $("cancelar-foto").addEventListener("click", () => $("dialogo-foto").close());
  $("enviar-foto").addEventListener("click", () => { if ($("acepto-foto").checked) $("dialogo-foto").close("enviar"); });
  $("dialogo-foto").addEventListener("close", async () => {
    const datos = $("dialogo-foto").returnValue === "enviar" ? await comprimir() : null;
    lienzo.width = lienzo.height = 1; imagen?.close(); imagen = null; tapados = [];
    resolver?.(datos); resolver = null;
  });

  $("adjuntar").addEventListener("click", () => $("archivo").click());
  $("archivo").addEventListener("change", (e) => recibir([...e.target.files]));
  $("texto").addEventListener("paste", (e) => { const f = [...(e.clipboardData?.files ?? [])]; if (f.length && !e.clipboardData.getData("text/plain")) { e.preventDefault(); recibir(f); } });
  // Soltar un archivo fuera de la hoja haría que el navegador lo abriera: aquí se recibe en toda la página
  const conArchivos = (e) => e.dataTransfer?.types.includes("Files");
  addEventListener("dragover", (e) => { if (conArchivos(e)) e.preventDefault(); });
  addEventListener("drop", (e) => { if (conArchivos(e)) { e.preventDefault(); if (!document.querySelector("dialog[open]")) recibir([...e.dataTransfer.files]); } });
  return { limpiar: () => lista.replaceChildren() };
}
