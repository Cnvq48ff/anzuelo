"""Lectura de la evidencia (.eml o texto de SMS) y extracción de indicadores (IOCs).

Solo usa la biblioteca estándar. Nada de lo que se lee aquí se abre, se descarga ni se ejecuta:
los enlaces y adjuntos se tratan como texto.
"""
from __future__ import annotations

import hashlib
import html
import ipaddress
import re
from datetime import datetime, timezone
from email import policy
from email.parser import BytesParser
from email.utils import getaddresses, parseaddr
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

# --- Normalización de enlaces «desactivados» (hxxp, [.]) que suelen traer los reportes ---
_REFANG = [
    (re.compile(r"h[xX]{2}p(s?)://"), r"http\1://"),
    (re.compile(r"\[\.\]|\(\.\)|\{\.\}"), "."),
    (re.compile(r"\[:\]"), ":"),
    (re.compile(r"\[@\]"), "@"),
]

RE_URL = re.compile(r"""\b(?:https?://|www\.)[^\s<>"'(){}\[\]]+""", re.I)
# Dominio «desnudo» en SMS (p. ej. «entra a mi-banco.top/x»)
RE_DOMINIO_DESNUDO = re.compile(
    r"\b((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|co|net|org|info|top|xyz|click|shop|online|site|live|"
    r"link|app|vip|icu|cc|ly|me|io|store|lat|bio|sbs|cfd|buzz|gov\.co|com\.co))(/[^\s]*)?",
    re.I,
)
RE_CORREO = re.compile(r"\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b")
RE_IPV4 = re.compile(r"\b(?:\d{1,3}\.){3}\d{1,3}\b")
RE_TEL = re.compile(r"(?<!\d)(?:\+?57[\s-]?)?3\d{2}[\s-]?\d{3}[\s-]?\d{4}(?!\d)")


def refang(texto: str) -> str:
    for patron, cambio in _REFANG:
        texto = patron.sub(cambio, texto)
    return texto


def defang(valor: str) -> str:
    """Versión segura para informes: no se puede abrir con un clic."""
    return valor.replace("http", "hxxp").replace(".", "[.]") if valor else valor


class _LectorHTML(HTMLParser):
    """Saca texto visible, texto oculto y pares (texto del enlace, destino real)."""

    OCULTO = re.compile(
        r"display\s*:\s*none|visibility\s*:\s*hidden|font-size\s*:\s*0|opacity\s*:\s*0(?:\.0+)?\b|"
        r"color\s*:\s*(?:#fff(?:fff)?|white)\b|max-height\s*:\s*0|height\s*:\s*0",
        re.I,
    )
    VACIOS = {"br", "img", "hr", "meta", "link", "input", "wbr", "area", "base", "col", "source"}

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.visible: list[str] = []
        self.oculto: list[str] = []
        self.enlaces: list[dict] = []
        self.formularios: list[str] = []
        self._pila: list[bool] = []  # por etiqueta abierta: ¿está oculta?
        self._enlace: dict | None = None
        self._saltar = 0  # dentro de <script>/<style>

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ("script", "style"):
            self._saltar += 1
        if tag == "form":
            self.formularios.append(a.get("action") or "")
        if tag == "a" and a.get("href"):
            self._enlace = {"href": a["href"].strip(), "texto": ""}
        if tag in self.VACIOS:
            return
        oculto_padre = bool(self._pila and self._pila[-1])
        self._pila.append(oculto_padre or bool(self.OCULTO.search(a.get("style") or "")) or "hidden" in a)

    def handle_endtag(self, tag):
        if tag in ("script", "style") and self._saltar:
            self._saltar -= 1
        if tag == "a" and self._enlace is not None:
            self._enlace["texto"] = self._enlace["texto"].strip()
            self.enlaces.append(self._enlace)
            self._enlace = None
        if tag not in self.VACIOS and self._pila:
            self._pila.pop()

    def handle_data(self, data):
        if self._saltar or not data.strip():
            return
        (self.oculto if self._pila and self._pila[-1] else self.visible).append(data.strip())
        if self._enlace is not None:
            self._enlace["texto"] += data


def _dominio_de_url(url: str) -> str:
    if url.lower().startswith("www."):
        url = "http://" + url
    try:
        host = urlsplit(url).hostname or ""
    except ValueError:
        return ""
    return host.rstrip(".").lower()


def _limpiar_url(u: str) -> str:
    return u.rstrip(".,;:!?)»")


def extraer_iocs(texto: str, enlaces_html: list[dict] | None = None) -> dict:
    texto = refang(texto)
    urls = [_limpiar_url(u) for u in RE_URL.findall(texto)]
    for e in enlaces_html or []:
        if re.match(r"https?://", e["href"], re.I):
            urls.append(_limpiar_url(refang(e["href"])))
    # dominios sueltos de SMS que no traen http://
    ya = {_dominio_de_url(u) for u in urls}
    for m in RE_DOMINIO_DESNUDO.finditer(texto):
        dom = m.group(1).lower()
        # se salta si ya salió en una URL, si es parte de otro dominio o de un correo (usuario@dominio)
        previo = texto[m.start() - 1] if m.start() else " "
        if dom in ya or any(d.endswith("." + dom) for d in ya) or previo in "@.-/":
            continue
        urls.append("http://" + dom + (m.group(2) or ""))
        ya.add(dom)
    urls = list(dict.fromkeys(urls))
    dominios = list(dict.fromkeys(d for d in (_dominio_de_url(u) for u in urls) if d))
    ips = []
    for ip in RE_IPV4.findall(texto) + [d for d in dominios if RE_IPV4.fullmatch(d)]:
        try:
            ipaddress.ip_address(ip)
            ips.append(ip)
        except ValueError:
            pass
    return {
        "urls": urls,
        "dominios": dominios,
        "ips": list(dict.fromkeys(ips)),
        "correos": list(dict.fromkeys(c.lower() for c in RE_CORREO.findall(texto))),
        "telefonos": list(dict.fromkeys(re.sub(r"[\s-]", "", t) for t in RE_TEL.findall(texto))),
    }


def _sha256(datos: bytes) -> str:
    return hashlib.sha256(datos).hexdigest()


def _auth_results(cabeceras: list[str]) -> dict:
    res = {}
    junto = " ".join(cabeceras).lower()
    for mec in ("spf", "dkim", "dmarc"):
        m = re.search(rf"\b{mec}\s*=\s*([a-z]+)", junto)
        res[mec] = m.group(1) if m else "ausente"
    return res


def leer_evidencia(ruta: str | Path) -> dict:
    """Devuelve un diccionario normalizado con todo lo que se analiza después."""
    ruta = Path(ruta)
    crudo = ruta.read_bytes()
    registro = {
        "archivo": ruta.name,
        "sha256": _sha256(crudo),
        "bytes": len(crudo),
        "leido_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    es_correo = ruta.suffix.lower() == ".eml" or re.match(rb"(?im)^(from|received|return-path):", crudo[:2000])
    if not es_correo:
        texto = crudo.decode("utf-8", errors="replace")
        # Primera línea opcional «De: <remitente>» en los SMS de ejemplo
        remitente = ""
        m = re.match(r"(?i)\s*(?:de|from)\s*:\s*(.+)\n", texto)
        if m:
            remitente, texto = m.group(1).strip(), texto[m.end():]
        return {
            "tipo": "sms",
            "registro": registro,
            "remitente": {"nombre": remitente, "correo": "", "dominio": ""},
            "asunto": "",
            "texto": texto.strip(),
            "texto_oculto": "",
            "enlaces_html": [],
            "formularios": [],
            "adjuntos": [],
            "auth": {},
            "reply_to": "",
            "return_path": "",
            "iocs": extraer_iocs(texto),
        }

    msg = BytesParser(policy=policy.default).parsebytes(crudo)
    nombre, correo = parseaddr(str(msg.get("From", "")))
    reply = getaddresses([str(msg.get("Reply-To", ""))])
    rpath = parseaddr(str(msg.get("Return-Path", "")))[1]
    visible, oculto, enlaces, formularios, adjuntos = [], [], [], [], []

    for parte in msg.walk():
        if parte.is_multipart():
            continue
        tipo = parte.get_content_type()
        nombre_adj = parte.get_filename()
        disp = (parte.get_content_disposition() or "").lower()
        if nombre_adj or disp == "attachment":
            datos = parte.get_payload(decode=True) or b""
            adj = {"nombre": nombre_adj or "(sin nombre)", "tipo": tipo, "bytes": len(datos), "sha256": _sha256(datos)}
            # Un adjunto HTML se inspecciona como texto (sin renderizar) porque es un truco común
            if tipo == "text/html" or (nombre_adj or "").lower().endswith((".htm", ".html", ".shtml")):
                lector = _LectorHTML()
                lector.feed(datos.decode("utf-8", errors="replace"))
                adj["formularios"] = lector.formularios
                adj["texto"] = " ".join(lector.visible)[:500]
                formularios += lector.formularios
                enlaces += lector.enlaces
            adjuntos.append(adj)
            continue
        try:
            contenido = parte.get_content()
        except (LookupError, ValueError):
            contenido = (parte.get_payload(decode=True) or b"").decode("utf-8", errors="replace")
        if tipo == "text/html":
            lector = _LectorHTML()
            lector.feed(contenido)
            visible += lector.visible
            oculto += lector.oculto
            enlaces += lector.enlaces
            formularios += lector.formularios
        elif tipo == "text/plain":
            visible.append(contenido)

    texto = html.unescape("\n".join(visible))
    texto_oculto = "\n".join(oculto)
    todo = "\n".join([str(msg.get("Subject", "")), texto, texto_oculto])
    correo = correo.lower()
    return {
        "tipo": "correo",
        "registro": registro,
        "remitente": {"nombre": nombre, "correo": correo, "dominio": correo.rpartition("@")[2]},
        "asunto": str(msg.get("Subject", "")),
        "texto": texto.strip(),
        "texto_oculto": texto_oculto.strip(),
        "enlaces_html": enlaces,
        "formularios": formularios,
        "adjuntos": adjuntos,
        "auth": _auth_results([str(h) for h in msg.get_all("Authentication-Results", [])]),
        "reply_to": (reply[0][1].lower() if reply and reply[0][1] else ""),
        "return_path": rpath.lower(),
        "recibido": [str(h) for h in msg.get_all("Received", [])],
        "iocs": extraer_iocs(todo + "\n" + "\n".join(formularios), enlaces),
    }
