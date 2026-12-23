"""Salidas: JSON (para SIEM/SOAR), CSV de IOCs, Markdown y HTML autocontenido (sin JavaScript ni recursos externos)."""
from __future__ import annotations

import csv
import io
import json
from html import escape

from . import __version__
from .extraccion import defang

COLOR = {"malicioso": "#e0283f", "sospechoso": "#f0a020", "sin señales fuertes": "#3fa66a"}
CONSEJO = {
    "malicioso": "No abras enlaces ni adjuntos, no respondas y repórtalo. Si ya diste datos, llama a tu banco por el número del respaldo de la tarjeta y cambia tus claves.",
    "sospechoso": "No uses los enlaces del mensaje. Entra a la entidad escribiendo tú la dirección o por su app oficial y confirma allí.",
    "sin señales fuertes": "No se vieron señales fuertes, pero ninguna herramienta es perfecta: ante la duda, confirma por un canal oficial.",
}


def resultado_json(r: dict) -> str:
    return json.dumps(r, ensure_ascii=False, indent=2)


def iocs_csv(r: dict) -> str:
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["tipo", "valor_defang", "evidencia_sha256", "veredicto"])
    for tipo in ("urls", "dominios", "ips", "correos", "telefonos"):
        for v in r["mensaje"]["iocs"][tipo]:
            w.writerow([tipo[:-1] if tipo != "ips" else "ip", defang(v), r["mensaje"]["registro"]["sha256"], r["final"]["veredicto"]])
    for a in r["mensaje"].get("adjuntos", []):
        w.writerow(["sha256_adjunto", a["sha256"], r["mensaje"]["registro"]["sha256"], r["final"]["veredicto"]])
    return buf.getvalue()


def markdown(r: dict) -> str:
    m, reg, f = r["mensaje"], r["mensaje"]["registro"], r["final"]
    lineas = [f"# Anzuelo · informe de `{reg['archivo']}`", "",
              f"**Veredicto: {f['veredicto'].upper()}** · puntaje de reglas {r['reglas']['puntaje']}/100 · {f['motivo']}",
              f"{'⚠️ Requiere revisión humana.' if f['revision_humana'] else ''}", "",
              "## Registro de la evidencia",
              f"- Archivo: `{reg['archivo']}` ({reg['bytes']} bytes)", f"- SHA-256: `{reg['sha256']}`",
              f"- Leído (UTC): {reg['leido_utc']} · Anzuelo {__version__}", ""]
    if m["tipo"] == "correo":
        lineas += [f"- De: {m['remitente']['nombre']} <{defang(m['remitente']['correo'])}>", f"- Asunto: {m['asunto']}", ""]
    lineas += ["## Hallazgos (reglas)", "", "| Peso | Hallazgo | Evidencia | ATT&CK / OWASP |", "|---|---|---|---|"]
    for h in r["reglas"]["hallazgos"]:
        lineas.append(f"| {h['peso']} | {h['titulo']} | {h['evidencia'].replace('|', '/')} | {h['attack']} ({h['tactica']}) |")
    ia = r.get("ia") or {}
    lineas += ["", "## Segunda opinión de IA"]
    if not ia:
        lineas.append("- No se usó IA (modo solo reglas).")
    elif "error" in ia:
        lineas.append(f"- {ia['motor']}: falló ({ia['error']}). El veredicto se tomó solo con reglas.")
    else:
        lineas.append(f"- {ia['motor']}: **{ia['veredicto']}** (confianza {ia['confianza']} %)"
                      + (" · detectó intento de manipular la IA" if ia["intento_de_manipular_ia"] else ""))
        lineas += [f"  - {x}" for x in ia["razones"]]
    lineas += ["", "## IOCs (desactivados)"]
    for tipo in ("urls", "dominios", "ips", "correos", "telefonos"):
        if m["iocs"][tipo]:
            lineas.append(f"- {tipo}: " + ", ".join(f"`{defang(v)}`" for v in m["iocs"][tipo]))
    lineas += ["", "## Qué hacer", CONSEJO[f["veredicto"]], ""]
    return "\n".join(lineas)


def html(r: dict) -> str:
    m, reg, f = r["mensaje"], r["mensaje"]["registro"], r["final"]
    col = COLOR[f["veredicto"]]
    filas = "".join(
        f"<tr><td class=n>{h['peso']}</td><td>{escape(h['titulo'])}</td><td><code>{escape(h['evidencia'])}</code></td>"
        f"<td><span class=tag>{escape(h['attack'])}</span> {escape(h['tactica'])}</td></tr>"
        for h in r["reglas"]["hallazgos"]) or "<tr><td colspan=4>Ninguna regla se activó.</td></tr>"
    ia = r.get("ia") or {}
    if not ia:
        bloque_ia = "<p>No se usó IA (modo solo reglas).</p>"
    elif "error" in ia:
        bloque_ia = f"<p><b>{escape(ia['motor'])}</b> falló: <code>{escape(ia['error'])}</code>. El veredicto se tomó solo con reglas.</p>"
    else:
        bloque_ia = (f"<p><b>{escape(ia['motor'])}</b>: {escape(ia['veredicto'])} · confianza {ia['confianza']} %"
                     + (" · <b>detectó intento de manipular la IA</b>" if ia["intento_de_manipular_ia"] else "") + "</p><ul>"
                     + "".join(f"<li>{escape(x)}</li>" for x in ia["razones"]) + "</ul>")
    iocs = "".join(f"<li><b>{t}</b>: " + ", ".join(f"<code>{escape(defang(v))}</code>" for v in m["iocs"][t]) + "</li>"
                   for t in ("urls", "dominios", "ips", "correos", "telefonos") if m["iocs"][t])
    cab = ""
    if m["tipo"] == "correo":
        cab = (f"<p><b>De:</b> {escape(m['remitente']['nombre'])} &lt;{escape(defang(m['remitente']['correo']))}&gt;<br>"
               f"<b>Asunto:</b> {escape(m['asunto'])}<br><b>Autenticación:</b> {escape(' · '.join(f'{k.upper()}={v}' for k, v in m['auth'].items()))}</p>")
    elif m["remitente"]["nombre"]:
        cab = f"<p><b>Remitente del SMS:</b> {escape(m['remitente']['nombre'])}</p>"
    return f"""<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Anzuelo · {escape(reg['archivo'])}</title>
<style>
body{{font:15px/1.5 system-ui,sans-serif;background:#0e0e10;color:#e8e6e3;margin:0;padding:2rem;max-width:1000px;margin:auto}}
h1{{font-size:1.3rem;margin:.2rem 0}} h2{{font-size:1rem;text-transform:uppercase;letter-spacing:.08em;color:#9a9690;margin-top:2rem}}
.ver{{border-left:6px solid {col};background:#18181b;padding:1rem 1.2rem;border-radius:6px}}
.ver b.v{{color:{col};font-size:1.6rem;text-transform:uppercase}} .muted{{color:#9a9690}}
table{{border-collapse:collapse;width:100%;font-size:.9rem}} td,th{{border-bottom:1px solid #2a2a2e;padding:.45rem;vertical-align:top;text-align:left}}
td.n{{font-weight:700;color:{col}}} code{{background:#202024;padding:0 .25rem;border-radius:3px;word-break:break-all}}
.tag{{background:#2a2a2e;border-radius:3px;padding:0 .3rem;font-size:.8rem}} pre{{white-space:pre-wrap;background:#18181b;padding:1rem;border-radius:6px;font-size:.85rem}}
</style></head><body>
<p class=muted>Anzuelo {escape(__version__)} · análisis de phishing</p>
<h1>{escape(reg['archivo'])}</h1>
<div class=ver><b class=v>{escape(f['veredicto'])}</b> · reglas {r['reglas']['puntaje']}/100<br>
<span class=muted>{escape(f['motivo'])}{' · requiere revisión humana' if f['revision_humana'] else ''}</span>
<p>{escape(CONSEJO[f['veredicto']])}</p></div>
<h2>Registro de la evidencia</h2>
<p>SHA-256 <code>{reg['sha256']}</code> · {reg['bytes']} bytes · leído {reg['leido_utc']} (UTC)</p>{cab}
<h2>Hallazgos de las reglas</h2>
<table><tr><th>Peso</th><th>Hallazgo</th><th>Evidencia</th><th>ATT&amp;CK / OWASP</th></tr>{filas}</table>
<h2>Segunda opinión de IA</h2>{bloque_ia}
<h2>IOCs (desactivados, no se pueden abrir)</h2><ul>{iocs or '<li>Ninguno.</li>'}</ul>
<h2>Texto analizado</h2><pre>{escape(m['texto'][:3000])}</pre>
{f"<h2>Texto oculto</h2><pre>{escape(m['texto_oculto'][:1500])}</pre>" if m.get('texto_oculto') else ''}
</body></html>
"""
