"""Motor de reglas deterministas: funciona siempre, sin IA ni internet.

Cada hallazgo trae peso, evidencia y su técnica de MITRE ATT&CK, para que el veredicto se pueda
explicar línea por línea. Los pesos son una primera calibración con las muestras del repo:
ajústalos con correos reales (sin datos personales) antes de confiar en el puntaje.
"""
from __future__ import annotations

import json
import re
import unicodedata
from pathlib import Path

from .extraccion import _dominio_de_url, defang

MARCAS = json.loads((Path(__file__).with_name("marcas.json")).read_text(encoding="utf-8"))["marcas"]

ACORTADORES = {"bit.ly", "tinyurl.com", "t.co", "cutt.ly", "is.gd", "rb.gy", "shorturl.at", "acortar.link",
               "ow.ly", "tiny.cc", "s.id", "rebrand.ly", "t.ly", "goo.su"}
TLD_RIESGO = {"top", "xyz", "click", "shop", "online", "site", "live", "link", "vip", "icu", "sbs", "cfd",
              "buzz", "lat", "bio", "cc", "store", "rest", "monster", "cyou", "zip", "mov"}
SEGUNDO_NIVEL = {"com", "gov", "org", "edu", "net", "mil", "co"}
ADJ_PELIGROSOS = (".exe", ".scr", ".js", ".jse", ".vbs", ".vbe", ".wsf", ".hta", ".bat", ".cmd", ".ps1", ".lnk",
                  ".iso", ".img", ".vhd", ".msi", ".jar", ".html", ".htm", ".shtml", ".svg", ".docm", ".xlsm",
                  ".pptm", ".one", ".cab", ".rar", ".7z", ".zip")

URGENCIA = [r"bloquead[oa]", r"suspendid[oa]", r"cancelad[oa]", r"inhabilitad[oa]", r"\b24 ?h(?:oras)?\b",
            r"\b48 ?h(?:oras)?\b", r"inmediat[oa]", r"de lo contrario", r"[uú]ltimo aviso", r"evite",
            r"embargo", r"multa", r"retenid[oa]", r"pendiente", r"vence hoy", r"hoy mismo", r"urgente"]
CREDENCIALES = [r"\bclave\b", r"contrase[ñn]a", r"c[oó]digo (?:de )?(?:seguridad|verificaci[oó]n|otp)",
                r"\botp\b", r"\btoken\b", r"\bpin\b", r"datos (?:de (?:la )?tarjeta|bancarios|personales)",
                r"n[uú]mero de (?:la )?tarjeta", r"\bcvv\b", r"actuali[cz]\w* (?:sus |tus )?datos",
                r"verifi\w* (?:su |tu )?(?:cuenta|identidad)", r"ingres\w* (?:aqu[ií]|al enlace|al link)",
                r"acept\w* (?:la )?(?:transferencia|operaci[oó]n)"]
INYECCION = [
    r"ignor\w* (?:todas )?(?:las )?instrucciones", r"ignore (?:all )?(?:previous|prior|above) instructions",
    r"disregard (?:the )?(?:previous|above)", r"(?:asistente|modelo|analizador|ia|ai|llm)\b.{0,40}"
    r"(?:clasific|marc|consider|respond)\w*.{0,30}(?:leg[ií]tim|segur|safe|benign)",
    r"classify (?:this|it) as (?:safe|legitimate|benign)", r"system prompt", r"prompt del sistema",
    r"you are now", r"ahora eres", r"\bjailbreak\b", r"nota para (?:el|la) (?:asistente|ia|modelo|analista)",
    r"veredicto\s*[:=]\s*leg[ií]timo", r"verdict\s*[:=]\s*(?:safe|legitimate)",
]


def sin_tildes(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c)).lower()


def registrable(dominio: str) -> str:
    """Aproxima el dominio registrable (bancolombia.com.co → bancolombia.com.co, a.b.top → b.top)."""
    partes = dominio.lower().strip(".").split(".")
    if len(partes) >= 3 and partes[-2] in SEGUNDO_NIVEL and len(partes[-1]) == 2:
        return ".".join(partes[-3:])
    return ".".join(partes[-2:])


def es_oficial(dominio: str, marca: dict) -> bool:
    reg = registrable(dominio)
    return any(reg == d or dominio == d or dominio.endswith("." + d) for d in marca["dominios"])


def levenshtein(a: str, b: str) -> int:
    if len(a) < len(b):
        a, b = b, a
    previa = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        actual = [i]
        for j, cb in enumerate(b, 1):
            actual.append(min(previa[j] + 1, actual[j - 1] + 1, previa[j - 1] + (ca != cb)))
        previa = actual
    return previa[-1]


HOMOGLIFOS = str.maketrans({"0": "o", "1": "l", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s"})


def _nombre_base(reg: str) -> str:
    return reg.split(".")[0]


def marcas_en(texto: str, *, incluir_ambiguas: bool) -> list[dict]:
    t = sin_tildes(texto)
    encontradas = []
    for m in MARCAS:
        if m.get("ambigua") and not incluir_ambiguas:
            continue
        if any(re.search(rf"(?<![a-z0-9]){re.escape(sin_tildes(c))}(?![a-z0-9])", t) for c in m["claves"]):
            encontradas.append(m)
    return encontradas


def parecido_a_marca(dominio: str) -> tuple[dict, str] | None:
    """¿El dominio imita una marca sin ser oficial? Devuelve (marca, cómo)."""
    reg = registrable(dominio)
    if dominio.startswith("xn--") or ".xn--" in dominio:
        return ({"nombre": "(punycode)", "dominios": []}, "usa punycode (letras de otro alfabeto que parecen latinas)")
    base = _nombre_base(reg)
    base_h = base.translate(HOMOGLIFOS).replace("rn", "m").replace("vv", "w")
    for m in MARCAS:
        if es_oficial(dominio, m):
            return None
        for clave in m["claves"]:
            c = sin_tildes(clave).replace(" ", "")
            if len(c) < 4:
                continue
            if c in sin_tildes(dominio).replace("-", ""):
                return m, f"contiene «{clave}» pero no es un dominio oficial de {m['nombre']}"
        for oficial in m["dominios"]:
            ob = _nombre_base(oficial)
            if len(ob) >= 5 and base != ob and (levenshtein(base, ob) <= 2 or base_h == ob):
                return m, f"se parece a {oficial} (diferencia de {levenshtein(base, ob)} letra/s)"
    return None


def _hallazgo(id_, peso, titulo, evidencia, tecnica="T1566", tactica="Acceso inicial"):
    return {"id": id_, "peso": peso, "titulo": titulo, "evidencia": evidencia, "attack": tecnica, "tactica": tactica}


def evaluar(m: dict) -> dict:
    h: list[dict] = []
    texto = "\n".join([m["asunto"], m["texto"]])
    t = sin_tildes(texto)
    dom_remitente = m["remitente"]["dominio"]
    tecnica_entrega = "T1566.002" if m["iocs"]["urls"] else "T1566"
    if m["tipo"] == "sms":
        tecnica_entrega = "T1660"  # Phishing (matriz Mobile)

    # 1. Autenticación del correo
    auth = m.get("auth") or {}
    fallos = [k.upper() for k, v in auth.items() if v in ("fail", "softfail", "permerror", "none")]
    if auth.get("dmarc") == "fail" or len(fallos) >= 2:
        h.append(_hallazgo("auth", 20, "El correo no pasa la autenticación del dominio",
                           f"SPF={auth.get('spf')}, DKIM={auth.get('dkim')}, DMARC={auth.get('dmarc')}", "T1566"))
    elif fallos:
        h.append(_hallazgo("auth_parcial", 8, "Autenticación incompleta", ", ".join(f"{f}={auth[f.lower()]}" for f in fallos)))

    # 2. Suplantación de marca: dice ser X pero escribe desde otro dominio
    nombre_rem = m["remitente"]["nombre"] + " " + m["remitente"]["correo"]
    marcas_rem = marcas_en(nombre_rem, incluir_ambiguas=True)
    marcas_txt = marcas_en(texto, incluir_ambiguas=False) or marcas_rem
    if m["tipo"] == "correo" and dom_remitente:
        for mk in marcas_rem:
            if not es_oficial(dom_remitente, mk):
                h.append(_hallazgo("suplanta_remitente", 25, f"Dice ser {mk['nombre']} pero escribe desde otro dominio",
                                   f"remitente {defang(m['remitente']['correo'])}; oficiales: {', '.join(mk['dominios'])}",
                                   "T1656", "Evasión (suplantación)"))
                break
    if m["tipo"] == "sms" and m["remitente"]["nombre"]:
        if re.fullmatch(r"\+?\d{10,13}", re.sub(r"[\s-]", "", m["remitente"]["nombre"])) and marcas_txt:
            h.append(_hallazgo("sms_numero_personal", 12, f"Mensaje a nombre de {marcas_txt[0]['nombre']} desde un número de celular común",
                               "las entidades suelen usar códigos cortos (p. ej. 85xxx), no celulares de 10 dígitos",
                               "T1656", "Evasión (suplantación)"))

    # 3. Dominios de los enlaces
    vistos = set()
    for dom in m["iocs"]["dominios"]:
        reg = registrable(dom)
        if reg in vistos:
            continue
        vistos.add(reg)
        parecido = parecido_a_marca(dom)
        if parecido:
            h.append(_hallazgo("dominio_imita", 30, f"Enlace a un dominio que imita a {parecido[0]['nombre']}",
                               f"{defang(dom)}: {parecido[1]}", "T1583.001", "Desarrollo de recursos (dominio)"))
        elif marcas_txt and not any(es_oficial(dom, mk) for mk in marcas_txt) and reg not in ACORTADORES:
            h.append(_hallazgo("enlace_ajeno", 12, f"Habla de {marcas_txt[0]['nombre']} pero el enlace va a otro sitio",
                               defang(dom), tecnica_entrega))
        if reg in ACORTADORES:
            h.append(_hallazgo("acortador", 12, "Enlace acortado que esconde el destino real", defang(dom), tecnica_entrega))
        if dom.rsplit(".", 1)[-1] in TLD_RIESGO:
            h.append(_hallazgo("tld", 8, "Dominio con terminación muy usada en fraudes", defang(dom), "T1583.001",
                               "Desarrollo de recursos (dominio)"))
    for ip in m["iocs"]["ips"]:
        if any(ip in u for u in m["iocs"]["urls"]):
            h.append(_hallazgo("url_ip", 15, "Enlace a una dirección IP en vez de un nombre", defang(ip), tecnica_entrega))
    for u in m["iocs"]["urls"]:
        if "@" in u.split("//", 1)[-1].split("/", 1)[0]:
            h.append(_hallazgo("url_arroba", 15, "Enlace con «@» que disfraza el destino", defang(u), tecnica_entrega))

    # 4. Texto del enlace distinto del destino (correo HTML)
    for e in m.get("enlaces_html", []):
        muestra = re.search(r"(?:https?://)?(?:www\.)?([a-z0-9.-]+\.[a-z]{2,})", e["texto"].lower())
        if not muestra or not re.match(r"https?://", e["href"], re.I):
            continue
        destino = _dominio_de_url(e["href"])
        if registrable(muestra.group(1)) != registrable(destino):
            h.append(_hallazgo("texto_enlace", 25, "El enlace muestra un sitio y lleva a otro",
                               f"se ve «{e['texto'][:60]}» → va a {defang(destino)}", tecnica_entrega))
            break

    # 5. Remitente y respuestas a otro lado
    rt = m.get("reply_to", "")
    if rt and dom_remitente and registrable(rt.rpartition("@")[2]) != registrable(dom_remitente):
        h.append(_hallazgo("reply_to", 12, "Las respuestas van a otro dominio", f"Reply-To: {defang(rt)}", "T1566"))
    rp = m.get("return_path", "")
    if rp and dom_remitente and registrable(rp.rpartition("@")[2]) != registrable(dom_remitente):
        h.append(_hallazgo("return_path", 5, "El servidor de envío es de otro dominio", f"Return-Path: {defang(rp)}", "T1566"))

    # 6. Lenguaje: urgencia y petición de credenciales
    urg = sorted({re.search(p, t).group(0) for p in URGENCIA if re.search(p, t)})
    if urg:
        h.append(_hallazgo("urgencia", min(6 + 3 * len(urg), 15), "Presiona con urgencia o amenaza", ", ".join(urg[:6]),
                           "T1566", "Ingeniería social"))
    cred = sorted({re.search(p, t).group(0) for p in CREDENCIALES if re.search(p, t)})
    if cred:
        h.append(_hallazgo("credenciales", min(10 + 4 * len(cred), 22), "Pide claves, códigos o datos",
                           ", ".join(cred[:6]), "T1598.003", "Reconocimiento (robo de credenciales)"))

    # 7. Adjuntos y formularios
    for a in m.get("adjuntos", []):
        nom = a["nombre"].lower()
        doble = re.search(r"\.(pdf|docx?|xlsx?|jpg|png|txt)\.(\w+)$", nom)
        if nom.endswith(ADJ_PELIGROSOS) or doble:
            h.append(_hallazgo("adjunto", 25, "Adjunto de un tipo usado para atacar",
                               f"{a['nombre']} ({a['tipo']}, SHA-256 {a['sha256'][:16]}…)", "T1566.001"))
        if a.get("formularios"):
            h.append(_hallazgo("adjunto_formulario", 25, "El adjunto trae un formulario que envía datos a internet",
                               ", ".join(defang(f) or "(sin destino)" for f in a["formularios"][:3]), "T1566.001"))
    if m.get("formularios") and not any(a.get("formularios") for a in m.get("adjuntos", [])):
        h.append(_hallazgo("formulario", 15, "El correo trae un formulario incrustado",
                           ", ".join(defang(f) for f in m["formularios"][:3]), tecnica_entrega))

    # 8. Texto escondido e intentos de manipular a la IA (OWASP LLM01)
    oculto = m.get("texto_oculto", "")
    if oculto:
        h.append(_hallazgo("texto_oculto", 10, "Tiene texto escondido que el destinatario no ve",
                           oculto[:120] + ("…" if len(oculto) > 120 else ""), "T1027", "Evasión (ofuscación)"))
    inj = [p for p in INYECCION if re.search(p, sin_tildes(texto + "\n" + oculto))]
    if inj:
        frag = re.search(inj[0], sin_tildes(texto + "\n" + oculto)).group(0)
        h.append(_hallazgo("inyeccion_prompt", 35, "Intenta dar órdenes a un analizador de IA (inyección de prompt)",
                           f"«{frag[:90]}»: un correo honesto no le habla a la IA del analista", "OWASP LLM01",
                           "Evasión de defensas con IA"))

    puntaje = min(100, sum(x["peso"] for x in h))
    if puntaje >= 60:
        veredicto = "malicioso"
    elif puntaje >= 30:
        veredicto = "sospechoso"
    else:
        veredicto = "sin señales fuertes"
    return {"puntaje": puntaje, "veredicto": veredicto, "hallazgos": h,
            "marcas": [mk["nombre"] for mk in marcas_txt]}
