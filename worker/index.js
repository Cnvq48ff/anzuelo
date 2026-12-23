// Servidor mínimo de la segunda opinión con IA. La página y las reglas funcionan sin él.
// Nunca registra ni guarda el texto recibido.
import { DurableObject } from "cloudflare:workers";
import { atender } from "./opinion.js";

/** Cuenta cuántas consultas hubo hoy (UTC, como el cupo de Cloudflare). Solo guarda fecha y número. */
export class Contador extends DurableObject {
  async tomar(limite) {
    const hoy = new Date().toISOString().slice(0, 10);
    const previo = (await this.ctx.storage.get("dia")) ?? {};
    const usados = previo.hoy === hoy ? previo.usados : 0;
    if (usados >= limite) return false;
    await this.ctx.storage.put("dia", { hoy, usados: usados + 1 });
    return true;
  }
}

export default { fetch: (peticion, env) => atender(peticion, env) };
