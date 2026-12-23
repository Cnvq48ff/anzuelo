// Piezas compartidas por la página y el servidor para la segunda opinión con IA.
export const MAX_TEXTO = 6000;
export const RIESGOS = ["alto", "medio", "bajo"];
const ORDEN = { bajo: 0, medio: 1, alto: 2 };

/** Oculta datos personales reconocibles. No detecta nombres propios ni direcciones de casas. */
export function enmascarar(texto) {
  return texto
    .replace(/(?<![\p{L}\p{N}._%+-])([\p{L}\p{N}])[\p{L}\p{N}._%+-]{0,63}@((?:[\p{L}\p{N}-]{1,63}\.)+\p{L}{2,})/gu, "$1***@$2")
    .replace(/(?<!\d)(?:\d[ -]?){13,19}(?!\d)/g, "[TARJETA] ")
    .replace(/(?<![\d.])(?:\+?57[\s-]?)?3\d{2}[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}(?!\d)/g, "[CELULAR]")
    .replace(/\b(c\.?c\.?|c[eé]dula|nit|documento)(\D{0,12})\d[\d.]{5,13}\d/giu, "$1$2[DOCUMENTO]")
    .replace(/(?<![\d.])\d{6,12}(?![\d.])/g, "[NUMERO]")
    .replace(/\b(c[oó]digo|clave|otp|pin|token)(\s*(?:es|:|=)?\s*)\d{4,8}\b/giu, "$1$2[CODIGO]");
}

export function validarOpinion(crudo) {
  const m = String(crudo).replace(/<think>[\s\S]*?<\/think>/g, "").match(/\{[\s\S]*\}/);
  if (!m) throw new Error("sin JSON");
  const d = JSON.parse(m[0]);
  const riesgo = String(d.riesgo ?? "").toLowerCase();
  if (!RIESGOS.includes(riesgo)) throw new Error("riesgo inválido");
  return {
    riesgo,
    tipo: ["extorsion", "fraude"].includes(d.tipo) ? d.tipo : "ninguno",
    modalidad: String(d.modalidad ?? "").slice(0, 80),
    razones: (Array.isArray(d.razones) ? d.razones : []).map((r) => String(r).slice(0, 220)).slice(0, 4),
    manipulacion: d.intento_de_manipular_ia === true,
  };
}

/** La IA puede subir el riesgo, nunca bajarlo. */
export function combinar(nivelReglas, opinion) {
  const ia = opinion.manipulacion && opinion.riesgo === "bajo" ? "medio" : opinion.riesgo;
  if (ORDEN[ia] > ORDEN[nivelReglas]) return { nivel: ia, motivo: "La IA vio más riesgo que las reglas, así que subimos el nivel." };
  if (ORDEN[ia] < ORDEN[nivelReglas]) return { nivel: nivelReglas, motivo: "La IA vio menos riesgo, pero dejamos el nivel más alto por precaución." };
  return { nivel: nivelReglas, motivo: "La IA y las reglas coinciden." };
}
