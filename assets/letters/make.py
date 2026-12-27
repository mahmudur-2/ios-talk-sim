# Makes the letters beside this file from the variable fonts of the npm packages @fontsource-variable/*: one file for each weight that
# src/look/letters.ts asks for, Latin and extended Latin in one. (An iPhone finds a weight by its file; hers is cut for small, middle and
# large sizes, as a browser would do it by itself.) Needs Python with fonttools and brotli.
#   python make.py <the folder that holds @fontsource-variable>
import os
import sys
from fontTools.merge import Merger
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

HERE = os.path.dirname(os.path.abspath(__file__))
STYLE = {300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold'}
FACES = [  # family, package, file, weights, slant, other axes
    ('Newsreader Small', 'newsreader', 'opsz', [400], 'normal', {'opsz': 16.5}), ('Newsreader Small', 'newsreader', 'opsz', [400], 'italic', {'opsz': 16.5}),
    ('Newsreader', 'newsreader', 'opsz', [400], 'normal', {'opsz': 21}), ('Newsreader', 'newsreader', 'opsz', [400], 'italic', {'opsz': 21}),
    ('Newsreader Large', 'newsreader', 'opsz', [400], 'normal', {'opsz': 28}), ('Newsreader Large', 'newsreader', 'opsz', [400], 'italic', {'opsz': 28}),
    ('Manrope', 'manrope', 'wght', [400, 500, 600], 'normal', {}), ('Inter', 'inter', 'wght', [400, 500, 600], 'normal', {}),
    ('Nunito', 'nunito', 'wght', [400, 500, 600, 700, 800], 'normal', {}), ('Geist', 'geist', 'wght', [400, 500, 600], 'normal', {}),
    ('JetBrains Mono', 'jetbrains-mono', 'wght', [400, 500], 'normal', {}),
]


def cut(source, package, part, kind, slant, axes, to):
    font = TTFont(os.path.join(source, package, 'files', f'{package}-{part}-{kind}-{slant}.woff2'))
    font.flavor = None
    instancer.instantiateVariableFont(font, axes, inplace=True)
    font.save(to)
    return to


def name(font, family, weight, slant):
    style = STYLE[weight] if slant == 'normal' else ('Italic' if weight == 400 else f'{STYLE[weight]} Italic')
    table = font['name']
    table.names = [n for n in table.names if n.nameID in (0, 13, 14)]     # who made it, and the licence, stay
    for i, text in {1: family, 2: style, 3: f'{family} {style}', 4: f'{family} {style}', 6: f"{family.replace(' ', '')}-{style.replace(' ', '')}"}.items():
        table.setName(text, i, 3, 1, 0x409)
    font['OS/2'].usWeightClass = weight
    font['OS/2'].fsSelection = (font['OS/2'].fsSelection & ~0b1100001) | (0b1 if slant == 'italic' else 0) | (0b1000000 if slant == 'normal' and weight == 400 else 0) | (0b100000 if weight == 700 else 0)
    font['head'].macStyle = (1 if weight == 700 else 0) | (2 if slant == 'italic' else 0)
    return f"{family.replace(' ', '')}-{style.replace(' ', '')}.ttf"


def main(source):
    for family, package, kind, weights, slant, axes in FACES:
        for weight in weights:
            parts = [cut(source, package, part, kind, slant, {'wght': weight, **axes}, os.path.join(HERE, f'.{part}.ttf')) for part in ('latin', 'latin-ext')]
            font = Merger().merge(parts)
            file = name(font, family, weight, slant)
            font.save(os.path.join(HERE, file))
            for p in parts:
                os.remove(p)
            print(file, os.path.getsize(os.path.join(HERE, file)), 'bytes,', len(font.getBestCmap()), 'characters')


main(sys.argv[1])
