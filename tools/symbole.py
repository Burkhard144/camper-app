# Camper App – eigene Symbole im Material-Symbols-Font
#  • rv_hookup (+ .fill): Wohnmobil statt Wohnwagen
#  • neue Ligaturen: womo_dump (Wohnmobil mit Entsorgung), lpg_tag („LPG“-Schild), maut_tag („MAUT“-Schild),
#    toilet (Toilette von der Seite, für Entsorgung)
# Aufruf: python3 symbole.py <Original-Font.woff2> <Ziel.woff2>   (oder: symbole.py svg <Vorschau.svg>)
# Raster 24 × 24 wie Material Symbols (y nach unten), 1 Einheit = 40 Font-Einheiten; jedes Symbol wird mittig gesetzt.
import sys, pathops
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables import otTables
from fontTools.svgLib.path import parse_path
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.areaPen import AreaPen
from fontTools.pens.boundsPen import BoundsPen

LETTERS = '/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf'
D, U, X = pathops.PathOp.DIFFERENCE, pathops.PathOp.UNION, None

def P(d):
    p = pathops.Path(); parse_path(d, p.getPen()); return p
def rrect(x0, y0, x1, y1, r):
    return P(f'M{x0+r} {y0}H{x1-r}Q{x1} {y0} {x1} {y0+r}V{y1-r}Q{x1} {y1} {x1-r} {y1}H{x0+r}Q{x0} {y1} {x0} {y1-r}V{y0+r}Q{x0} {y0} {x0+r} {y0}Z')
def circ(cx, cy, r):
    return P(f'M{cx-r} {cy}A{r} {r} 0 1 0 {cx+r} {cy}A{r} {r} 0 1 0 {cx-r} {cy}Z')
def op(a, b, o): return pathops.op(a, b, o)
def moved(path, s, dx, dy):
    q = pathops.Path(); path.draw(TransformPen(q.getPen(), (s, 0, 0, s, dx, dy))); return q

def wohnmobil():
    body = P('M3 3.8H14.6C15.6 3.8 16.3 4.3 16.7 5.1L17.9 8.1L18.5 8.4L20.4 11.1L21.6 11.5C22.3 11.8 22.7 12.4 22.7 13.1V16C22.7 16.6 22.3 17 21.7 17H21.1'
             'A2.55 2.55 0 0 0 16.1 17H8.7A2.55 2.55 0 0 0 3.7 17H2.5C1.9 17 1.5 16.6 1.5 16V5.3C1.5 4.5 2.2 3.8 3 3.8Z')
    body = op(body, rrect(5.2, 2.7, 8.8, 4.4, .45), U)                                        # Dachluke
    for h in [rrect(3.4, 6, 6.8, 8.9, .55), rrect(8.3, 6, 11.5, 8.9, .55),                     # Wohnraumfenster
              P('M16.9 9.3H17.9Q18.2 9.3 18.4 9.55L19.8 11.3Q20.1 11.8 19.5 11.8H16.9Q16.5 11.8 16.5 11.4V9.7Q16.5 9.3 16.9 9.3Z'),  # Fahrerhausfenster
              rrect(3.2, 11.3, 15.6, 12.5, .5)]:                                               # Zierstreifen
        body = op(body, h, D)
    for cx in (6.2, 18.6):
        body = op(body, op(circ(cx, 17.5, 1.95), circ(cx, 17.5, .7), D), U)
    return body

def womo_dump():
    # Wohnmobil verkleinert oben, darunter ein Tropfen und ein Gully-Gitter
    s = .74; w = moved(wohnmobil(), s, 12 - 12.1 * s, 2 - 2.7 * s)
    drop = P('M12 15C12 15 10.5 16.8 10.5 17.9A1.5 1.5 0 0 0 13.5 17.9C13.5 16.8 12 15 12 15Z')
    grate = rrect(4.5, 20, 19.5, 22.4, .8)
    for x in (6.2, 9.1, 12, 14.9, 17.8):
        grate = op(grate, rrect(x - .55, 20.6, x + .55, 21.8, .3), D)
    return op(op(w, drop, U), grate, U)

def toilet():
    # Toilette von der Seite: Spülkasten mit Deckel, Sitz, Schüssel, Fuß; schmale Fuge zwischen Sitz und Schüssel
    t = op(rrect(3.2, 2.4, 10.2, 4.4, .9), rrect(4, 3.6, 9.4, 11.4, 1.1), U)
    seat = rrect(3.2, 10.6, 20.8, 13, 1.2)
    bowl = P('M5.6 12.8H20.2C20.2 16 18.1 18.1 15.3 18.6L15.7 20.6H8.4L8.9 18.3C6.8 17.4 5.6 15.4 5.6 12.8Z')
    foot = rrect(7.6, 20, 16.4, 21.8, .7)
    s = op(op(op(t, seat, U), bowl, U), foot, U)
    return op(s, rrect(5.4, 13.0, 21, 13.75, .35), D)

def tag(text, capH, track=.35):
    # Schild mit ausgestanzten Buchstaben
    lf = TTFont(LETTERS); gs = lf.getGlyphSet(); cm = lf.getBestCmap()
    cap = getattr(lf['OS/2'], 'sCapHeight', 0) or 1493; s = capH / cap
    letters = pathops.Path(); pen = letters.getPen(); x = 0.0; names = [cm[ord(c)] for c in text]
    for i, n in enumerate(names):
        gs[n].draw(TransformPen(pen, (s, 0, 0, -s, x, 0))); x += gs[n].width * s + (track if i < len(names) - 1 else 0)
    bp = BoundsPen(None); letters.draw(bp); x0, y0, x1, y1 = bp.bounds
    w, h = x1 - x0, y1 - y0
    letters = moved(letters, 1, 12 - (x0 + w / 2), 12 - (y0 + h / 2))
    pad = 2.1; tw = max(w + 2 * pad, 15); th = h + 2 * 2.3
    board = rrect(12 - tw / 2, 12 - th / 2, 12 + tw / 2, 12 + th / 2, 2.2)
    return op(board, letters, D)

def to_glyph(path, gset):
    bp = BoundsPen(None); path.draw(bp); x0, y0, x1, y1 = bp.bounds
    m = (40, 0, 0, -40, 480 - 40 * (x0 + x1) / 2, 480 + 40 * (y0 + y1) / 2)   # mittig setzen
    ap = AreaPen(); path.draw(TransformPen(ap, m))
    # TrueType: äußere Konturen im Uhrzeigersinn → Gesamtfläche negativ
    tp = TTGlyphPen(gset); path.draw(TransformPen(Cu2QuPen(tp, max_err=.5, reverse_direction=ap.value > 0), m))
    return tp.glyph()

def add_ligature(f, text, glyph):
    cm = f.getBestCmap(); comps = [cm[ord(c)] for c in text]
    subs = []
    for lk in f['GSUB'].table.LookupList.Lookup:
        for st in lk.SubTable:
            st = getattr(st, 'ExtSubTable', st)
            if hasattr(st, 'ligatures'): subs.append(st)
    st = next((s for s in subs if comps[0] in s.ligatures), None) or next(s for s in subs if 'r' in s.ligatures or cm[ord('r')] in s.ligatures)
    lig = otTables.Ligature(); lig.LigGlyph = glyph; lig.Component = comps[1:]; lig.CompCount = len(comps)
    st.ligatures.setdefault(comps[0], []).insert(0, lig)

SYMBOLS = {'womo_dump': womo_dump, 'toilet': toilet, 'lpg_tag': lambda: tag('LPG', 6.4), 'maut_tag': lambda: tag('MAUT', 4.9, .28)}

if __name__ == '__main__':
    if sys.argv[1] == 'svg':
        parts = [('rv_hookup', wohnmobil())] + [(k, fn()) for k, fn in SYMBOLS.items()]; out = []
        for i, (k, p) in enumerate(parts):
            sp = SVGPathPen(None); p.draw(sp); out.append(f'<g transform="translate({i*26},0)"><rect width="24" height="24" fill="#fff"/><path d="{sp.getCommands()}" fill="#1F7FDB"/></g>')
        open(sys.argv[2], 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {len(parts)*26} 24" width="{len(parts)*260}" height="240"><rect width="100%" height="100%" fill="#ddd"/>{"".join(out)}</svg>')
        sys.exit()
    f = TTFont(sys.argv[1]); gset = f.getGlyphSet()
    g = to_glyph(wohnmobil(), gset)
    for nm in ('rv_hookup', 'rv_hookup.fill'):
        if nm in f['glyf'].glyphs: f['glyf'][nm] = g; f['hmtx'][nm] = (960, 0)
    order = f.getGlyphOrder()
    for name, fn in SYMBOLS.items():
        g = to_glyph(fn(), gset)
        if name not in order: order.append(name)
        f['glyf'][name] = g; f['hmtx'][name] = (960, 0)
    f.setGlyphOrder(order); f['glyf'].setGlyphOrder(order)
    for name in SYMBOLS: add_ligature(f, name, name)
    for nm in ['rv_hookup', 'rv_hookup.fill'] + list(SYMBOLS):
        if nm in f['glyf'].glyphs: gg = f['glyf'][nm]; gg.recalcBounds(f['glyf']); f['hmtx'][nm] = (960, gg.xMin)
    f.flavor = 'woff2'; f.save(sys.argv[2]); print('gespeichert', sys.argv[2])
