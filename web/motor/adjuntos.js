// Convierte un archivo adjunto en texto, dentro del navegador. Mira el contenido, no solo el nombre: un delincuente puede cambiarlo.
import { leerPdf } from "./pdf.js";

export const TOPE_ARCHIVO = 12e6, TOPE_TEXTO = 20000;
const PELIGRO = /\.(?:apk|xapk|apks|apkm|aab|exe|msi|bat|cmd|com|scr|pif|js|jse|vbs|vbe|wsf|hta|ps1|jar|lnk|reg|iso|img|dmg|pkg)$/i;
const MEDIOS = /\.(?:mp3|m4a|aac|ogg|opus|wav|amr|mp4|mov|avi|mkv|webm|3gp)$/i;
// trimEnd y no una expresión regular: con millones de espacios, la expresión se cuelga
export const limpiar = (t) => t.replace(/\r\n?/g, "\n").split("\n").map((l) => l.trimEnd()).join("\n").replace(/\n{3,}/g, "\n\n").trim();
const falla = (aviso) => ({ tipo: "error", aviso });

/** Descomprime con tope, para que un archivo diminuto no llene la memoria. Si viene dañado, entrega lo que alcanzó a leer. */
export async function inflar(bytes, formato, tope) {
  const d = new DecompressionStream(formato), e = d.writable.getWriter(), lector = d.readable.getReader(), partes = [];
  e.write(bytes).catch(() => {}); e.close().catch(() => {});
  let total = 0;
  try {
    for (let r; !(r = await lector.read()).done; ) {
      partes.push(r.value);
      if ((total += r.value.length) > tope) { lector.cancel().catch(() => {}); throw new RangeError("tope"); }
    }
  } catch (x) { if (x instanceof RangeError) throw x; }
  const sal = new Uint8Array(total);
  let i = 0;
  for (const p of partes) { sal.set(p, i); i += p.length; }
  return sal;
}

export function decodificar(b, juego) {
  if (b[0] === 0xff && b[1] === 0xfe) juego = "utf-16le"; else if (b[0] === 0xfe && b[1] === 0xff) juego = "utf-16be";
  if (juego) try { return new TextDecoder(juego).decode(b); } catch { /* nombre inventado */ }
  try { return new TextDecoder("utf-8", { fatal: true }).decode(b); } catch { return new TextDecoder("windows-1252").decode(b); }
}

function abrirZip(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.length);
  let f = b.length - 22;
  while (f >= 0 && f > b.length - 65558 && v.getUint32(f, true) !== 0x06054b50) f--;
  if (f < 0 || v.getUint32(f, true) !== 0x06054b50) return null;
  const lista = [];
  let i = v.getUint32(f + 16, true);
  for (let n = v.getUint16(f + 10, true); n > 0 && i + 46 <= b.length && v.getUint32(i, true) === 0x02014b50; n--) {
    const ln = v.getUint16(i + 28, true);
    lista.push({ nombre: decodificar(b.subarray(i + 46, i + 46 + ln)), cifrado: (v.getUint16(i + 8, true) & 1) === 1, metodo: v.getUint16(i + 10, true), comp: v.getUint32(i + 20, true), tam: v.getUint32(i + 24, true), pos: v.getUint32(i + 42, true) });
    i += 46 + ln + v.getUint16(i + 30, true) + v.getUint16(i + 32, true);
  }
  const leer = async (e) => {
    if (!e || e.pos + 30 > b.length) return "";
    const a = e.pos + 30 + v.getUint16(e.pos + 26, true) + v.getUint16(e.pos + 28, true), d = b.subarray(a, a + e.comp);
    return decodificar(e.metodo === 0 ? d.subarray(0, 8e6) : e.metodo === 8 ? await inflar(d, "deflate-raw", 8e6) : new Uint8Array());
  };
  return { lista, leer, de: (nombre) => lista.find((e) => e.nombre === nombre) };
}

const ENTIDADES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ", Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú", Ntilde: "Ñ", uuml: "ü", iquest: "¿", iexcl: "¡", zwnj: "\u200c", shy: "\u00ad" };
const entidades = (t) => t.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]{2,8}));/gi, (todo, d, h, n) => {
  if (n) return ENTIDADES[n] ?? todo;
  const c = d ? Number(d) : parseInt(h, 16);
  return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : "";
});

/** HTML a texto, sin interpretarlo. Muestra a dónde lleva cada enlace, que es lo que un correo falso esconde. */
export function textoDeHtml(h) {
  let sal = "", saltar = "", href = null, desde = 0;
  const cerrar = () => { if (href && !sal.slice(desde).includes(href)) sal += ` (${href}) `; href = null; };
  h.split("<").forEach((p, i) => {
    if (i === 0) { sal += entidades(p); return; }
    const f = p.indexOf(">"), tag = /^\/?[a-z0-9]{1,20}/i.exec(p)?.[0].toLowerCase() ?? "";
    if (saltar) {
      if (saltar === "--" ? !p.includes("-->") : tag !== "/" + saltar) return;
      sal += entidades(p.slice(saltar === "--" ? p.indexOf("-->") + 3 : f + 1)); saltar = ""; return;
    }
    if (p.startsWith("!--")) { if (p.includes("-->")) sal += entidades(p.slice(p.indexOf("-->") + 3)); else saltar = "--"; return; }
    if (f < 0) return;
    if (["script", "style", "title", "template"].includes(tag)) { if (!p.slice(0, f).endsWith("/")) saltar = tag; return; }
    if (tag === "a") { cerrar(); const m = /\shref\s{0,5}=\s{0,5}(?:"([^"]{0,2000})"|'([^']{0,2000})'|([^\s"'>]{1,2000}))/i.exec(p.slice(0, 6000)); const u = entidades(m?.[1] ?? m?.[2] ?? m?.[3] ?? "").trim(); if (/^(?:https?:|\/\/)/i.test(u)) { href = u; desde = sal.length; } }
    else if (tag === "/a") cerrar();
    else if (/^\/?(?:br|p|div|tr|li|h[1-6]|table|ul|ol|blockquote)$/.test(tag)) sal += "\n";
    else if (tag === "/td") sal += " ";
    sal += entidades(p.slice(f + 1)).replace(/\s+/g, " ");
  });
  cerrar();
  return limpiar(sal.replace(/ {2,}/g, " ").replace(/\n +/g, "\n"));
}

const deBase64 = (t) => { try { return Uint8Array.from(atob(t.replace(/[^A-Za-z0-9+/]/g, "").replace(/^((?:.{4})*).$/s, "$1")), (c) => c.charCodeAt(0)); } catch { return new Uint8Array(); } };
const deImprimible = (t) => Uint8Array.from(t.replace(/=[ \t]{0,20}\n/g, "").replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))), (c) => c.charCodeAt(0) & 255);
const cabecera = (v) => v.replace(/\?=\s{1,20}=\?/g, "?==?").replace(/=\?([\w-]{1,30})\?([bq])\?([^?]{0,2000})\?=/gi, (_, j, q, t) => decodificar(/b/i.test(q) ? deBase64(t) : deImprimible(t.replace(/_/g, " ")), j.toLowerCase()));

function leerCorreo(b) {
  // Un carácter por byte; cada parte se decodifica después con su propio alfabeto
  let s = "";
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  s = s.replace(/\r\n?/g, "\n");
  const planos = [], htmls = [], adjuntos = [];
  let partes = 0;
  const parte = (t, nivel) => {
    if (nivel > 6 || partes++ > 60) return {};
    const c = t.indexOf("\n\n"), cab = {}, cuerpo = c < 0 ? "" : t.slice(c + 2);
    for (const l of t.slice(0, c < 0 ? t.length : c).slice(0, 100000).replace(/\n[ \t]+/g, " ").split("\n")) { const k = l.indexOf(":"); if (k > 0) cab[l.slice(0, k).toLowerCase()] ??= l.slice(k + 1).trim(); }
    const tipo = (cab["content-type"] ?? "text/plain").toLowerCase(), limite = /boundary\s{0,3}=\s{0,3}(?:"([^"]{1,200})"|([^\s;]{1,200}))/i.exec(cab["content-type"] ?? "");
    const nombre = /name\s{0,3}=\s{0,3}(?:"([^"]{1,200})"|([^\s;]{1,200}))/i.exec(`${cab["content-disposition"] ?? ""} ${cab["content-type"] ?? ""}`);
    if (tipo.startsWith("multipart/") && limite) ("\n" + cuerpo).split("\n--" + (limite[1] ?? limite[2])).slice(1).forEach((x) => { if (!x.startsWith("--")) parte(x.replace(/^[^\n]*\n/, ""), nivel + 1); });
    else if (nombre) adjuntos.push(cabecera(nombre[1] ?? nombre[2]));
    else if (tipo.startsWith("message/rfc822")) parte(cuerpo, nivel + 1);
    else if (tipo.startsWith("text/")) {
      const m = (cab["content-transfer-encoding"] ?? "").toLowerCase(), j = /charset\s{0,3}=\s{0,3}"?([\w-]{1,30})/.exec(tipo)?.[1];
      const d = decodificar(m === "base64" ? deBase64(cuerpo) : m === "quoted-printable" ? deImprimible(cuerpo) : Uint8Array.from(cuerpo, (x) => x.charCodeAt(0)), j);
      tipo.startsWith("text/html") ? htmls.push(textoDeHtml(d)) : planos.push(d);
    }
    return cab;
  };
  const cab = parte(s, 0), dato = (k) => cabecera(decodificar(Uint8Array.from(cab[k] ?? "", (x) => x.charCodeAt(0))));
  return { texto: limpiar([cab.from && `De: ${dato("from")}`, cab["reply-to"] && `Responder a: ${dato("reply-to")}`, cab.subject && `Asunto: ${dato("subject")}`, "", ...(htmls.length ? htmls : planos)].filter((x) => x !== undefined).join("\n")), adjuntos };
}

const parrafos = (x) => entidades(x.split("<").map((p, i) => {
  if (i === 0) return p;
  const f = p.indexOf(">"), tag = /^\/?[\w:]{1,20}/.exec(p)?.[0];
  return (tag === "w:tab" ? " " : tag === "w:br" || tag === "/w:p" ? "\n" : "") + (f < 0 ? "" : p.slice(f + 1));
}).join(""));

/** @returns {Promise<{tipo:"texto"|"imagen"|"peligro"|"error", texto?:string, aviso?:string}>} */
export async function leerAdjunto(nombre, b) {
  if (!b.length) return falla("El archivo está vacío.");
  if (b.length > TOPE_ARCHIVO) return falla("El archivo pesa más de 12 MB. Adjunta una captura o copia el texto.");
  const inicio = String.fromCharCode(...b.subarray(0, 1024)), marca = inicio.slice(4, 12), zip = inicio.startsWith("PK") ? abrirZip(b) : null;
  if (PELIGRO.test(nombre) || inicio.startsWith("MZ") || inicio.startsWith("\x7fELF") || zip?.lista.some((e) => e.nombre === "AndroidManifest.xml" || PELIGRO.test(e.nombre))) return { tipo: "peligro" };
  if (/^(?:\x89PNG|\xff\xd8\xff|GIF8|BM)/.test(inicio) || (inicio.startsWith("RIFF") && inicio.slice(8, 12) === "WEBP") || /^ftyp(?:heic|heix|mif1|msf1|avif)/.test(marca)) return { tipo: "imagen" };
  if (MEDIOS.test(nombre) || marca.startsWith("ftyp") || inicio.startsWith("OggS") || inicio.startsWith("ID3")) return falla("No podemos leer audios ni videos. Escribe en la hoja lo que dice.");
  try {
    if (inicio.includes("%PDF-")) {
      const p = await leerPdf(b);
      if (p.cifrado) return falla("El PDF tiene clave. Ábrelo solo si confías en quien lo mandó, y adjunta una captura.");
      const faltan = p.enlaces.filter((u) => !p.texto.includes(u));
      if (p.texto.length < 15 || p.perdidas > p.texto.length) return faltan.length ? ajustar(faltan.join("\n"), "Solo pudimos leer los enlaces del PDF. Adjunta una captura para revisar el texto.") : falla("No encontramos texto en el PDF: parece una foto. Adjunta una captura.");
      return ajustar(p.texto + (faltan.length ? `\n\nEnlaces del archivo:\n${faltan.join("\n")}` : ""));
    }
    if (inicio.startsWith("PK")) {
      if (!zip) return falla("El archivo está dañado o incompleto.");
      const doc = zip.de("word/document.xml");
      if (zip.lista.some((e) => e.cifrado)) return falla("El archivo tiene clave. Los delincuentes las usan para que no se pueda revisar: no lo abras si no lo esperabas.");
      if (doc) {
        const enl = [...(await zip.leer(zip.de("word/_rels/document.xml.rels"))).matchAll(/Target="(https?:[^"]{1,2000})"[^>]{0,200}TargetMode="External"/g)].map((m) => entidades(m[1]));
        const t = parrafos(await zip.leer(doc)), faltan = [...new Set(enl)].filter((u) => !t.includes(u));
        return ajustar(t + (faltan.length ? `\n\nEnlaces del archivo:\n${faltan.join("\n")}` : ""));
      }
      const chat = zip.lista.filter((e) => /\.txt$/i.test(e.nombre)).sort((x, y) => y.tam - x.tam)[0];
      return chat ? ajustar(await zip.leer(chat)) : falla("No sabemos leer lo que trae este archivo comprimido. Adjunta una captura o copia el texto.");
    }
    if (inicio.startsWith("\xd0\xcf\x11\xe0") || inicio.startsWith("{\\rtf") || inicio.startsWith("Rar!") || inicio.startsWith("7z")) return falla("No sabemos leer este tipo de archivo. Adjunta una captura o copia el texto.");
    if (/\.eml$/i.test(nombre) || /^(?:Delivered-To|Received|Return-Path|From|MIME-Version|X-[\w-]{1,40}): /m.test(inicio) && /^(?:From|Received|Return-Path): /im.test(inicio)) {
      const c = leerCorreo(b);
      return ajustar(c.texto, c.adjuntos.some((n) => PELIGRO.test(n)) ? "El correo trae un programa adjunto. No lo abras." : "");
    }
    if (!/^(?:\xff\xfe|\xfe\xff)/.test(inicio) && inicio.includes("\0")) return falla("No sabemos leer este tipo de archivo. Adjunta una captura o copia el texto.");
    const t = decodificar(b);
    return ajustar(/^\s*<(?:!doctype html|html|head|body)/i.test(t.slice(0, 2000)) || /\.html?$/i.test(nombre) ? textoDeHtml(t) : t);
  } catch (e) {
    return falla(e instanceof RangeError ? "El archivo es demasiado grande por dentro. Adjunta una captura o copia el texto." : "No pudimos leer el archivo. Adjunta una captura o copia el texto.");
  }
}

function ajustar(texto, aviso = "") {
  let t = limpiar(texto);
  if (!t) return falla("No encontramos texto en el archivo.");
  if (t.length > TOPE_TEXTO) {
    const chat = (t.slice(0, 6000).match(/^\u200e?\[?\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4},? /gm)?.length ?? 0) > 2; // en un chat, la trampa suele estar al final
    t = chat ? t.slice(-TOPE_TEXTO).replace(/^[^\n]*\n/, "") : t.slice(0, TOPE_TEXTO);
    aviso = `${aviso} Era muy largo: tomamos ${chat ? "los últimos mensajes" : "la primera parte"}.`.trim();
  }
  return { tipo: "texto", texto: t, aviso };
}
