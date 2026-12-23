// Análisis de direcciones: todo ocurre con el texto. Nunca se abre ni se consulta el enlace.
import { CONFUNDIBLES } from "./confundibles.js";
import { MARCAS } from "./marcas.js";

const ACORTADORES = new Set(["bit.ly", "tinyurl.com", "t.co", "cutt.ly", "is.gd", "rb.gy", "shorturl.at", "acortar.link",
  "ow.ly", "tiny.cc", "s.id", "rebrand.ly", "t.ly", "goo.su", "goo.gl", "n9.cl", "lc.cx", "v.gd"]);
const TLD_RIESGO = new Set(["top", "xyz", "click", "shop", "online", "site", "live", "link", "vip", "icu", "sbs", "cfd", "buzz",
  "lat", "bio", "cc", "store", "rest", "monster", "cyou", "zip", "mov", "info", "tk", "ml", "ga", "cf", "gq"]);
// Sitios donde cualquiera publica una página gratis: el dueño de la página no es el dueño del dominio.
const HOSTING = ["github.io", "web.app", "firebaseapp.com", "vercel.app", "netlify.app", "pages.dev", "workers.dev", "blogspot.com",
  "weebly.com", "wixsite.com", "wordpress.com", "000webhostapp.com", "ngrok-free.app", "ngrok.io", "glitch.me", "duckdns.org",
  "repl.co", "replit.app", "onrender.com", "herokuapp.com", "webflow.io", "godaddysites.com", "square.site", "trycloudflare.com"];
const SEGUNDO_NIVEL = new Set(["com", "gov", "org", "edu", "net", "mil", "co", "nom", "gob"]);
const TLD_SUELTO = "com|co|net|org|info|top|xyz|click|shop|online|site|live|link|app|vip|icu|cc|ly|io|store|lat|bio|sbs|cfd|buzz|dev|page|gd|gy|at|cyou|monster|rest|su|cl|mx|es|pe|ec|br|ar";
const PALABRAS_GANCHO = /(?:login|ingres|clave|verific|validar|segur|actualiz|desbloque|token|sucursal|transferenc|premio|bono|subsidio|multa|comparendo|paquete)/;
const INVISIBLES = /[\u00AD\u061C\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/gu;

export const sinTildes = (s) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
export const quitarInvisibles = (s) => s.replace(INVISIBLES, "");
export const defang = (s) => s.replace(/^http/i, "hxxp").replaceAll(".", "[.]");

/** Convierte cada letra a la latina que aparenta: «bаnсо» (cirílico) → «banco». */
export function esqueleto(s) {
  let r = "";
  for (const c of s.normalize("NFKC").toLowerCase()) {
    if (CONFUNDIBLES.has(c)) { r += CONFUNDIBLES.get(c); continue; }
    for (const b of c.normalize("NFKD")) if (!/\p{M}/u.test(b)) r += CONFUNDIBLES.get(b) ?? b;
  }
  return r;
}

const ALFABETOS = ["Latin", "Cyrillic", "Greek", "Armenian", "Hebrew", "Arabic", "Cherokee", "Georgian", "Thai", "Han", "Hiragana", "Katakana", "Hangul", "Devanagari"]
  .map((n) => [n, new RegExp(`\\p{Script=${n}}`, "u")]);
const NOMBRE_ALFABETO = { Latin: "latino modificado", Cyrillic: "cirílico (ruso)", Greek: "griego", Armenian: "armenio", Hebrew: "hebreo", Arabic: "árabe", Cherokee: "cheroqui", Georgian: "georgiano" };
export function alfabeto(c) {
  if (!/\p{L}/u.test(c)) return null;
  return ALFABETOS.find(([, re]) => re.test(c))?.[0] ?? "otro";
}

/** Decodifica una etiqueta punycode (RFC 3492). */
export function decodificarPunycode(etiqueta) {
  if (!/^xn--/i.test(etiqueta)) return etiqueta;
  const s = etiqueta.slice(4).toLowerCase();
  const corte = s.lastIndexOf("-");
  const salida = corte > 0 ? [...s.slice(0, corte)].map((c) => c.codePointAt(0)) : [];
  let n = 128, i = 0, sesgo = 72, pos = corte > 0 ? corte + 1 : 0;
  while (pos < s.length) {
    const previo = i;
    for (let w = 1, k = 36; ; k += 36) {
      const c = s.charCodeAt(pos++);
      const d = c >= 97 && c <= 122 ? c - 97 : c >= 48 && c <= 57 ? c - 22 : 99;
      if (d === 99) return etiqueta;
      i += d * w;
      const t = k <= sesgo ? 1 : k >= sesgo + 26 ? 26 : k - sesgo;
      if (d < t) break;
      w *= 36 - t;
    }
    const largo = salida.length + 1;
    let delta = previo === 0 ? Math.floor(i / 700) : Math.floor((i - previo) / 2);
    delta += Math.floor(delta / largo);
    let k = 0;
    for (; delta > 455; k += 36) delta = Math.floor(delta / 35);
    sesgo = k + Math.floor((36 * delta) / (delta + 38));
    n += Math.floor(i / largo);
    i %= largo;
    if (n > 0x10ffff) return etiqueta;
    salida.splice(i++, 0, n);
  }
  return String.fromCodePoint(...salida);
}

export function registrable(host) {
  if (/^[\d.]+$/.test(host) || host.startsWith("[")) return host;
  const h = HOSTING.find((x) => host.endsWith("." + x));
  const p = host.split(".");
  if (h) return p.slice(-(h.split(".").length + 1)).join(".");
  if (p.length >= 3 && p.at(-1).length === 2 && SEGUNDO_NIVEL.has(p.at(-2))) return p.slice(-3).join(".");
  return p.slice(-2).join(".");
}

const esOficial = (host, marca) => marca.dominios.some((d) => host === d || host.endsWith("." + d));
export const marcaOficial = (host) => MARCAS.find((m) => esOficial(host, m)) ?? null;

/** Distancia de edición que cuenta dos letras cambiadas de lugar como un solo error. */
export function distancia(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1]));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}

const leet = (s) => s.replace(/[013457]/g, (c) => ({ 0: "o", 1: "l", 3: "e", 4: "a", 5: "s", 7: "t" })[c]);

/** Busca una marca dentro de una etiqueta del dominio. */
function marcaEn(etiqueta) {
  const plana = etiqueta.replaceAll("-", "");
  const partes = etiqueta.split(/[-\d]+/).filter(Boolean);
  for (const m of MARCAS) for (const c of m.claves) {
    if (plana === c) return { marca: m, clave: c, modo: "igual" };
    if (m.palabra ? partes.includes(c) : plana.includes(c)) return { marca: m, clave: c, modo: "contiene" };
  }
  for (const m of MARCAS) for (const c of m.claves) {
    if (m.palabra || c.length < 5) continue;
    for (const p of new Set([plana, leet(plana), leet(plana).replaceAll("rn", "m").replaceAll("vv", "w"), ...etiqueta.split("-").map(leet)])) {
      if (p === c || (p.length >= 5 && distancia(p, c) <= (c.length >= 8 ? 2 : 1))) return { marca: m, clave: c, modo: "parecida" };
    }
  }
  return null;
}

/** Saca enlaces, dominios sueltos y correos de un texto, aunque vengan «desactivados» (hxxp, [.]). */
export function extraerDirecciones(texto) {
  const t = texto.replace(/h[x*]{2}p(s?):/gi, "http$1:").replace(/\[\.\]|\(\.\)|\{\.\}/g, ".").replace(/\[:\]/g, ":").replace(/\[@\]/g, "@");
  const vistos = new Map();
  const limpiar = (u) => u.replace(/[.,;:!?)»”"'’\]}>*_]+$/u, "");
  const agregar = (u) => { const l = limpiar(u); if (l && !vistos.has(l)) vistos.set(l, l); };
  const resto = t.replace(/(?:https?:\/\/|www\.)[^\s<>"«»“”{}]+/giu, (u) => { agregar(u); return " "; });
  const correos = [];
  const sinCorreos = resto.replace(/(?<![\p{L}\p{N}._%+-])[\p{L}\p{N}._%+-]{1,64}@((?:[\p{L}\p{N}-]{1,63}\.)+[\p{L}]{2,})/gu, (c) => { correos.push(limpiar(c)); return " "; });
  const inv = "\\u200B-\\u200F\\u2060\\uFEFF\\u00AD";
  const suelto = new RegExp(`(?<![\\p{L}\\p{N}${inv}@.\\/-])((?:[\\p{L}\\p{N}${inv}-]{1,80}\\.)+(?:${TLD_SUELTO}|xn--[a-z0-9-]+))(?![\\p{L}\\p{N}-])(?:[/?#][^\\s<>"«»“”]*)?`, "giu");
  for (const x of sinCorreos.matchAll(suelto)) agregar(x[0]);
  // Con una ruta detrás, cualquier terminación cuenta (p. ej. «algo.me/abc»)
  for (const x of sinCorreos.matchAll(/(?<![\p{L}\p{N}@./-])(?:[\p{L}\p{N}-]{1,80}\.)+\p{L}{2,}\/[^\s<>"«»“”]+/giu)) agregar(x[0]);
  // Si todo el texto es una sola dirección, se acepta tal cual
  const solo = t.trim();
  if (!vistos.size && !correos.length && /^[^\s@]+\.[\p{L}-]{2,}\.?$/u.test(solo)) agregar(solo);
  return { urls: [...vistos.values()].slice(0, 25), correos: [...new Set(correos)].slice(0, 25) };
}

const H = (id, peso, titulo, detalle) => ({ id, peso, titulo, detalle });

export function analizarDireccion(entrada) {
  const cruda = entrada.trim();
  const sinInv = quitarInvisibles(cruda);
  const h = [];
  const base = { entrada: cruda, host: "", hostVisible: "", registrable: "", letras: [], oficial: null, marca: null, hallazgos: h, puntaje: 0 };
  const conEsquema = /^[a-z][a-z0-9+.-]*:\/\//i.test(sinInv) ? sinInv : "http://" + sinInv;
  let u;
  try { u = new URL(conEsquema); } catch {
    h.push(H("ilegible", 25, "La dirección está mal formada", "Un navegador no la entendería así escrita. Puede venir cortada o estar alterada a propósito."));
    return { ...base, puntaje: 25 };
  }
  const host = u.hostname.replace(/\.$/, "").toLowerCase();
  const etiquetas = host.split(".");
  const visibles = etiquetas.map(decodificarPunycode);
  const hostVisible = visibles.join(".");
  const reg = registrable(host);
  const nReg = reg.split(".").length;
  const oficial = marcaOficial(host);
  const r = { ...base, host, hostVisible, registrable: reg, registrableVisible: visibles.slice(-nReg).join("."), oficial: oficial?.nombre ?? null };

  if (sinInv !== cruda) h.push(H("invisibles", 30, "Tiene caracteres invisibles", "Alguien metió letras que no se ven dentro de la dirección, casi siempre para esquivar filtros."));

  const esIP = /^\d+\.\d+\.\d+\.\d+$/.test(host) || host.startsWith("[");
  if (esIP) {
    const disfrazada = !conEsquema.includes(host);
    h.push(H("ip", disfrazada ? 45 : 30, "Lleva a un número en vez de un nombre",
      disfrazada ? `Está escrita de forma rara para esconder que va a ${defang(host)}.` : "Las entidades serias usan su nombre, no una dirección IP."));
  }

  if (u.username || u.password) {
    const antes = decodeURIComponentSeguro(u.username);
    const marca = !oficial && marcaEn(esqueleto(antes).split(/[./]/)[0]);
    h.push(H("arroba", marca ? 65 : 35, "Usa «@» para esconder el destino real",
      `Lo que está antes de la «@» («${antes.slice(0, 60)}») es adorno. El enlace lleva a ${defang(hostVisible)}.`));
  }

  // Letra por letra: alfabetos mezclados y letras que imitan a otras
  const letras = [];
  visibles.forEach((et, i) => {
    if (i) letras.push({ c: ".", rara: false });
    for (const c of et) {
      const parece = esqueleto(c);
      const rara = c.codePointAt(0) > 127 && parece !== c;
      letras.push({ c, rara, parece: rara ? parece : null, alfabeto: rara ? NOMBRE_ALFABETO[alfabeto(c)] ?? "otro alfabeto" : null,
        codigo: rara ? "U+" + c.codePointAt(0).toString(16).toUpperCase().padStart(4, "0") : null });
    }
  });
  r.letras = letras;
  const esq = visibles.map(esqueleto);
  const nucleo = esq[esq.length - nReg];
  const nucleoVisible = visibles[visibles.length - nReg];
  const ajenas = [...nucleoVisible].filter((c) => alfabeto(c) && alfabeto(c) !== "Latin");
  const mezcla = visibles.some((et) => new Set([...et].map(alfabeto).filter(Boolean)).size > 1 && [...et].some((c) => alfabeto(c) === "Latin"));
  const imitaMarca = !oficial && !esIP && marcaEn(nucleo) && nucleo !== nucleoVisible;
  // La ñ y las tildes del español son normales; solo se marcan si el nombre imita a una entidad.
  if (!imitaMarca) for (const l of letras) if (/[áéíóúüñ]/.test(l.c)) Object.assign(l, { rara: false, parece: null, alfabeto: null, codigo: null });
  const cambiadas = letras.filter((l) => l.rara);

  if (!oficial && !esIP) {
    const encontrada = marcaEn(nucleo);
    if (encontrada && cambiadas.length && nucleo !== nucleoVisible) {
      r.marca = encontrada.marca.nombre;
      h.push(H("letras_falsas", 80, `Imita a ${encontrada.marca.nombre} con letras falsas`,
        `Se lee «${esq.slice(-nReg).join(".")}», pero ${cambiadas.length === 1 ? "1 letra es de otro alfabeto o está modificada" : cambiadas.length + " letras son de otro alfabeto o están modificadas"}.`));
    } else if (encontrada) {
      r.marca = encontrada.marca.nombre;
      const of = encontrada.marca.dominios[0];
      if (encontrada.modo === "parecida") h.push(H("casi_igual", 65, `Se parece mucho a ${encontrada.marca.nombre}, pero no es`, `Dice «${nucleoVisible}» en vez de «${encontrada.clave}». La dirección oficial es ${of}.`));
      else if (encontrada.modo === "igual") h.push(H("otra_terminacion", encontrada.marca.palabra ? 20 : 40, `Usa el nombre de ${encontrada.marca.nombre} con otra terminación`, `No está en nuestra lista de direcciones oficiales. La que conocemos es ${of}.`));
      else h.push(H("nombre_con_adorno", encontrada.marca.palabra ? 30 : 60, `Usa el nombre de ${encontrada.marca.nombre} en una dirección ajena`, `Cualquiera puede registrar «${r.registrableVisible}». La oficial es ${of}.`));
    } else if (mezcla) {
      h.push(H("alfabetos_mezclados", 45, "Mezcla letras de varios alfabetos", "Las direcciones normales no combinan letras latinas con cirílicas o griegas en la misma palabra."));
    } else if (ajenas.length && /^[a-z0-9-]+$/.test(nucleo) && ajenas.length === [...nucleoVisible].filter((c) => /\p{L}/u.test(c)).length) {
      h.push(H("todo_ajeno", 20, "Parece escrita en letras latinas, pero no lo está", `Se lee «${nucleo}» y todas sus letras son de otro alfabeto.`));
    }

    // La marca aparece antes del dominio real: bancolombia.com.co.algo.xyz
    if (!encontrada) {
      const sub = esq.slice(0, -nReg).map(marcaEn).find(Boolean);
      if (sub) {
        r.marca = sub.marca.nombre;
        h.push(H("subdominio", sub.marca.palabra ? 35 : 65, `Pone «${sub.clave}» adelante para confundir`,
          `El dueño real de la dirección es lo último: ${defang(r.registrableVisible)}. No es de ${sub.marca.nombre}.`));
      } else {
        const ruta = esqueleto(decodeURIComponentSeguro(u.pathname)).split(/[/._]/).filter(Boolean).map((p) => marcaEn(p)).find((x) => x && !x.marca.palabra && x.modo !== "parecida");
        if (ruta) { r.marca = ruta.marca.nombre; h.push(H("marca_en_ruta", 12, `Menciona a ${ruta.marca.nombre} en un sitio ajeno`, `La página está en ${defang(r.registrableVisible)}. Puede ser una noticia o una copia falsa.`)); }
      }
    }
    if (ACORTADORES.has(host.replace(/^www\./, ""))) h.push(H("acortador", 25, "Es un enlace acortado", "No deja ver a dónde lleva de verdad. Un banco no necesita esconder su dirección."));
    if (TLD_RIESGO.has(host.split(".").at(-1))) h.push(H("terminacion", 12, `Termina en «.${host.split(".").at(-1)}»`, "Es una terminación barata que se usa mucho en fraudes, aunque también la usan sitios honestos."));
    if (HOSTING.some((x) => host.endsWith("." + x))) h.push(H("hosting_gratis", 10, "Está en un servicio de páginas gratis", "Cualquiera puede publicar ahí en minutos y sin identificarse."));
    if ((nucleo.match(/-/g) ?? []).length >= 3 || etiquetas.length >= 6) h.push(H("larga", 8, "La dirección es inusualmente larga", "Es común cuando se intenta imitar o esconder algo."));
    const barato = TLD_RIESGO.has(host.split(".").at(-1)) || HOSTING.some((x) => host.endsWith("." + x));
    if (PALABRAS_GANCHO.test(sinTildes(hostVisible + (barato ? u.pathname : "")))) h.push(H("palabras", 12, "Usa palabras para inspirar confianza o afán", "«Seguro», «verificar» o «clave» dentro de la dirección no la hacen segura."));
    if (u.port) h.push(H("puerto", 8, "Usa un puerto poco común", `Termina en «:${u.port}», algo raro en páginas para el público.`));
  }
  if (/\.(?:apk|exe|msi|scr|bat|js|vbs|iso)$/i.test(u.pathname) && host !== "play.google.com") h.push(H("descarga", 40, "Descarga un programa", "Las aplicaciones se instalan desde la tienda oficial del celular, nunca desde un enlace."));

  r.puntaje = Math.min(100, h.reduce((s, x) => s + x.peso, 0));
  return r;
}

function decodeURIComponentSeguro(s) { try { return decodeURIComponent(s); } catch { return s; } }
