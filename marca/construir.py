"""Construye los conceptos de logo de «Pilas con eso». Las letras salen de Overpass (OFL) convertidas a trazos.
   python3 construir.py   → a|b|c-simbolo.svg y a|b|c-logo.svg"""
import sys, types, subprocess, pathlib
if True:  # fontTools pide el módulo brotli para leer woff2; aquí lo resuelve Node, que ya lo trae
    try: import brotli
    except ImportError:
        m = types.ModuleType('brotli'); m.error = Exception
        m.decompress = lambda b: subprocess.run(['node','-e','const c=[];process.stdin.on("data",d=>c.push(d)).on("end",()=>process.stdout.write(require("zlib").brotliDecompressSync(Buffer.concat(c))))'],input=b,capture_output=True,check=True).stdout
        class D:  # la forma nueva de llamarlo (fontTools 4.69)
            def __init__(s): s.b = b''; s.fin = False
            def process(s, b, **k): s.fin = True; return m.decompress(b)
            def is_finished(s): return s.fin
            def can_accept_more_data(s): return not s.fin
        m.Decompressor = D
        m.version = m.__version__ = '1.0'; sys.modules['brotli'] = m
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
f = TTFont('../web/fuentes/overpass.woff2')
if 'fvar' in f: f = instantiateVariableFont(f, {'wght': 900})
GS, CM, UPM = f.getGlyphSet(), f.getBestCmap(), f['head'].unitsPerEm
def letras(txt, x, y, px, pegado=-.022, pila=False):
    """Devuelve (trazos, ancho). Con pila=True la «i» se dibuja como una pila."""
    e, d, x0 = px / UPM, [], x
    for c in txt:
        n = CM[ord(c)]; a = GS[n].width * e
        if c == 'i' and pila:
            b = BoundsPen(GS); GS[n].draw(b); l = CM[ord('l')]; bl = BoundsPen(GS); GS[l].draw(bl)
            w = (b.bounds[2] - b.bounds[0]) * e * 1.42; xh = 0.0; bx = BoundsPen(GS); GS[CM[ord('x')]].draw(bx) if ord('x') in CM else GS[CM[ord('n')]].draw(bx)
            alto = bx.bounds[3] * e; h = px * .012; tope = bl.bounds[3] * e; lx = x + b.bounds[0] * e
            d.append(pila_en(lx, y - tope, w, tope, )); a += w - (b.bounds[2] - b.bounds[0]) * e
        else:
            p = SVGPathPen(GS, ntos=lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')); GS[n].draw(TransformPen(p, (e, 0, 0, -e, x, y))); d.append(p.getCommands())
        x += a + px * pegado
    return ''.join(d), x - px * pegado - x0
def caja(x, y, w, h, r): return f'M{x+r:.1f} {y:.1f}h{w-2*r:.1f}a{r:.1f} {r:.1f} 0 0 1 {r:.1f} {r:.1f}v{h-2*r:.1f}a{r:.1f} {r:.1f} 0 0 1 {-r:.1f} {r:.1f}h{-(w-2*r):.1f}a{r:.1f} {r:.1f} 0 0 1 {-r:.1f} {-r:.1f}v{-(h-2*r):.1f}a{r:.1f} {r:.1f} 0 0 1 {r:.1f} {-r:.1f}z'
def pila_en(x, y, w, h):
    """El signo ¡ y una pila de pie son la misma figura: borne arriba, carga por tramos abajo."""
    n, g = h * .155, h * .05; a = (h - n - g * 3) / 3
    return caja(x + w * .2, y, w * .6, n, w * .14) + ''.join(caja(x, y + n + g + q * (a + g), w, a, w * .13) for q in range(3))
def svg(nombre, w, d, titulo, extra=''): pathlib.Path(nombre).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} 256" role="img"><title>{titulo}</title><path fill="#000" fill-rule="evenodd" d="{d}"/>{extra}</svg>\n')
# A · la pila es el globo de mensaje; la última barra de carga es un «!»
GLOBO = 'M44 36H184A28 28 0 0 1 212 64V160A28 28 0 0 1 184 188H112L64 236V188H44A28 28 0 0 1 16 160V64A28 28 0 0 1 44 36Z' + caja(222, 82, 22, 60, 9)
AVISO = caja(150, 66, 28, 54, 6) + caja(150, 132, 28, 26, 6)
A = GLOBO + caja(50, 66, 28, 92, 6) + caja(100, 66, 28, 92, 6) + AVISO
# B · la pila de pie es el signo ¡, con su carga por tramos
TRAMOS = [caja(82, 66 + k * 60, 92, 50, 12) for k in range(3)]
B = caja(102, 14, 52, 38, 12) + ''.join(TRAMOS)
# C · el mensaje a contraluz: los renglones solo se ven donde da la luz
FONDO = 'M42 28H190A26 26 0 0 1 216 54V150A26 26 0 0 1 190 176H100L56 220V176H42A26 26 0 0 1 16 150V54A26 26 0 0 1 42 28Z'
LUZ = 'M88 158A76 76 0 1 0 240 158A76 76 0 1 0 88 158Z'
C = FONDO + LUZ + caja(122, 112, 74, 16, 8) + caja(112, 142, 58, 16, 8)
# A color: papel y tinta de la página, y el amarillo de la lámpara para lo que no cuadra
T, P, L = '#1b0f52', '#d3e8dd', '#e9ff70'
def color(nombre, w, partes, fondo=None):
    pathlib.Path(nombre).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} 256" role="img"><title>Pilas con eso</title>' + (f'<rect width="{w:.0f}" height="256" fill="{fondo}"/>' if fondo else '') + ''.join(f'<path fill="{c}" fill-rule="evenodd" d="{d}"/>' for c, d in partes) + '</svg>\n')
K = 'kit/'
nom, wn = letras('Pilas con eso', 292, 176, 150); wn += 296
l1, w1 = letras('Pilas', 0, 0, 10); l2, w2 = letras('con eso', 0, 0, 10)
def apilado():  # el nombre en dos renglones a la derecha del símbolo
    a, wa = letras('Pilas', 280, 116, 124); b, wb = letras('con eso', 280, 226, 124); return a + b, 280 + max(wa, wb) + 16
ap, wap = apilado()
# Corte pequeño (16 a 24 px): dos barras en vez de tres y huecos más anchos
CHICO = 'M44 28H180A36 36 0 0 1 216 64V152A36 36 0 0 1 180 188H116L60 244V188H44A36 36 0 0 1 8 152V64A36 36 0 0 1 44 28Z' + caja(226, 78, 26, 62, 10) + caja(58, 62, 38, 92, 6) + caja(128, 62, 38, 50, 6) + caja(128, 124, 38, 30, 6)
for n, w, extra in (('horizontal', wn, nom), ('apilado', wap, ap), ('simbolo', 256, '')):
    color(f'{K}{n}-dia.svg', w, [(T, A + extra), (L, AVISO)])           # para fondos claros
    color(f'{K}{n}-noche.svg', w, [(L, A)] + ([(P, extra)] if extra else []))  # para fondos oscuros
    color(f'{K}{n}-negro.svg', w, [('#000', A + extra)]); color(f'{K}{n}-blanco.svg', w, [('#fff', A + extra)])
color(K + 'simbolo-chico.svg', 256, [(T, CHICO)])
teja = lambda f, r, d, x, y, e: pathlib.Path(f).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><title>Pilas con eso</title><rect width="256" height="256" rx="{r}" fill="{T}"/><g transform="translate({x} {y}) scale({e})"><path fill="{L}" fill-rule="evenodd" d="{d}"/></g></svg>\n')
teja('../web/icono.svg', 44, CHICO, 18, 13, .85); teja(K + 'icono-app.svg', 0, A, 41, 37, .68); teja(K + 'icono-perfil.svg', 0, A, 56, 55, .56)
