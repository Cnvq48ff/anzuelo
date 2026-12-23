"""Arma demo/index.html con la lista de informes (python3 -m anzuelo.tablero CARPETA)."""
from __future__ import annotations

import json
import sys
from html import escape
from pathlib import Path

from .informe import COLOR


def construir(carpeta: Path) -> Path:
    filas = []
    for j in sorted(carpeta.glob("*.json")):
        r = json.loads(j.read_text(encoding="utf-8"))
        f, ia = r["final"], r.get("ia") or {}
        ia_txt = "—" if not ia else (f"falló" if "error" in ia else f"{ia['veredicto']} ({ia['confianza']} %)")
        tecnicas = sorted({h["attack"] for h in r["reglas"]["hallazgos"]})
        filas.append(
            f"<tr><td><a href='{escape(j.stem)}.html'>{escape(r['mensaje']['registro']['archivo'])}</a></td>"
            f"<td>{escape(r['mensaje']['tipo'])}</td>"
            f"<td><b style='color:{COLOR[f['veredicto']]}'>{escape(f['veredicto'])}</b></td>"
            f"<td>{r['reglas']['puntaje']}</td><td>{escape(ia_txt)}</td>"
            f"<td>{escape(', '.join(tecnicas))}</td></tr>")
    html = f"""<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Anzuelo · demo</title>
<style>body{{font:15px/1.5 system-ui,sans-serif;background:#0e0e10;color:#e8e6e3;max-width:1100px;margin:auto;padding:2rem}}
table{{border-collapse:collapse;width:100%}}td,th{{border-bottom:1px solid #2a2a2e;padding:.5rem;text-align:left}}a{{color:#8ab4ff}}
.muted{{color:#9a9690}}</style></head><body>
<h1>Anzuelo · bandeja de reportes</h1>
<p class=muted>Muestras sintéticas de fraude colombiano analizadas con reglas + IA. Abre cada una para ver la evidencia.</p>
<table><tr><th>Evidencia</th><th>Tipo</th><th>Veredicto</th><th>Reglas</th><th>IA</th><th>ATT&amp;CK / OWASP</th></tr>
{''.join(filas)}</table></body></html>
"""
    salida = carpeta / "index.html"
    salida.write_text(html, encoding="utf-8")
    return salida


if __name__ == "__main__":
    print(construir(Path(sys.argv[1] if len(sys.argv) > 1 else "demo")))
