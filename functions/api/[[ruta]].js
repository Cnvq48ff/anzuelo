// Puente entre la página (Pages) y el servidor de IA. Pasa la petición tal cual, sin leerla ni registrarla.
export async function onRequest({ request, env }) {
  try { return await env.IA.fetch(request); } catch {
    return Response.json({ error: "La IA no está disponible ahora. Las reglas de la página siguen funcionando." }, { status: 503, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  }
}
