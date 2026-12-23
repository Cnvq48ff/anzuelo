// Ubica en el texto original las frases que encontró el motor, para marcarlas donde la persona las leyó.
import { esqueleto, sinTildes } from "./direcciones.js";

/** Versión plana del texto (sin tildes ni invisibles) con el índice original de cada letra. */
function plano(texto) {
  let s = ""; const idx = [];
  const poner = (t, i) => { for (const c of t) { if (/[ \t]/.test(c) && s.endsWith(" ")) continue; const x = c === "\t" ? " " : c; s += x; for (let k = 0; k < x.length; k++) idx.push(i); } };
  for (const m of texto.matchAll(/[\p{L}\p{M}]+|[^\p{L}\p{M}]/gu)) {
    const mezcla = /\p{Script=Latin}/u.test(m[0]) && /[\p{Script=Cyrillic}\p{Script=Greek}]/u.test(m[0]);
    let i = m.index;
    for (const c of m[0]) {
      if (!/[\u00AD\u061C\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/u.test(c)) poner(sinTildes(mezcla ? esqueleto(c) : c), i);
      i += c.length;
    }
  }
  return { s, idx };
}

/** Devuelve trozos en orden: { texto, nota } donde nota es la posición del hallazgo (o null). */
export function resaltar(texto, hallazgos, direcciones) {
  const { s, idx } = plano(texto), tramos = [];
  hallazgos.forEach((h, n) => {
    const frase = h.frase ?? "", p = frase ? s.indexOf(frase) : -1;
    if (p >= 0) tramos.push({ de: idx[p], a: p + frase.length < idx.length ? idx[p + frase.length] : texto.length, nota: n });
  });
  direcciones.forEach((d, n) => {
    const p = d.puntaje >= 12 ? texto.indexOf(d.entrada) : -1;
    if (p >= 0) tramos.push({ de: p, a: p + d.entrada.length, nota: hallazgos.length + n });
  });
  tramos.sort((x, y) => x.de - y.de || y.a - x.a);
  const salida = []; let pos = 0;
  for (const t of tramos) {
    if (t.de < pos || t.a <= t.de) continue;
    if (t.de > pos) salida.push({ texto: texto.slice(pos, t.de), nota: null });
    // Un espacio final no forma parte de la frase
    const trozo = texto.slice(t.de, t.a), limpio = trozo.trimEnd();
    salida.push({ texto: limpio, nota: t.nota });
    pos = t.de + limpio.length;
  }
  if (pos < texto.length) salida.push({ texto: texto.slice(pos), nota: null });
  return salida;
}
