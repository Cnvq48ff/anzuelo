// Genera web/motor/confundibles.js a partir de la tabla oficial de Unicode (UTS #39).
// Uso: node herramientas/generar_confundibles.mjs confusables.txt
// La tabla se baja de https://www.unicode.org/Public/security/latest/confusables.txt
import { readFileSync, writeFileSync } from "node:fs";

const texto = readFileSync(process.argv[2], "utf8");
const version = texto.match(/# Version: (\S+)/)?.[1] ?? "?";
// Añadidos a mano: en minúscula, Unicode las manda a versalitas (ᴛ, ʜ…), pero a la vista pasan por estas letras.
const EXTRA = { "т": "t", "к": "k", "н": "h", "в": "b", "м": "m", "п": "n", "и": "u", "г": "r", "ԛ": "q", "ԝ": "w",
  "κ": "k", "τ": "t", "η": "n", "ε": "e", "ω": "w", "μ": "u", "β": "b", "ι": "i", "υ": "u", "χ": "x", "є": "e", "ӏ": "l" };
const mapa = new Map();
for (const linea of texto.split("\n")) {
  const m = linea.match(/^([0-9A-F]+) ;\t([0-9A-F ]+) ;\tMA/);
  if (!m) continue;
  const origen = String.fromCodePoint(parseInt(m[1], 16));
  if (origen.codePointAt(0) < 128 || !/[\p{L}\p{N}\p{Pd}]/u.test(origen)) continue;
  const destino = m[2].split(" ").map((h) => String.fromCodePoint(parseInt(h, 16))).join("").toLowerCase();
  if (/^[a-z0-9-]{1,2}$/.test(destino)) mapa.set(origen, destino);
}
for (const [k, v] of Object.entries(EXTRA)) mapa.set(k, v);
const orden = [...mapa].sort((a, b) => a[0].codePointAt(0) - b[0].codePointAt(0));
writeFileSync(new URL("../web/motor/confundibles.js", import.meta.url),
  `// Archivo generado por herramientas/generar_confundibles.mjs. No editar a mano.
// Datos derivados de confusables.txt, Unicode ${version} (UTS #39). © Unicode, Inc. https://www.unicode.org/terms_of_use.html
export const CONFUNDIBLES = new Map(Object.entries(${JSON.stringify(Object.fromEntries(orden))}));
`);
console.log(`${orden.length} letras confundibles, Unicode ${version}`);
