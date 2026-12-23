// Dibuja un grabado de seguridad (guilloché) a partir del mensaje: cada texto da un dibujo distinto.
// Es un adorno con sentido, no una prueba: las roturas son las señales que ya encontró el motor.
function azar(texto) {
  let h = 2166136261;
  for (let i = 0; i < Math.min(texto.length, 4000); i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619);
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function trazar(lienzo, texto, roturas, apertura) {
  const lado = lienzo.clientWidth;
  if (!lado) return;
  const dpr = Math.min(devicePixelRatio || 1, 2), c = lienzo.getContext("2d"), estilo = getComputedStyle(lienzo);
  const tintas = [estilo.getPropertyValue("--tinta-a"), estilo.getPropertyValue("--tinta-b")], alarma = estilo.getPropertyValue("--tinta-rota");
  if (lienzo.width !== Math.round(lado * dpr)) lienzo.width = lienzo.height = Math.round(lado * dpr);
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, lado, lado);
  c.translate(lado / 2, lado / 2);
  const r = azar(texto), petalos = 5 + Math.floor(r() * 7), finos = petalos * (2 + Math.floor(r() * 3));
  const a = (.1 + r() * .09) * apertura, b = (.035 + r() * .05) * apertura, giro = (1.2 + r() * 2.6) * apertura, R = lado * .4;
  const cortes = Array.from({ length: Math.min(roturas, 7) }, (_, i) => ({ c: (i + .2 + r() * .6) / Math.min(roturas, 7) * Math.PI * 2, w: .1 + r() * .13, d: (r() < .5 ? -1 : 1) * (.05 + r() * .06) }));
  const lineas = lado < 520 ? 20 : 30, pasos = 540;
  c.lineWidth = lado < 520 ? .8 : 1;
  for (let k = 0; k < 2; k++) for (let i = 0; i <= lineas; i++) {
    const t = i / lineas; let previo;
    for (let p = 0; p <= pasos; p++) {
      const g = p / pasos * Math.PI * 2, corte = cortes.find((x) => Math.abs(g - x.c) < x.w);
      const radio = R * (.26 + .74 * t) * (1 + a * Math.sin(petalos * g + k * Math.PI + t * giro) + b * Math.cos(finos * g - t * giro * 2)) + (corte ? corte.d * R : 0);
      if (p === 0 || corte !== previo) { if (p) c.stroke(); c.beginPath(); c.strokeStyle = corte ? alarma : tintas[k]; c.moveTo(Math.cos(g) * radio, Math.sin(g) * radio); }
      else c.lineTo(Math.cos(g) * radio, Math.sin(g) * radio);
      previo = corte;
    }
    c.stroke();
  }
}

const quieto = matchMedia("(prefers-reduced-motion: reduce)"), vivos = new Map();
/** Dibuja el sello; si se permite movimiento, el grabado se abre desde un círculo liso. */
export function sello(lienzo, texto, roturas = 0) {
  const marca = {}, inicio = performance.now();
  vivos.set(lienzo, { marca, texto, roturas });
  const paso = (ahora) => {
    if (vivos.get(lienzo)?.marca !== marca) return;
    const t = quieto.matches ? 1 : Math.min(1, Math.max(0, ahora - inicio) / 700);
    trazar(lienzo, texto, roturas, 1 - (1 - t) ** 4);
    if (t < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}
let espera;
addEventListener("resize", () => { clearTimeout(espera); espera = setTimeout(() => { for (const [l, v] of vivos) l.isConnected ? trazar(l, v.texto, v.roturas, 1) : vivos.delete(l); }, 120); });
