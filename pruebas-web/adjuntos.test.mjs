import test from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync, deflateSync } from "node:zlib";
import { leerAdjunto, textoDeHtml } from "../web/motor/adjuntos.js";
import { analizar } from "../web/motor/mensajes.js";

const B = (s, j = "utf8") => new Uint8Array(Buffer.from(s, j));
function zip(archivos, marca = 0) {
  const local = [], central = []; let pos = 0;
  for (const [n, t] of Object.entries(archivos)) {
    const nom = Buffer.from(n), d = deflateRawSync(Buffer.from(t)), l = Buffer.alloc(30), c = Buffer.alloc(46);
    l.writeUInt32LE(0x04034b50); l.writeUInt16LE(8, 8); l.writeUInt16LE(nom.length, 26);
    c.writeUInt32LE(0x02014b50); c.writeUInt16LE(marca, 8); c.writeUInt16LE(8, 10); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(t.length, 24); c.writeUInt16LE(nom.length, 28); c.writeUInt32LE(pos, 42);
    local.push(l, nom, d); central.push(c, nom); pos += 30 + nom.length + d.length;
  }
  const dir = Buffer.concat(central), f = Buffer.alloc(22);
  f.writeUInt32LE(0x06054b50); f.writeUInt16LE(Object.keys(archivos).length, 10); f.writeUInt32LE(dir.length, 12); f.writeUInt32LE(pos, 16);
  return new Uint8Array(Buffer.concat([...local, dir, f]));
}
function pdf(contenido, extra = "") {
  const d = deflateSync(Buffer.from(contenido, "latin1"));
  return new Uint8Array(Buffer.concat([Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>/Annots[<</A<</S/URI/URI(https://banco.example.top/x)>>>>]>>endobj\n5 0 obj<</Type/Font/Subtype/Type1>>endobj\n" + `4 0 obj<</Length ${d.length}/Filter/FlateDecode>>stream\n`), d, Buffer.from(`\nendstream endobj\n${extra}`)]));
}

test("PDF: texto con tildes y enlace escondido", async () => {
  const r = await leerAdjunto("a.pdf", pdf("BT /F1 12 Tf 72 700 Td (Su cuenta ser\\341 bloqueada) Tj 0 -14 Td [(Verif)5(ique hoy)] TJ ET"));
  assert.equal(r.tipo, "texto"); assert.match(r.texto, /^Su cuenta será bloqueada\nVerifique hoy\n/); assert.match(r.texto, /https:\/\/banco\.example\.top\/x$/);
});
test("PDF con clave o sin texto: lo dice", async () => {
  assert.match((await leerAdjunto("a.pdf", pdf("BT ET", "trailer<</Encrypt 9 0 R>>"))).aviso, /clave/);
  assert.match((await leerAdjunto("a.pdf", B("%PDF-1.4\nnada"))).aviso, /captura/);
});
test("Word: texto y enlaces", async () => {
  const r = await leerAdjunto("a.docx", zip({ "word/document.xml": "<w:p><w:t>Pague a Juan &amp; Cía</w:t></w:p><w:p><w:t>aquí</w:t></w:p>", "word/_rels/document.xml.rels": '<Relationship Target="https://pago.example.top/a" TargetMode="External"/>' }));
  assert.equal(r.texto, "Pague a Juan & Cía\naquí\n\nEnlaces del archivo:\nhttps://pago.example.top/a");
});
test("chat de WhatsApp: si es largo, conserva el final", async () => {
  const r = await leerAdjunto("chat.zip", zip({ "_chat.txt": "12/03/26, 8:00 a. m. - Ana: hola\n".repeat(2000) + "12/03/26, 9:00 a. m. - X: pague o vamos a su casa" }));
  assert.ok(r.texto.length <= 20000 && r.texto.endsWith("vamos a su casa") && r.texto.startsWith("12/03/26")); assert.match(r.aviso, /últimos/);
});
test("correo: remitente, alfabeto, enlace real y programa adjunto", async () => {
  const r = await leerAdjunto("x.eml", B(`From: =?UTF-8?Q?Atenci=C3=B3n_Banco?= <a@example.org>\r\nSubject: =?utf-8?B?${Buffer.from("Último aviso").toString("base64")}?=\r\nContent-Type: multipart/mixed;\r\n boundary="z"\r\n\r\n--z\r\nContent-Type: text/html; charset=iso-8859-1\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\n<style>p{}</style><p>Contrase=F1a: <a href=3D"https://malo.example.top">www.banco=\r\n.com</a></p>\r\n--z\r\nContent-Type: application/octet-stream; name="factura.apk"\r\n\r\nxx\r\n--z--\r\n`));
  assert.equal(r.texto, "De: Atención Banco <a@example.org>\nAsunto: Último aviso\n\nContraseña: www.banco.com (https://malo.example.top)"); assert.match(r.aviso, /programa/);
});
test("los programas se reconocen aunque cambien de nombre", async () => {
  for (const [n, b] of [["banco.apk", B("PK")], ["foto.jpg", zip({ "AndroidManifest.xml": "x" })], ["factura.pdf", B("MZ\x90")], ["recibo.zip", zip({ "Factura.pdf.exe": "x" })]]) assert.equal((await leerAdjunto(n, b)).tipo, "peligro", n);
});
test("imágenes, audios, claves y archivos raros", async () => {
  assert.equal((await leerAdjunto("sin-nombre", B("\xff\xd8\xff\xe0", "latin1"))).tipo, "imagen");
  assert.match((await leerAdjunto("a.opus", B("OggS"))).aviso, /audios/);
  assert.match((await leerAdjunto("a.zip", zip({ "a.txt": "x" }, 1))).aviso, /clave/);
  for (const b of [new Uint8Array(), B("PK\x03\x04roto"), B("\0\x01\x02"), B("{\\rtf1")]) assert.equal((await leerAdjunto("x", b)).tipo, "error");
});
test("texto simple conserva las letras falsas y el motor las ve", async () => {
  const r = await leerAdjunto("m.txt", B("Verifique en https://bаnсоlоmbіа.com/ingreso"));
  assert.equal(analizar(r.texto).nivel, "alto");
});
test("HTML: no deja etiquetas ni código", () => {
  assert.equal(textoDeHtml('<!-- <b>x --><p>Hola&nbsp;<b>ma</b></p><script>if(a<b)x()</script><a href="javascript:x">ver</a>'), "Hola ma\nver");
});
test("archivos preparados para colgar la página", async () => {
  const bomba = zip({ "word/document.xml": "<".repeat(60e6) });
  const casos = { "tope.docx": zip({ "word/document.xml": "<".repeat(7.9e6), "word/_rels/document.xml.rels": 'Target="https:'.repeat(5e5) }), "bomba.docx": bomba, "a.pdf": B("%PDF-" + "1 0 obj ".repeat(400000)), "b.pdf": B("%PDF-1 0 obj" + "[".repeat(3e6)), "c.pdf": B("%PDF-1 0 obj" + "<</A".repeat(1e6)), "d.html": B("<html>" + "<script ".repeat(500000)), "e.html": B("<html>" + "<!--".repeat(1e6)), "f.eml": B("From: x\n" + "=?a?q?".repeat(1e6)), "g.eml": B('From: x\nContent-Type: multipart/x; boundary="z"\n\n' + "\n--z\n".repeat(1e6)), "h.pdf": B("%PDF-" + "9".repeat(4e6)), "i.txt": B(" ".repeat(8e6)), "j.txt": B("\n ".repeat(4e6)), "k.pdf": pdf("BT " + "(((".repeat(1e6)), "l.pdf": B("%PDF-" + "1 0 obj<<>>stream ".repeat(300000)) };
  for (const [n, b] of Object.entries(casos)) { const t = performance.now(); await leerAdjunto(n, b); const ms = performance.now() - t; if (process.env.VER) console.log(n, Math.round(ms)); assert.ok(ms < 4000, `${n}: ${Math.round(ms)} ms`); }
});
