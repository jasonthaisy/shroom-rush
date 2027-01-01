"""Our own capital Q: the O of each Barlow cut with a diagonal tail. Barlow's has a stub in the middle and looks like an O when small.
Needs fonttools and brotli, in a venv outside the repo:  <venv>/bin/python tools/letter_q.py
Writes vendor/q-bold.woff2, q-upright.woff2 and q-medium.woff2; style.css uses them for the Q only."""
import os
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.subset import Subsetter, Options

VENDOR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'vendor')
ROOM = 42   # extra space after the letter, for the tail
# source, result, name, corners of the tail (clockwise, 1000 units = the font size); it ends just below the other letters, right of the O
CUTS = [('barlow-condensed-700-italic', 'q-bold', 'Shroom Rush Q Bold', [(258, 225), (368, 225), (512, -21), (393, -21)]),
        ('barlow-condensed-700', 'q-upright', 'Shroom Rush Q Upright', [(225, 225), (335, 225), (490, -21), (371, -21)]),
        ('barlow-500', 'q-medium', 'Shroom Rush Q Medium', [(315, 220), (425, 220), (612, -22), (497, -22)])]

for source, result, name, tail in CUTS:
    font = TTFont(f'{VENDOR}/{source}.woff2', recalcTimestamp=False)
    cmap, glyf = font.getBestCmap(), font['glyf']
    o, q = cmap[ord('O')], cmap[ord('Q')]
    pen = TTGlyphPen(None)
    font.getGlyphSet()[o].draw(pen)
    pen.moveTo(tail[0])
    for p in tail[1:]: pen.lineTo(p)
    pen.closePath()
    glyph = pen.glyph()
    glyph.flags[0] |= 0x40   # the outlines overlap
    glyf[q] = glyph
    glyph.recalcBounds(glyf)
    font['hmtx'][q] = (font['hmtx'][o][0] + ROOM, glyph.xMin)
    options = Options()
    options.hinting, options.layout_features, options.name_IDs = False, [], ['*']
    subset = Subsetter(options)
    subset.populate(unicodes=[ord('Q')])
    subset.subset(font)
    for n in font['name'].names:
        if n.nameID in (1, 3, 4, 16): n.string = name
        if n.nameID == 6: n.string = name.replace(' ', '')
    font.flavor = 'woff2'
    font.save(f'{VENDOR}/{result}.woff2')
