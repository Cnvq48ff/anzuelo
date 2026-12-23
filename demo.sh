#!/usr/bin/env bash
# Demo completa: analiza las muestras y arma demo/index.html.
# Uso: ./demo.sh [reglas|ollama|claude|auto]   (por defecto: reglas, sin IA)
set -euo pipefail
cd "$(dirname "$0")"
MOTOR="${1:-reglas}"
python3 -m anzuelo muestras/*.eml muestras/*.txt --motor "$MOTOR" --salida demo || true   # código 2 = hay maliciosos
python3 -m anzuelo.tablero demo
echo "Abre: python3 -m http.server 8797 -d demo  →  http://anzuelo.localhost:8797/"
