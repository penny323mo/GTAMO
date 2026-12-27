"""Build a local Traditional Chinese UI face from a checksum-pinned Google Fonts TTF.

Run at the afterlight root with Python 3.12, fonttools 4.69.1 and Brotli 1.2.1.
The font covers source text and every Chinese road label used by roadAt().
The game keeps Latin and Portuguese in the existing platform type stack.
No network requests are made. An existing, different output is never overwritten.
"""
from argparse import ArgumentParser
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import gzip
import json
import sys

import brotli
import fontTools
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

REVISION = '3be1884c48c3e45b52ecc725676a08f87776373e'
UPSTREAM = f'https://raw.githubusercontent.com/google/fonts/{REVISION}/ofl/notosanstc/'
ORIGINAL = '864727d210d54f2537bbe23b3a839436c3992af72de9322af5270897246bd44f'
LICENSE = '1c05c68c34f9708415aada51f17e1b0092d2cea709bf4a94cd38114f9e73d7d9'
NORMALIZED_LICENSE = 'babcfe66c8a098b2fa279bc724a3a342f8124f77ce18941fbcc1bbb39823cded'
FAMILY = 'GTAmo UI TC'


def verify(condition, message):
    if not condition:
        raise ValueError(message)


def digest(blob):
    return sha256(blob).hexdigest()


def is_cjk(c):
    return (0x3000 <= c <= 0x303F or 0x3400 <= c <= 0x9FFF or 0xF900 <= c <= 0xFAFF
            or 0xFF01 <= c <= 0xFF60 or 0x20000 <= c <= 0x323AF or c in (0x2026, 0x30FB))


def needed(root):
    names = [root / 'index.html']
    for ext in ('*.ts', '*.css'):
        names.extend(sorted((root / 'src').rglob(ext)))
    groups = {}
    for filename in names:
        cp = {ord(c) for c in filename.read_text(encoding='utf-8') if is_cjk(ord(c))}
        key = 'interface' if (filename.name in ('index.html', 'main.ts', 'walks.ts')
                              or filename.parent.name == 'ui') else 'other'
        groups.setdefault(key, set()).update(cp)
    with gzip.open(root / 'public/macao.json.gz', 'rt', encoding='utf-8') as data:
        labels = [r['zh'] for r in json.load(data)['roads']]
    groups['roads'] = {ord(c) for name in labels for c in name if is_cjk(ord(c))}
    counts = {'files': len(names), 'roadRecords': len(labels),
              'uniqueRoadLabels': len(set(labels) - {''})}
    return groups, counts


def rename(font, variable):
    # Keep upstream copyright, trademark, licensing and design credits intact.
    names = font['name']
    identity = {1: FAMILY, 2: 'Bold', 3: '2.004;GTAmo;GTAmoUITC-Bold',
                4: FAMILY + ' Bold', 5: 'Version 2.004; GTAmo UI subset 1',
                6: 'GTAmoUITC-Bold', 16: FAMILY, 17: 'Bold'}
    if variable:
        identity[25] = 'GTAmoUITC'
    names.names = [r for r in names.names if r.nameID in (0, 7, 8, 9, 10, 11, 13, 14)]
    for key, value in identity.items():
        names.setName(value, key, 3, 1, 0x409)
    if variable:
        font['fvar'].instances = []
        names.setName('Weight', font['fvar'].axes[0].axisNameID, 3, 1, 0x409)
        from fontTools.otlLib.builder import buildStatTable
        buildStatTable(font, [{'tag': 'wght', 'name': 'Weight', 'values': [
            {'value': 600, 'name': 'SemiBold'},
            {'value': 700, 'name': 'Bold', 'flags': 2},
            {'value': 800, 'name': 'ExtraBold'},
        ]}], elidedFallbackName='Bold')
    font['OS/2'].usWeightClass = 700
    font['OS/2'].fsSelection = (font['OS/2'].fsSelection & ~(1 << 6)) | (1 << 5)
    font['head'].macStyle |= 1


def make(blob, cps, variable):
    font = TTFont(BytesIO(blob), recalcTimestamp=False)
    missing = cps - set(font.getBestCmap())
    verify(not missing, 'Missing upstream glyphs ' + ''.join(map(chr, sorted(missing))))
    options = subset.Options()
    options.name_IDs = ['*']
    options.name_languages = ['*']
    options.hinting = False
    options.layout_features = []
    # The web UI only uses horizontal text. TC forms come from the source cmap.
    options.drop_tables.extend(['BASE', 'GPOS', 'GDEF', 'GSUB', 'STAT', 'vhea', 'vmtx'])
    sub = subset.Subsetter(options=options)
    sub.populate(unicodes=cps)
    sub.subset(font)
    instantiateVariableFont(font, {'wght': (600, 700, 850) if variable else 700}, inplace=True)
    rename(font, variable)
    font.flavor = 'woff2'
    out = BytesIO()
    font.save(out)
    return out.getvalue()


def audit(blob, cps, variable):
    verify(blob.startswith(b'wOF2'), 'Not WOFF2')
    font = TTFont(BytesIO(blob), recalcTimestamp=False)
    verify(set(font.getBestCmap()) == cps, 'Coverage mismatch')
    verify(font['name'].getDebugName(1) == FAMILY, 'Family mismatch')
    verify(font['name'].getDebugName(6) == 'GTAmoUITC-Bold', 'PostScript name mismatch')
    verify('Adobe' in font['name'].getDebugName(0), 'Upstream copyright missing')
    verify('Open Font License' in font['name'].getDebugName(13), 'License missing')
    verify(font['OS/2'].fsType == 0, 'Unexpected embedding restriction')
    verify(('fvar' in font) == variable, 'Variation mismatch')
    if variable:
        axis, = font['fvar'].axes
        verify((axis.axisTag, axis.minValue, axis.defaultValue, axis.maxValue)
               == ('wght', 600, 700, 850), 'Weight range mismatch')
    from fontTools.pens.boundsPen import BoundsPen
    tested = {}
    for weight in ((600, 700, 850) if variable else (700,)):
        glyphs = font.getGlyphSet(location={'wght': weight} if variable else None)
        for cp, name in font.getBestCmap().items():
            glyph = glyphs[name]
            pen = BoundsPen(glyphs)
            glyph.draw(pen)
            verify(glyph.width > 0 and (pen.bounds is not None or cp == 0x3000),
                   'Invalid glyph U+%04X' % cp)
            if pen.bounds is not None:
                x, y, r, t = pen.bounds
                verify(x < r and y < t, 'Empty glyph U+%04X' % cp)
        tested[weight] = len(cps)
    return tested


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('ttf', type=Path, help=UPSTREAM + 'NotoSansTC%5Bwght%5D.ttf')
    parser.add_argument('--root', type=Path, default=Path('.'))
    parser.add_argument('--output', type=Path, default=Path('public/assets/gtamo-tc.woff2'))
    parser.add_argument('--licence', type=Path, default=Path('design/type/OFL.txt'))
    parser.add_argument('--static', action='store_true', help='Produce a single weight 700 instead.')
    parser.add_argument('--check', action='store_true', help='Compare bytes with an existing release.')
    args = parser.parse_args()
    verify(sys.version_info[:2] == (3, 12), 'Requires Python 3.12')
    verify((fontTools.__version__, brotli.__version__) == ('4.69.1', '1.2.1'),
           'Rebuild with fonttools 4.69.1 and Brotli 1.2.1')
    original = args.ttf.read_bytes()
    verify(digest(original) == ORIGINAL, 'Unexpected font source')
    ofl = digest(args.licence.read_bytes())
    verify(ofl in (LICENSE, NORMALIZED_LICENSE), 'Unexpected licence')
    groups, counts = needed(args.root)
    cps = set().union(*groups.values())
    variable = not args.static
    result = make(original, cps, variable)
    tested = audit(result, cps, variable)
    if args.check or args.output.exists():
        verify(result == args.output.read_bytes(), 'Output differs, choose a new file for review')
    else:
        with args.output.open('xb') as stream:
            stream.write(result)
    print(json.dumps({'family': FAMILY, 'bytes': len(result), 'sha256': digest(result),
                      'inputs': counts, 'coverage': {k: len(s) for k, s in groups.items()},
                      'glyphsTestedByWeight': tested, 'source': ORIGINAL, 'licence': ofl},
                     sort_keys=True))


if __name__ == '__main__':
    main()
