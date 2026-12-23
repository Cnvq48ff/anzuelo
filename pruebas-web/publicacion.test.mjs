import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { onRequest } from "../functions/api/[[ruta]].js";

const lee = (r) => readFileSync(new URL("../" + r, import.meta.url), "utf8");

test("el puente pasa la petición intacta al servidor de IA", async () => {
  const request = new Request("https://pilasconeso.pages.dev/api/estado");
  let recibida;
  const r = await onRequest({ request, env: { IA: { fetch: async (p) => { recibida = p; return Response.json({ ia: true }); } } } });
  assert.equal(recibida, request);
  assert.deepEqual(await r.json(), { ia: true });
});

test("si el servidor de IA falla o no está, responde 503 sin detalles", async () => {
  for (const env of [{}, { IA: { fetch: async () => { throw new Error("secreto"); } } }]) {
    const r = await onRequest({ request: new Request("https://x.example/api/opinion"), env });
    assert.equal(r.status, 503);
    assert.ok(!(await r.text()).includes("secreto"));
  }
});

test("la página y el servidor de IA usan el mismo nombre de servicio", () => {
  const servicio = /service = "([^"]+)"/.exec(lee("wrangler.toml"))[1];
  assert.equal(/^name = "([^"]+)"/m.exec(lee("worker/wrangler.toml"))[1], servicio);
  assert.match(lee("worker/wrangler.toml"), /workers_dev = false/);
});

test("hay página 404: sin ella, Pages mostraría la portada en cualquier dirección", () => {
  assert.ok(existsSync(new URL("../web/404.html", import.meta.url)));
});
