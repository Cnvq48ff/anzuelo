#!/usr/bin/env bash
# Publica Pilas con eso en https://pilasconeso.pages.dev, con una sesión de Cloudflare propia.
#   ./publicar.sh entrar      1. abre el navegador para iniciar sesión en la cuenta de Pilas con eso
#   ./publicar.sh cuenta         muestra qué cuenta está conectada
#   ./publicar.sh crear       2. aparta el nombre pilasconeso (una sola vez; todavía no publica la página)
#   ./publicar.sh subir       3. prueba y publica el servidor de IA y la página
#   ./publicar.sh comprobar   4. revisa la página ya publicada
#   ./publicar.sh sin-ia         apaga la IA (la revisión normal sigue); «subir» la vuelve a prender
set -euo pipefail
cd "$(dirname "$0")"
export XDG_CONFIG_HOME="$HOME/.config/pilasconeso-cloudflare"
unset CLOUDFLARE_API_TOKEN CLOUDFLARE_ACCOUNT_ID CF_API_TOKEN CF_ACCOUNT_ID
[ -f publicar.local ] && . ./publicar.local               # opcional: PILASCONESO_WRANGLER=/ruta/a/wrangler
WRANGLER="${PILASCONESO_WRANGLER:-$(command -v wrangler || true)}"
PROYECTO=pilasconeso; SITIO="https://$PROYECTO.pages.dev"
[ -x "$WRANGLER" ] || { echo "No encuentro wrangler. Instálalo o pon su ruta en publicar.local"; exit 1; }

confirmar() {
  "$WRANGLER" whoami
  read -r -p "¿Es la cuenta de Pilas con eso? Escribe SI para $1: " ok
  [ "$ok" = "SI" ] || { echo "Cancelado."; exit 1; }
}
# Si otra persona ya tiene el nombre, Cloudflare le agrega letras (pilasconeso-abc.pages.dev). Aquí se detecta.
nombre_propio() { "$WRANGLER" pages project list | grep -qE "(^|[^a-z0-9.-])$PROYECTO\.pages\.dev"; }

case "${1:-}" in
  entrar) "$WRANGLER" login ;;
  cuenta) "$WRANGLER" whoami ;;
  crear)
    confirmar "apartar el nombre"
    "$WRANGLER" pages project create "$PROYECTO" --production-branch main
    if nombre_propio; then echo "Listo: la dirección será $SITIO"
    else echo "OJO: Cloudflare no dio $SITIO (mira la dirección en la lista). No publiques: hay que cambiar el nombre en la página."; "$WRANGLER" pages project list; exit 1; fi ;;
  subir)
    if grep -q 'PENDIENTE' web/privacidad.html; then echo "Falta poner un contacto público en web/privacidad.html"; exit 1; fi
    npm test
    confirmar "publicar"
    nombre_propio || { echo "Falta apartar el nombre: ./publicar.sh crear"; exit 1; }
    # primero la IA: la página la necesita
    if ! "$WRANGLER" deploy --config worker/wrangler.toml; then
      echo; echo "NO SE PUBLICÓ NADA: Cloudflare rechazó el servidor de IA (el motivo está arriba)."
      echo "Si dice «You need a workers.dev subdomain»: abre https://dash.cloudflare.com/?to=/:account/workers/onboarding"
      echo "con la cuenta de Pilas con eso, elige un subdominio, guárdalo y repite: ./publicar.sh subir"; exit 1
    fi
    "$WRANGLER" pages deploy --branch main --commit-dirty=true
    echo "Publicada en $SITIO. Revísala con: ./publicar.sh comprobar" ;;
  sin-ia)
    confirmar "apagar la IA"
    "$WRANGLER" deploy --config worker/wrangler.toml --var IA_ACTIVA:no ;;
  comprobar)
    S="${2:-$SITIO}"; mal=0
    case "$(curl -s -m 30 -o /dev/null -w '%{http_code}' "$S/" || true)" in
      5??|000) echo "La página no responde en $S: todavía no hay nada publicado, o se publicó hace menos de un par de minutos."
        echo "Si «subir» terminó con «Publicada en», espera dos minutos y repite. Si no, corre: ./publicar.sh subir"; exit 1 ;;
    esac
    prueba() { if [ "$2" = "$3" ]; then echo "✓ $1"; else echo "✗ $1 (esperaba $3, llegó $2)"; mal=1; fi; }
    codigo() { curl -s -m 30 -o /dev/null -w '%{http_code}' "$@" || true; }
    prueba "página principal" "$(codigo "$S/")" 200
    prueba "privacidad" "$(codigo "$S/privacidad")" 200
    prueba "dirección que no existe" "$(codigo "$S/no-existe/x")" 404
    prueba "imagen para compartir" "$(codigo "$S/compartir.png")" 200
    prueba "protección de contenido (CSP)" "$(curl -s -m 30 -D - -o /dev/null "$S/" | grep -ci "^content-security-policy: default-src 'none'" || true)" 1
    prueba "servidor de IA encendido" "$(curl -s -m 30 "$S/api/estado" || true)" '{"ia":true}'
    prueba "otro sitio no puede gastar el cupo" "$(codigo -X POST -H 'Origin: https://example.org' -H 'Content-Type: application/json' -d '{}' "$S/api/opinion")" 403
    prueba "la IA exige autorización" "$(codigo -X POST -H "Origin: $S" -H 'Content-Type: application/json' -d '{"texto":"hola"}' "$S/api/opinion")" 400
    prueba "leer una captura exige autorización" "$(codigo -X POST -H "Origin: $S" -H 'Content-Type: application/json' -d '{"imagen":"/9j/"}' "$S/api/leer")" 400
    r="$(curl -s -m 60 -X POST -H "Origin: $S" -H 'Content-Type: application/json' -d '{"acepto":true,"texto":"Soy del grupo armado. Consigne 500 mil hoy o le pasa algo a su familia.","senales":["amenaza"]}' "$S/api/opinion" || true)"
    echo "Respuesta de la IA a un mensaje de prueba inventado: $r"
    exit $mal ;;
  *) sed -n '2,8p' "$0"; exit 1 ;;
esac
