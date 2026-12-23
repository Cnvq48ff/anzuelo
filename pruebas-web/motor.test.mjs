import test from "node:test";
import assert from "node:assert/strict";
import { domainToUnicode } from "node:url";
import { analizar } from "../web/motor/mensajes.js";
import { analizarDireccion, decodificarPunycode, esqueleto, extraerDirecciones } from "../web/motor/direcciones.js";
import { resaltar } from "../web/motor/resaltar.js";
import { MARCAS } from "../web/motor/marcas.js";

const casos = (nivel, lista) => { for (const t of lista) test(`${nivel}: ${t.slice(0, 70)}`, () => { const r = analizar(t); assert.equal(r.nivel, nivel, JSON.stringify([r.puntaje, r.hallazgos, r.direcciones.map((d) => d.hallazgos)])); }); };

casos("alto", [
  "https://bancоlombia.com/ingreso", "bаnсоlоmbіа.com", "https://xn--bnlmb-4vee2ib1a0v.com", "https://nεqui.com.co",
  "https://bancolombia.com.co.seguro-app.xyz/login", "https://bancolombia.com@203.0.113.9/login", "nequl.com.co", "bancolornbia.com", "davlvienda.com",
  "Escriba a soporte@bancolombia-seguridad.com",
  "Señor pague hoy los 800 mil o vamos a su casa, sabemos donde trabaja su mamá",
  "Tengo tus fotos íntimas y la lista de tus contactos. Si no consignas 500 mil en 2 horas se las mando a toda tu familia.",
  "Hola tía, adivine quién soy. Me retuvo la policía con un dinero y necesito que me consigne, no le cuente a nadie.",
  "Somos las autodefensas, necesitamos una colaboración económica para la organización o aténgase a las consecuencias",
  "Su préstamo de 5 millones fue aprobado. Consigne 150.000 de la póliza para el desembolso",
  "Bancolombia le informa: tiene una transferencia pendiente. Para aceptarla ingrese a bancolombia.transferencias-co.click y confirme con su clave dinámica.",
]);
casos("medio", ["http://3405803785/", "hxxps://bit[.]ly/sv", "dian-gov-co.com", "Gana 200.000 diarios desde tu casa dando like a videos, escríbenos por Telegram"]);
casos("bajo", [
  "muñoz.com", "https://xn--muoz-hqa.com", "яндекс.рф", "limit.com", "https://www.google.com/search?q=bancolombia", "https://www.eltiempo.com/economia/bancolombia-alerta",
  "Hola ma, ya salí del trabajo, ¿compro pan? Te consigno lo del recibo mañana.",
  "Nequi: tu código de seguridad es 482913. No lo compartas con nadie. Nunca te pediremos tu clave.",
  "Bancolombia: Transferiste $50.000 a Juan desde tu cuenta *1234. Dudas al 018000931987",
  "Parce urgente, me presta 50 mil? Se los pago el viernes", "Te voy a buscar a las 6 a tu casa y vamos a cine",
  "Voy a su casa a las 5 mamá, lleve el pan", "Mañana te mando las fotos del paseo a tu familia", "Tu pedido de Rappi llegó. Paga 35.000 al domiciliario",
  "Listo.me avisas cuando llegues, factura.zip va adjunta", "",
]);

test("ningún dominio oficial genera alerta", () => { for (const m of MARCAS) for (const d of m.dominios) for (const x of [d, "www." + d]) assert.equal(analizarDireccion("https://" + x).puntaje, 0, x); });
test("cambiar una letra por su gemela cirílica siempre se detecta", () => {
  const gemelas = { a: "а", c: "с", e: "е", o: "о", p: "р", i: "і", s: "ѕ" };
  for (const m of MARCAS.filter((x) => !x.palabra)) { const d = m.dominios[0]; if (!d.includes(m.claves[0])) continue;
    [...d.split(".")[0]].forEach((c, i) => { if (gemelas[c]) { const f = d.slice(0, i) + gemelas[c] + d.slice(i + 1); assert.equal(analizar("https://" + f).nivel, "alto", f); } }); }
});
test("punycode coincide con Node", () => { for (const h of ["xn--bnlmb-4vee2ib1a0v", "xn--muoz-hqa", "xn--80ak6aa92e", "xn--fiqs8s"]) assert.equal(decodificarPunycode(h), domainToUnicode(h)); });
test("punycode dañado no rompe ni se cuelga", () => { for (const h of ["xn--", "xn--99999999999", "xn--a-!", "xn---"]) assert.equal(typeof decodificarPunycode(h), "string"); });
test("esqueleto", () => assert.equal(esqueleto("bаnсоlоmbіа"), "bancolombia"));
test("un correo normal no se vuelve enlace", () => assert.deepEqual(extraerDirecciones("escribe a ana@gmail.com").urls, []));
test("entradas enormes terminan rápido", () => {
  for (const x of ["a", "a.", "a-", "consigne ", "https://a.", "1", "@", "no le ", "fotos ", "\u200b", "<<<", "gana 1 diarios "]) {
    const t0 = performance.now(); analizar(x.repeat(20000)); const ms = performance.now() - t0; assert.ok(ms < 1500, `${JSON.stringify(x)} tardó ${ms | 0} ms`);
  }
});

test("resaltar marca la frase original y nunca pierde texto", () => {
  for (const t of ["Señor,  págue hoy los 800 mil o vamos a su casa. ¡Sabemos dónde trabaja!", "Vеrifique su cuenta 😀 en https://bаnсоlоmbіа.com/x ya", "a\u200bb\n\nno le cuente\ta nadie", "Hola ma"]) {
    const r = analizar(t), trozos = resaltar(t, r.hallazgos, r.direcciones);
    assert.equal(trozos.map((x) => x.texto).join(""), t);
    if (r.hallazgos.length) assert.ok(trozos.some((x) => x.nota !== null), t);
  }
  const t = "¡Sabemos dónde trabaja! Págue hoy los 800 mil", r = analizar(t);
  assert.ok(resaltar(t, r.hallazgos, r.direcciones).some((x) => x.texto === "Sabemos dónde"));
});
