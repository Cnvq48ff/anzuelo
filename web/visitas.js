// Cuenta una visita: solo envía la dirección de la página. Sin cookies, sin identificar a nadie, sin guardar nada aquí.
// No suma si recargas o si vienes de otra página de este mismo sitio.
(() => {
  const entrada = performance.getEntriesByType("navigation")[0];
  if (navigator.webdriver || (entrada && entrada.type !== "navigate")) return;
  if (document.referrer.startsWith(location.origin + "/")) return;
  fetch("https://contador-visitas.zack51485154.workers.dev/", { method: "POST", mode: "no-cors", credentials: "omit", keepalive: true, referrerPolicy: "origin", body: location.pathname }).catch(() => {});
})();
