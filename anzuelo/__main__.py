"""Uso: python3 -m anzuelo ARCHIVO... [--motor reglas|ollama|claude|auto] [--salida CARPETA] [--json]"""
from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

from . import __version__, ia, informe, reglas
from .extraccion import leer_evidencia

ICONO = {"malicioso": "🔴", "sospechoso": "🟠", "sin señales fuertes": "🟢"}


def analizar(ruta: str | Path, motor: str = "reglas") -> dict:
    m = leer_evidencia(ruta)
    r = reglas.evaluar(m)
    opinion = ia.opinar(m, motor)
    return {"anzuelo": __version__, "mensaje": m, "reglas": r, "ia": opinion, "final": ia.combinar(r, opinion)}


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="anzuelo", description="Analiza correos (.eml) y SMS (.txt) sospechosos.")
    p.add_argument("archivos", nargs="+", help="archivos .eml o .txt")
    p.add_argument("--motor", default=os.environ.get("ANZUELO_MOTOR", "reglas"),
                   choices=["reglas", "ollama", "claude", "auto"], help="IA para la segunda opinión (por defecto: solo reglas)")
    p.add_argument("--salida", help="carpeta donde guardar informe .html, .md, .json y .iocs.csv por archivo")
    p.add_argument("--json", action="store_true", help="imprime el resultado completo en JSON")
    a = p.parse_args(argv)

    peor = 0
    for ruta in a.archivos:
        r = analizar(ruta, a.motor)
        f = r["final"]
        peor = max(peor, ia.ORDEN[f["veredicto"]])
        if a.json:
            print(informe.resultado_json(r))
        else:
            extra = ""
            if r["ia"]:
                extra = f" · IA: {r['ia'].get('veredicto') or 'falló'}"
            print(f"{ICONO[f['veredicto']]} {Path(ruta).name}: {f['veredicto'].upper()} "
                  f"(reglas {r['reglas']['puntaje']}/100{extra})")
            for h in r["reglas"]["hallazgos"]:
                print(f"   +{h['peso']:>2} {h['titulo']} [{h['attack']}]")
            if r["ia"] and "error" in r["ia"]:
                print(f"   (IA {r['ia']['motor']} falló: {r['ia']['error'][:120]})")
            print(f"   → {f['motivo']}")
        if a.salida:
            d = Path(a.salida)
            d.mkdir(parents=True, exist_ok=True)
            base = d / Path(ruta).stem
            base.with_suffix(".html").write_text(informe.html(r), encoding="utf-8")
            base.with_suffix(".md").write_text(informe.markdown(r), encoding="utf-8")
            base.with_suffix(".json").write_text(informe.resultado_json(r), encoding="utf-8")
            Path(str(base) + ".iocs.csv").write_text(informe.iocs_csv(r), encoding="utf-8")
    # código de salida útil para automatizar: 0 limpio, 1 sospechoso, 2 malicioso
    return peor


if __name__ == "__main__":
    sys.exit(main())
