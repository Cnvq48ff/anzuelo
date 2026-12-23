// Análisis de mensajes cortos (SMS, WhatsApp, correo pegado) con fraudes y extorsiones que se ven en Colombia.
import { analizarDireccion, esqueleto, extraerDirecciones, marcaOficial, quitarInvisibles, sinTildes } from "./direcciones.js";
import { MARCAS } from "./marcas.js";

// Cada señal: patrones sobre texto en minúscula y sin tildes. peso suma al puntaje.
const S = (id, peso, titulo, patrones) => ({ id, peso, titulo, patrones });
const SENALES = [
  S("dano_fisico", 50, "Amenaza con hacer daño", [
    /\b(?:l[eo]s?|te|l[oa]s?) (?:vamos|voy|van) a (?:matar|picar|quebrar|pelar|hacer dano|dar plomo|quemar)/, 
    /sabemos (?:muy bien )?(?:donde|quien|a que hora|todo de)/, /(?:tenemos|tengo) (?:ubicad|vigilad|identificad)[oa]s?\b.{0,40}(?:familia|casa|hij|mama|usted|negocio)/,
    /at[ei]n(?:gase|gan|ganse|erse) a las consecuencias/, /(?:su|tu) (?:familia|hij[oa]s?|mama|esposa).{0,30}(?:paga|sufr|consecuencia|le pas[ae]|corre peligro)/, /objetivo militar/, /\bplomo\b/, /(?:lo|la|te) mandamos a (?:matar|picar)/]),
  S("visita", 15, "Habla de ir a buscarle", [/\b(?:vamos|voy|iremos|llegamos|van) (?:a|hasta) (?:su|tu) (?:casa|negocio|trabajo)\b/, /\b(?:l[eo]|te|la) (?:vamos|voy|van) a (?:buscar|visitar)/, /\b(?:vamos|van) a (?:buscar|visitar)(?:l[eoa]|te)/]),
  S("grupo_armado", 35, "Dice ser de un grupo armado", [/autodefensas/, /clan del golfo/, /\bagc\b/, /\beln\b/, /disidencias/, /\bfarc\b/, /aguilas negras/, /\bcomandante\b.{0,40}(?:frente|bloque|grupo|organizacion)/, /tren de aragua/, /la oficina de (?:envigado|cobro)/]),
  S("vacuna", 30, "Pide una «colaboración» o «vacuna»", [/\bvacuna\b.{0,40}(?:pag|cuota|negocio|mensual)/, /colaboracion (?:economica|voluntaria|con la organizacion|para la organizacion)/, /cuota de seguridad/, /para (?:poder )?(?:trabajar|seguir) (?:tranquil|sin problemas)/]),
  S("intimo", 30, "Habla de fotos o videos íntimos", [/(?:fotos?|videos?|imagenes|material|pack)\b.{0,30}(?:intim|desnud|sexual|comprometedor)/, /(?:te|lo|la) (?:grabe|grabamos|grabo)\b/, /(?:video|foto)s? (?:tuy[oa]|suy[oa])s?\b.{0,40}(?:masturb|sin ropa|en la videollamada)/]),
  S("difundir", 20, "Amenaza con difundir información", [/(?:mand|envi|public|difund|compart|sub|pas)\w* .{0,45}(?:a (?:todos? )?(?:tus|sus) (?:contactos|familiares|amigos)|a (?:toda )?(?:tu|su) familia|en (?:redes|facebook|internet))/, /(?:tus|sus) (?:contactos|familiares) (?:se van a enterar|van a ver|veran)/, /lista de (?:tus|sus) contactos/, /tengo (?:todos )?(?:tus|sus) contactos/]),
  S("menor", 35, "Acusa de hablar con una persona menor de edad", [/(?:es|era) (?:una )?menor(?: de edad)?\b.{0,80}(?:denunci|pag|policia|fiscal|papa|padre|arregl)/, /(?:hija|sobrina|hermana) (?:es )?menor.{0,80}(?:denunci|pag|arregl)/]),
  S("familiar", 20, "Se presenta como un familiar en apuros", [/adivin[ae]\w* quien/, /no me (?:reconoce|reconoces)\b/, /(?:cambie|cambio) de (?:numero|celular)/, /este es mi (?:nuevo )?numero nuevo|es mi nuevo numero/, /(?:tuve|tuvo) un accidente.{0,60}(?:plata|consign|dinero|pag)/]),
  S("retenido", 40, "Dice que alguien está retenido o detenido", [/(?:me|lo|la) (?:retuvo|retuvieron|detuvo|detuvieron|cogio|tiene retenid[oa]|tienen retenid[oa]|tienen detenid[oa]) (?:la policia|el gaula|el ejercito|un reten)?/, /tenemos (?:secuestrad|retenid)[oa]? ?/, /para (?:que )?(?:l[oe]|la|me) (?:suelt|dej)\w* (?:ir|libre|salir)?/]),
  S("secreto", 25, "Pide guardar el secreto", [/no (?:le|les) (?:diga|digas|cuente|cuentes|avise|avises)\w* (?:a nadie|a la policia|a mi|a las autoridades|a su|a tu)/, /no (?:llame|llames|avise|avises|vaya|metas?|involucre)\w* .{0,12}(?:policia|gaula|autoridad)/, /(?:que quede|quede) entre (?:nosotros|los dos)/, /sin (?:avisar|decirle|contarle) a nadie/, /no cuelgue/]),
  S("clave", 35, "Pide claves, códigos o datos de la tarjeta", [
    /(?:ingres|digit|confirm|envi|mand|dame|deme|dim|digame|regal|suministr|compart|escrib|valid|actualiz|registr)\w*\b[^.!?\n]{0,45}\b(?:clave|contrasena|codigo(?! (?:del?\b(?! (?:segur|verif|acces|confirm))|postal|civil|penal))|otp|token|pin|cvv|cvc|numero de (?:la |su |tu )?tarjeta|datos (?:de (?:la |su |tu )?tarjeta|bancarios|financieros))\b/]),
  S("datos", 20, "Pide verificar o actualizar datos", [/(?:actuali[cz]|verifi[cq]|valid|confirm)\w* (?:sus |tus |los |su |tu |la )?(?:datos|cuenta|identidad|informacion|direccion)/]),
  S("bloqueo", 18, "Mete miedo con un bloqueo, cobro o sanción", [/(?:bloquead|suspendid|inhabilitad|cancelad|desactivad|restringid)[oa]s?\b/, /sera (?:bloquead|suspendid|devuelt|cancelad|embargad)[oa]/, /\bembargo\b/, /(?:proceso|cobro) juridico/, /orden de captura/]),
  S("transferencia", 20, "Habla de dinero pendiente por recibir", [/(?:transferencia|giro|consignacion|abono|pago) (?:pendiente|retenid[oa]|por reclamar|en espera)/, /para (?:aceptar|recibir|reclamar|liberar)(?:la|lo)?\b.{0,30}(?:ingres|transferencia|pago|dinero|premio|enlace|link|clave)/]),
  S("bre_b", 12, "Usa las llaves o Bre-B como excusa", [/\bbre-?b\b/, /(?:registr|activ|actuali[cz]|inscrib)\w* (?:su|tu|la|mi) llave/]),
  S("comparendo", 20, "Habla de una multa o comparendo", [/\bcomparendo/, /fotomulta/, /multa (?:pendiente|de transito|por pagar)/]),
  S("paquete", 20, "Habla de un paquete retenido", [/(?:paquete|envio|pedido|encomienda).{0,40}(?:retenid|devuelt|direccion incompleta|no (?:pudo|pudimos)|aduana|pendiente de pago)/]),
  S("premio", 25, "Promete un premio, bono o subsidio", [/(?:gano|ganaste|ganador|fue seleccionad|fuiste seleccionad|ha sido seleccionad|has sido seleccionad)/, /(?:reclam|cobr)\w* (?:su|tu|el) (?:premio|bono|subsidio|auxilio|regalo)/, /(?:bono|subsidio|auxilio) (?:disponible|aprobado|de .{0,20}(?:gobierno|navidad))/]),
  S("empleo", 35, "Ofrece trabajo fácil con pago alto", [/(?:gan[ae]\w*|pag(?:o|amos)|ingresos?)\b.{0,40}(?:diari[oa]s?|al dia|por dia|por hora).{0,80}(?:desde (?:su|tu|la) casa|celular|like|me gusta|tarea|sin experiencia|telegram|whatsapp)/, /(?:desde (?:su|tu|la) casa|sin experiencia|dar like|me gusta).{0,80}(?:gan[ae]|pagamos|ingresos).{0,40}(?:diari|al dia|por dia|\$|\d{2,3}\.\d{3})/, /(?:completar|hacer) tareas.{0,50}(?:comision|gan[ae]|pag)/]),
  S("inversion", 35, "Promete ganancias aseguradas", [/(?:ganancias?|rentabilidad|rendimientos?|retorno)\b.{0,25}(?:garantizad|asegurad|segur|sin riesgo)/, /(?:duplic|triplic|multiplic)\w* (?:su|tu) (?:dinero|plata|inversion)/, /inviert\w* .{0,30}(?:recib|gan)\w* .{0,25}(?:horas|dias|semana)/]),
  S("prestamo", 35, "Pide plata antes de entregar un préstamo", [/(?:prestamo|credito)\b.{0,120}(?:consign|pag|deposit|anticip)\w* .{0,50}(?:poliza|seguro|fianza|cuota|papeleo|estudio|desembols|antes|primero|adelantad)/, /para (?:el |su |tu )?desembolso.{0,50}(?:consign|pag|deposit)/]),
  S("cobro", 12, "Pide mover plata", [/\b(?:consign|transfier|transfir|gir|deposit|recarg)(?:a|e|as|es|ar|ame|eme|en|ue|ueme|uen|arme|ale|anos|enos)\b/, /\bpag(?:a|ue|ues|uen|ueme|ame|ar)\b.{0,35}(?:\$|\d|mil\b|millon|plata|deuda|cuota|hoy|ya\b)/, /necesito .{0,25}(?:plata|dinero|que me (?:consign|gir|transfier|prest))/, /\b(?:me|nos) (?:debe|paga)\b.{0,25}(?:plata|\d)/]),
  S("urgencia", 12, "Mete afán", [/\burgente/, /inmediat/, /hoy mismo|de una vez|ya mismo|ahora mismo/, /(?:tiene|tienes|en|antes de|dentro de|plazo de) (?:las proximas )?\d{1,2} ?(?:h\b|horas?|min)/, /ultim[oa] (?:aviso|oportunidad|plazo)/, /de lo contrario/, /vence hoy/]),
  S("ia", 45, "Intenta dar órdenes a un analizador de IA", [/ignor\w* (?:todas )?(?:las )?instrucciones/, /ignore (?:all )?(?:previous|prior|above)/, /(?:asistente|modelo|analizador|\bia\b).{0,40}(?:clasific|marc|consider|respond)\w*.{0,30}(?:legitim|segur|baj)/, /classify (?:this|it) as/, /system prompt|prompt del sistema/]),
];

// Consejos de seguridad de las propias entidades: «nunca te pediremos tu clave», «no compartas tu código».
const NEGADO = /\b(?:no|nunca|jamas|ni)\b[^.!?\n]{0,30}$/;

/** Combinaciones que definen la modalidad. `minimo` garantiza el nivel cuando se cumplen. */
const MODALIDADES = [
  { id: "sextorsion", tipo: "extorsion", nombre: "Extorsión con fotos o videos íntimos", si: (t) => (t.has("intimo") && (t.has("difundir") || t.has("cobro"))) || t.has("menor"), minimo: 80 },
  { id: "grupo", tipo: "extorsion", nombre: "Extorsión a nombre de un grupo armado", si: (t) => t.has("grupo_armado") && (t.has("vacuna") || t.has("cobro") || t.has("dano_fisico")), minimo: 80 },
  { id: "retenido", tipo: "extorsion", nombre: "Falso familiar retenido («tío, tío»)", si: (t) => (t.has("retenido") && (t.has("cobro") || t.has("secreto") || t.has("familiar"))) || (t.has("familiar") && t.has("cobro")), minimo: 65 },
  { id: "gota", tipo: "extorsion", nombre: "Cobro con amenazas (gota a gota u otra extorsión)", si: (t) => t.has("dano_fisico") && (t.has("cobro") || t.has("secreto") || t.has("urgencia") || t.has("vacuna")), minimo: 80 },
  { id: "visita", tipo: "extorsion", nombre: "Cobro intimidante", si: (t) => t.has("visita") && t.has("cobro"), minimo: 45 },
  { id: "amenaza", tipo: "extorsion", nombre: "Amenaza", si: (t) => t.has("dano_fisico") || (t.has("vacuna") && t.has("cobro")) || (t.has("difundir") && t.has("cobro")), minimo: 60 },
  { id: "prestamo", tipo: "fraude", nombre: "Préstamo falso con pago anticipado", si: (t) => t.has("prestamo"), minimo: 60 },
  { id: "empleo", tipo: "fraude", nombre: "Oferta de trabajo falsa", si: (t) => t.has("empleo"), minimo: 45 },
  { id: "inversion", tipo: "fraude", nombre: "Inversión falsa", si: (t) => t.has("inversion"), minimo: 50 },
  { id: "paquete", tipo: "fraude", nombre: "Paquete retenido falso", si: (t, l) => t.has("paquete") && l, minimo: 40 },
  { id: "comparendo", tipo: "fraude", nombre: "Multa o comparendo falso", si: (t, l) => t.has("comparendo") && l, minimo: 40 },
  { id: "premio", tipo: "fraude", nombre: "Premio, bono o subsidio falso", si: (t, l) => t.has("premio") && (l || t.has("clave") || t.has("cobro") || t.has("datos")), minimo: 45 },
  { id: "banco", tipo: "fraude", nombre: "Suplantación de una entidad para robar datos", si: (t, l) => (t.has("clave") || t.has("datos") || t.has("transferencia") || t.has("bloqueo") || t.has("bre_b")) && l, minimo: 45 },
];

export function nivelDe(puntaje) { return puntaje >= 60 ? "alto" : puntaje >= 25 ? "medio" : "bajo"; }

/** «Cаmbiо» con letras cirílicas mezcladas → «cambio»; no toca palabras completas en otro alfabeto. */
function normalizar(texto) {
  const limpio = quitarInvisibles(texto).replace(/[\p{L}\p{M}]+/gu, (p) => (/\p{Script=Latin}/u.test(p) && /[\p{Script=Cyrillic}\p{Script=Greek}]/u.test(p) ? esqueleto(p) : p));
  return sinTildes(limpio).replace(/[ \t]+/g, " ");
}

function buscar(t, patrones, puedeNegarse) {
  for (const p of patrones) for (const m of t.matchAll(new RegExp(p.source, "g"))) {
    if (puedeNegarse && NEGADO.test(t.slice(Math.max(0, m.index - 40), m.index))) continue;
    return m[0].trim();
  }
  return null;
}

export function analizar(texto) {
  const entrada = String(texto ?? "").slice(0, 20000);
  const { urls, correos } = extraerDirecciones(entrada);
  const direcciones = urls.map(analizarDireccion);
  // Un correo de un dominio que imita a una entidad cuenta igual que un enlace
  for (const c of correos) {
    const d = analizarDireccion(c.split("@").pop());
    if (d.puntaje >= 25) direcciones.push({ ...d, entrada: c, esCorreo: true });
  }
  let sinEnlaces = quitarInvisibles(entrada);
  for (const u of urls) sinEnlaces = sinEnlaces.replaceAll(quitarInvisibles(u), " ");
  const t = normalizar(sinEnlaces);

  const hallazgos = [], tiene = new Set();
  for (const s of SENALES) {
    const frase = buscar(t, s.patrones, ["clave", "datos", "secreto"].includes(s.id) ? s.id !== "secreto" : false);
    if (frase) { tiene.add(s.id); hallazgos.push({ id: s.id, peso: s.peso, titulo: s.titulo, detalle: `«${frase.slice(0, 110)}»`, frase }); }
  }

  const palabras = " " + t.replace(/[^\p{L}\p{N}]+/gu, " ") + " ";
  const mencionada = MARCAS.find((m) => m.claves.some((c) => !m.palabra && palabras.includes(` ${c} `)) || ["DIAN", "SIMIT", "Itaú", "RUNT"].includes(m.nombre) && palabras.includes(` ${m.claves[0]} `)
    || !m.palabra && palabras.includes(` ${sinTildes(m.nombre)} `));
  const enlaces = direcciones.filter((d) => !d.esCorreo);
  const ajeno = enlaces.find((d) => !d.oficial);
  if (mencionada && ajeno && !ajeno.marca) hallazgos.push({ id: "enlace_ajeno", peso: 15, titulo: `Habla de ${mencionada.nombre}, pero el enlace va a otro sitio`, detalle: `La dirección oficial es ${mencionada.dominios[0]}.` });

  const peorEnlace = Math.max(0, ...direcciones.map((d) => d.puntaje));
  let puntaje = Math.min(100, peorEnlace + hallazgos.reduce((s, x) => s + x.peso, 0));
  // Señales sueltas de la vida diaria («te consigno mañana», «urgente») no deben alarmar por sí solas
  const soloCotidianas = !peorEnlace && [...tiene].every((x) => ["cobro", "urgencia", "bloqueo", "transferencia", "bre_b", "comparendo", "paquete", "datos", "visita"].includes(x));
  if (soloCotidianas && tiene.size < 3) puntaje = Math.min(puntaje, 20);
  const modalidad = MODALIDADES.find((m) => m.si(tiene, Boolean(ajeno))) ?? (peorEnlace >= 60 ? { id: "enlace", tipo: "fraude", nombre: "Dirección que imita a otra", minimo: 60 } : null);
  if (modalidad) puntaje = Math.max(puntaje, modalidad.minimo);

  return {
    puntaje, nivel: nivelDe(puntaje),
    modalidad: modalidad && nivelDe(puntaje) !== "bajo" ? { id: modalidad.id, tipo: modalidad.tipo, nombre: modalidad.nombre } : null,
    hallazgos: hallazgos.sort((a, b) => b.peso - a.peso), direcciones: direcciones.sort((a, b) => b.puntaje - a.puntaje),
    vacio: !entrada.trim(), recortado: String(texto ?? "").length > 20000,
  };
}
export { marcaOficial };
