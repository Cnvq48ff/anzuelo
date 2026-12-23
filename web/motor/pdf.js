// Lector mínimo de PDF: saca el texto y los enlaces, sin ejecutar nada del archivo.
import { inflar, limpiar, TOPE_TEXTO } from "./adjuntos.js";

const NOMBRES = { space: " ", period: ".", comma: ",", colon: ":", semicolon: ";", hyphen: "-", slash: "/", at: "@", underscore: "_", question: "?", questiondown: "¿", exclam: "!", exclamdown: "¡", dollar: "$", percent: "%", ampersand: "&", equal: "=", numbersign: "#", plus: "+", parenleft: "(", parenright: ")", quotesingle: "'", quotedbl: '"',
  zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ", udieresis: "ü", Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú", Ntilde: "Ñ", fi: "fi", fl: "fl", ff: "ff" };
class Nombre { constructor(v) { this.v = v; } }
class Ref { constructor(n) { this.n = n; } }
class Orden { constructor(v) { this.v = v; } }
const FIN = Symbol("fin"), CIERRA = Symbol("cierra");
const QUIZA = "\ue000";
const BLANCO = /[\0\t\n\f\r ]/, REGULAR = /[^\0\t\n\f\r ()<>[\]{}/%]/;

/** Lee un valor tras otro. Las cadenas quedan como texto de bytes (un carácter por byte). */
class Lector {
  constructor(s, i = 0) { this.s = s; this.i = i; }
  valor(nivel = 0) {
    const s = this.s;
    for (;;) {
      while (this.i < s.length && BLANCO.test(s[this.i])) this.i++;
      if (s[this.i] !== "%") break;
      while (this.i < s.length && !/[\r\n]/.test(s[this.i])) this.i++;
    }
    if (this.i >= s.length) return FIN;
    if (nivel > 40) throw new Error("PDF demasiado anidado");
    const c = s[this.i++];
    if (c === "/") return new Nombre(this.palabra().replace(/#([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))));
    if (c === "(") return this.cadena();
    if (c === "<" && s[this.i] !== "<") {
      const f = s.indexOf(">", this.i), h = s.slice(this.i, f < 0 ? s.length : f).replace(/[^0-9a-f]/gi, "");
      this.i = f < 0 ? s.length : f + 1;
      let r = "";
      for (let k = 0; k < h.length; k += 2) r += String.fromCharCode(parseInt(h.slice(k, k + 2).padEnd(2, "0"), 16));
      return r;
    }
    if (c === "[" || c === "<") {
      if (c === "<") this.i++;
      const l = [];
      for (;;) {
        const v = this.valor(nivel + 1);
        if (v === FIN || v === CIERRA) break;
        if (v instanceof Orden && v.v === "R" && l.length > 1) { l.pop(); l.push(new Ref(l.pop())); } else l.push(v);
      }
      if (c === "[") return l;
      const d = new Map();
      for (let k = 0; k + 1 < l.length; k += 2) if (l[k] instanceof Nombre) d.set(l[k].v, l[k + 1]);
      return d;
    }
    if (c === "]") return CIERRA;
    if (c === ">") { if (s[this.i] === ">") this.i++; return CIERRA; }
    if (!REGULAR.test(c)) return new Orden(c);
    this.i--;
    const p = this.palabra();
    return /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(p) ? Number(p) : new Orden(p);
  }
  palabra() { const a = this.i; while (this.i < this.s.length && REGULAR.test(this.s[this.i])) this.i++; return this.s.slice(a, this.i); }
  cadena() {
    let r = "", hondo = 1;
    while (this.i < this.s.length) {
      const c = this.s[this.i++];
      if (c === "\\") {
        const o = /^[0-7]{1,3}/.exec(this.s.slice(this.i, this.i + 3));
        if (o) { r += String.fromCharCode(parseInt(o[0], 8) & 255); this.i += o[0].length; continue; }
        const e = this.s[this.i++] ?? "";
        if (e === "\r" && this.s[this.i] === "\n") this.i++;
        r += { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f", "\n": "", "\r": "" }[e] ?? e;
      } else if (c === ")" && --hondo === 0) break;
      else { if (c === "(") hondo++; r += c; }
    }
    return r;
  }
}

const crudo = (b) => new TextDecoder("latin1").decode(b); // latin1 aquí es windows-1252: por eso se corrige abajo
const DE1252 = new Map(Array.from({ length: 32 }, (_, i) => [crudo(Uint8Array.of(128 + i)), String.fromCharCode(128 + i)]));
const bytesATexto = (b) => crudo(b).replace(/[^\0-\xff]/g, (c) => DE1252.get(c) ?? c);
const textoABytes = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const utf16 = (s) => { let r = ""; for (let i = 0; i + 1 < s.length; i += 2) r += String.fromCharCode(s.charCodeAt(i) * 256 + s.charCodeAt(i + 1)); return r; };
const numero = (s) => [...s].reduce((n, c) => n * 256 + c.charCodeAt(0), 0);

export async function leerPdf(bytes) {
  const s = bytesATexto(bytes), objetos = new Map();
  let gastado = 0;
  const abrir = async (o) => {
    if (!o?.datos) return "";
    const f = [ver(o.v.get("Filter"))].flat().map((x) => ver(x)?.v).filter(Boolean);
    if (!f.length) return o.datos;
    if (f.length > 1 || !["FlateDecode", "Fl"].includes(f[0])) return "";
    if (gastado > 30e6) throw new Error("PDF demasiado grande");
    const t = bytesATexto(await inflar(textoABytes(o.datos), "deflate", 8e6));
    gastado += t.length;
    return t;
  };
  const obj = (r) => (r instanceof Ref ? objetos.get(r.n) : undefined);
  const ver = (v, n = 0) => (v instanceof Ref && n < 10 ? ver(objetos.get(v.n)?.v, n + 1) : v);
  const mapa = (v) => { const m = ver(v); return m instanceof Map ? m : new Map(); };

  const re = /(\d{1,8})[\0\t\n\f\r ]{1,4}\d{1,5}[\0\t\n\f\r ]{1,4}obj/g;
  for (let m; (m = re.exec(s)) && objetos.size < 50000; ) {
    const lector = new Lector(s, re.lastIndex), v = lector.valor(), o = { v };
    let i = lector.i;
    while (i < s.length && BLANCO.test(s[i])) i++;
    if (v instanceof Map && s.startsWith("stream", i)) {
      i += 6; if (s[i] === "\r") i++; if (s[i] === "\n") i++;
      const largo = v.get("Length");
      let f = typeof largo === "number" && /^\s{0,3}endstream/.test(s.slice(i + largo, i + largo + 14)) ? i + largo : s.indexOf("endstream", i);
      if (f < 0) f = s.length;
      o.datos = s.slice(i, f);
      i = f;
    }
    objetos.set(Number(m[1]), o);
    re.lastIndex = Math.max(i, re.lastIndex);
  }
  if (/\/Encrypt[\0\t\n\f\r ]{0,4}(?:\d|<<)/.test(s)) return { cifrado: true, texto: "", enlaces: [] };
  for (const o of [...objetos.values()]) {
    if (!(o.v instanceof Map) || o.v.get("Type")?.v !== "ObjStm") continue;
    const t = await abrir(o), cab = new Lector(t), base = ver(o.v.get("First")), n = Math.min(ver(o.v.get("N")) || 0, 5000), sitios = [];
    for (let k = 0; k < n; k++) sitios.push([cab.valor(), cab.valor()]);
    for (const [num, pos] of sitios) if (typeof num === "number" && !objetos.has(num)) objetos.set(num, { v: new Lector(t, base + pos).valor() });
  }

  const paginas = [], vistas = new Set();
  const bajar = (r, herencia, n = 0) => {
    const p = ver(r);
    if (!(p instanceof Map) || vistas.has(p) || n > 30 || paginas.length >= 60) return;
    vistas.add(p);
    const rec = p.get("Resources") ?? herencia, hijos = ver(p.get("Kids"));
    if (Array.isArray(hijos)) hijos.forEach((h) => bajar(h, rec, n + 1)); else paginas.push([p, rec]);
  };
  for (const o of objetos.values()) if (o.v instanceof Map && o.v.get("Type")?.v === "Catalog") bajar(o.v.get("Pages"));

  const fuentes = new Map();
  const fuente = async (r) => {
    const f = ver(r);
    if (fuentes.has(f)) return fuentes.get(f);
    const g = { doble: mapa(r).get("Subtype")?.v === "Type0", mapa: null, dif: new Map() };
    const cmap = await abrir(obj(mapa(r).get("ToUnicode")));
    if (cmap) leerCmap(cmap, g);
    let k = 0;
    const dif = ver(mapa(mapa(r).get("Encoding")).get("Differences"));
    if (Array.isArray(dif)) for (const x of dif) if (typeof x === "number") k = x; else if (x instanceof Nombre) g.dif.set(k++, x.v.length === 1 ? x.v : NOMBRES[x.v] ?? "");
    fuentes.set(f, g);
    return g;
  };
  let sal = "", perdidas = 0;
  const poner = (g, t) => {
    if (g?.mapa) { const n = g.ancho; for (let i = 0; i < t.length; i += n) { const u = g.mapa.get(numero(t.slice(i, i + n))); u === undefined ? perdidas++ : (sal += u); } }
    else if (g?.doble) perdidas += t.length / 2;
    else for (const c of t) sal += g?.dif.get(c.charCodeAt(0)) ?? crudo(Uint8Array.of(c.charCodeAt(0)));
  };
  const salto = (c) => { if (!sal || /\s$/.test(sal)) return; if (sal.endsWith(QUIZA)) { if (c === QUIZA) return; sal = sal.slice(0, -1); } sal += c; };
  const dibujar = async (t, recursos, n = 0) => {
    const l = new Lector(t), pila = [], letras = mapa(mapa(recursos).get("Font")), formas = mapa(mapa(recursos).get("XObject"));
    let g = null, y = null, dibujos = 0;
    for (let v; (v = l.valor()) !== FIN && sal.length < TOPE_TEXTO; ) {
      if (!(v instanceof Orden)) { if (v !== CIERRA) pila.push(v); if (pila.length > 200) pila.shift(); continue; }
      const u = pila.at(-1);
      if (v.v === "Tf") g = await fuente(letras.get(pila.at(-2)?.v));
      else if (v.v === "Tj" && typeof u === "string") poner(g, u);
      else if ((v.v === "'" || v.v === '"') && typeof u === "string") { salto("\n"); poner(g, u); }
      else if (v.v === "TJ" && Array.isArray(u)) { for (const x of u) if (typeof x === "string") poner(g, x); else if (x < -180) salto(QUIZA); }
      else if (v.v === "Td" || v.v === "TD") Math.abs(u) > 1e-3 ? salto("\n") : pila.at(-2) > 0 && salto(QUIZA);
      else if (v.v === "T*") salto("\n");
      else if (v.v === "Tm") { if (y !== null && Math.abs(u - y) > 1) salto("\n"); else salto(QUIZA); y = u; }
      else if (v.v === "BT") salto("\n");
      else if (v.v === "BI") { const f = /\sEI\s/g; f.lastIndex = l.i; l.i = f.exec(t) ? f.lastIndex : t.length; }
      else if (v.v === "Do" && n < 4 && dibujos++ < 200) {
        const o = obj(formas.get(u?.v));
        if (o?.v instanceof Map && o.v.get("Subtype")?.v === "Form") await dibujar(await abrir(o), o.v.get("Resources") ?? recursos, n + 1);
      }
      pila.length = 0;
    }
  };
  const enlaces = new Set();
  for (const [p, rec] of paginas) {
    if (sal.length > TOPE_TEXTO * 2) break;
    const c = p.get("Contents"), partes = Array.isArray(ver(c)) ? ver(c) : [c];
    let t = "";
    for (const r of partes.slice(0, 200)) t += (await abrir(obj(r))) + "\n";
    if (sal) sal += "\n\n";
    const antes = sal;
    sal = "";
    await dibujar(t, rec);
    // Un hueco entre letras puede ser un espacio o solo ajuste fino. Si la página ya trae espacios de verdad, es ajuste.
    const conEspacios = (sal.match(/ /g)?.length ?? 0) > sal.length * 0.07;
    sal = antes + sal.replaceAll(QUIZA, conEspacios ? "" : " ");
    for (const a of [ver(p.get("Annots"))].flat().slice(0, 500)) {
      const u = ver(mapa(mapa(a).get("A")).get("URI"));
      if (typeof u === "string") enlaces.add(new TextDecoder().decode(textoABytes(u)).slice(0, 2000));
    }
  }
  return { texto: limpiar(sal.replace(/[\0-\x08\x0b\x0c\x0e-\x1f]/g, "")), enlaces: [...enlaces], perdidas };
}

function leerCmap(t, g) {
  const l = new Lector(t), m = new Map();
  let pila = [], ancho = g.doble ? 2 : 1;
  for (let v; (v = l.valor()) !== FIN; ) {
    if (!(v instanceof Orden)) { pila.push(v); continue; }
    if (v.v === "endcodespacerange" && typeof pila[0] === "string") ancho = pila[0].length || ancho;
    else if (v.v === "endbfchar") for (let i = 0; i + 1 < pila.length; i += 2) { if (typeof pila[i + 1] === "string") m.set(numero(String(pila[i])), utf16(pila[i + 1])); }
    else if (v.v === "endbfrange") for (let i = 0; i + 2 < pila.length; i += 3) {
      const a = numero(String(pila[i])), b = Math.min(numero(String(pila[i + 1])), a + 65535), d = pila[i + 2];
      if (m.size > 200000) break;
      for (let k = a; k <= b; k++) {
        if (Array.isArray(d)) { if (typeof d[k - a] === "string") m.set(k, utf16(d[k - a])); }
        else if (typeof d === "string" && d.length >= 2) { const u = utf16(d); m.set(k, u.slice(0, -1) + String.fromCharCode(u.charCodeAt(u.length - 1) + k - a)); }
      }
    }
    pila = [];
  }
  g.mapa = m; g.ancho = Math.min(ancho, 4);
}
