#!/usr/bin/env python3
"""Turns the team's Word document into vesperadynamics/technical-doc/.

    python3 _src/technical-doc/build.py path/to/document.docx

Needs Pillow. Text, equations, tables and cropped figures come from the file
unchanged; only the page-numbered contents list is replaced with links.
"""
import html, io, re, shutil, sys, zipfile
import xml.etree.ElementTree as ET
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / 'vesperadynamics' / 'technical-doc'
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
M = '{http://schemas.openxmlformats.org/officeDocument/2006/math}'
R = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
esc = html.escape

# Descriptions for screen readers, in the order the pictures appear.
ALT = [
    'Vespera Dynamics logo',
    'Technical drawing of the SCIRV handheld plug',
    'Side view technical drawing of the SCIRV handheld plug',
    'Isometric render of the SCIRV plug',
    'Technical drawing of the SCIRV charging terminal with its dimensions',
    'Hand-drawn first sketch of the SCIRV handheld plug',
    'Hand-drawn first sketch of the SCIRV charging terminal',
    'Two 3D printed prototype parts, a teal inlet with three pins and an orange handle, seen from the front',
    'The same 3D printed inlet and handle lying on their sides',
    'Screenshot of the 3D model of the SCIRV handheld plug',
]

docx = zipfile.ZipFile(sys.argv[1])
rels = {r.get('Id'): r.get('Target') for r in ET.fromstring(docx.read('word/_rels/document.xml.rels'))}
formats = {}
for a in ET.fromstring(docx.read('word/numbering.xml')).iter(W + 'abstractNum'):
    formats[a.get(W + 'abstractNumId')] = a.find(W + 'lvl/' + W + 'numFmt').get(W + 'val')
images = []


def picture(drawing):
    blip = next(e for e in drawing.iter() if e.tag.endswith('}blip'))
    crop = next((e for e in drawing.iter() if e.tag.endswith('}srcRect')), None)
    im = Image.open(io.BytesIO(docx.read('word/' + rels[blip.get(R + 'embed')]))).convert('RGB')
    w, h = im.size
    if crop is not None:
        l, t, r, b = (int(crop.get(k, 0)) / 100000 for k in 'ltrb')
        im = im.crop((round(w * l), round(h * t), round(w * (1 - r)), round(h * (1 - b))))
    im.thumbnail((1400, 1400), Image.LANCZOS)
    n = len(images) + 1
    name = f'figure-{n:02}.webp'
    im.save(OUT / name, quality=84, method=6)
    images.append(name)
    lazy = '' if n == 1 else ' loading="lazy"'
    return f'<img src="{name}" alt="{esc(ALT[n - 1])}" width="{im.width}" height="{im.height}"{lazy}>'


def token(text):
    out = []
    for part in re.findall(r'\d[\d,]*\.?\d*|[=+\-−×∙•·/()\[\]≈→]|\s+|[^\s\d=+\-−×∙•·/()\[\]≈→]+', text):
        if part.isspace():
            out.append('<mspace width=".25em"/>')
        elif part[0].isdigit():
            out.append(f'<mn>{part}</mn>')
        elif part in '=+-−×∙•·/()[]≈→':
            fixed = ' stretchy="false"' if part in '()[]/' else ''
            out.append(f'<mo{fixed}>{"−" if part == "-" else part}</mo>')
        else:
            out.append(f'<mi>{esc(part)}</mi>' if len(part) == 1 else f'<mtext>{esc(part)}</mtext>')
    return ''.join(out)


def math(node):
    out = ''
    if node is None:
        return out
    for e in node:
        tag = e.tag.replace(M, '')
        part = lambda name: '<mrow>' + math(e.find(M + name)) + '</mrow>'
        if tag == 'r':
            out += token(''.join(t.text or '' for t in e.iter(M + 't')))
        elif tag == 'f':
            out += f'<mfrac>{part("num")}{part("den")}</mfrac>'
        elif tag == 'sSub':
            out += f'<msub>{part("e")}{part("sub")}</msub>'
        elif tag == 'sSup':
            out += f'<msup>{part("e")}{part("sup")}</msup>'
        elif tag == 'sSubSup':
            out += f'<msubsup>{part("e")}{part("sub")}{part("sup")}</msubsup>'
        elif tag == 'nary':
            char = e.find(f'{M}naryPr/{M}chr')
            out += f'<msubsup><mo largeop="true">{char.get(M + "val") if char is not None else "∫"}</mo>{part("sub")}{part("sup")}</msubsup>{part("e")}'
        elif tag == 'd':
            begin, end = (e.find(f'{M}dPr/{M}{k}') for k in ('begChr', 'endChr'))
            out += f'<mrow><mo>{esc(begin.get(M + "val")) if begin is not None else "("}</mo>' + ''.join('<mrow>' + math(x) + '</mrow>' for x in e.findall(M + 'e')) + f'<mo>{esc(end.get(M + "val")) if end is not None else ")"}</mo></mrow>'
        elif not tag.endswith('Pr'):
            raise SystemExit(f'Unknown equation part: {tag}')
    return out


def on(props, name):
    e = props.find(W + name) if props is not None else None
    return e is not None and e.get(W + 'val', '1') not in ('0', 'false', 'none')


def run(r):
    props = r.find(W + 'rPr')
    text = ''
    for e in r:
        if e.tag == W + 't':
            text += esc(e.text or '', quote=False)
        elif e.tag == W + 'tab':
            text += '\t'
        elif e.tag == W + 'br' and e.get(W + 'type') != 'page':
            text += '<br>'
        elif e.tag == W + 'drawing':
            text += picture(e)
    if not text.strip() or '<img' in text:
        return text
    align = props.find(W + 'vertAlign') if props is not None else None
    kind = {'subscript': 'sub', 'superscript': 'sup'}.get(align.get(W + 'val')) if align is not None else None
    for tag, wanted in ((kind, kind), ('em', on(props, 'i')), ('strong', on(props, 'b'))):
        if wanted:
            text = f'<{tag}>{text}</{tag}>'
    return text


def link(url, text):
    return f'<a href="{esc(url)}" rel="noopener">{text}</a>'


def inline(p):
    out = ''
    for e in p:
        if e.tag == W + 'r':
            out += run(e)
        elif e.tag == M + 'oMath':
            body = math(e)
            if re.sub('<[^>]+>', '', body).strip():
                out += f'<math>{body}</math>'
        elif e.tag == W + 'hyperlink':
            url = rels.get(e.get(R + 'id'))
            text = ''.join(run(r) for r in e.findall(W + 'r'))
            out += link(url, text) if url else text
    for tag in ('strong', 'em', 'sub', 'sup'):
        out = out.replace(f'</{tag}><{tag}>', '')
    # Web addresses that are plain text in the document become links too.
    return re.sub(r'(?<![">])https?://[^\s<&]+[^\s<&.]', lambda m: link(html.unescape(m[0]), m[0]), out).strip()


def number(kind, n):
    return {'upperLetter': chr(64 + n), 'lowerLetter': chr(96 + n)}.get(kind, str(n))


def table(t):
    rows = [['<br>'.join(filter(None, (inline(p) for p in c.findall(W + 'p')))) for c in r.findall(W + 'tc')] for r in t.findall(W + 'tr')]
    plain = lambda s: re.sub('</?strong>', '', s)
    head = ''.join(f'<th scope="col">{plain(c)}</th>' for c in rows[0])
    body = ''.join('<tr>' + f'<th scope="row">{plain(r[0])}</th>' + ''.join(f'<td>{c}</td>' for c in r[1:]) + '</tr>' for r in rows[1:])
    return f'<div class="doc-table" tabindex="0" role="region" aria-label="Table"><table><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table></div>'


out, contents, counts = [], [], {}
section = ''
for block in ET.fromstring(docx.read('word/document.xml')).find(W + 'body'):
    if block.tag == W + 'tbl':
        out.append(table(block))
        continue
    if block.tag != W + 'p':
        continue
    text = inline(block)
    if not text:
        continue
    plain = html.unescape(re.sub('<[^>]+>', '', text)).strip()
    style = block.find(f'{W}pPr/{W}pStyle')
    style = style.get(W + 'val') if style is not None else ''
    if style == 'Title':
        out.append(f'<h1>{plain}</h1>')
        continue
    if style.startswith('Heading'):
        section = plain
        if plain == 'Table of Contents':
            out.append('<!--contents-->')
            continue
        slug = re.sub('[^a-z0-9]+', '-', plain.lower()).strip('-')
        level = int(style[-1]) + 1
        contents.append((level, slug, plain))
        out.append(f'<h{level} id="{slug}">{esc(plain)}</h{level}>')
        continue
    if section == 'Table of Contents':
        continue
    if section == 'Nomenclature':
        term, _, meaning = text.partition('\t')
        out.append(f'<div class="doc-term"><dt>{term.strip()}</dt><dd>{meaning.strip()}</dd></div>')
        continue
    text = re.sub(r'\s*\t\s*', ' ', text)
    num = block.find(f'{W}pPr/{W}numPr/{W}numId')
    if num is not None:
        key = num.get(W + 'val')
        counts[key] = counts.get(key, 0) + 1
        mark = number(formats[key], counts[key]) + '.'
        if '<strong>' in text: # bold numbered lines are sub-headings
            title = re.sub('</?strong>', '', text)
            out.append(f'<h4><span>{mark}</span> <span>{title}</span></h4>')
        else:
            out.append(f'<p class="doc-item">{mark} {text}</p>')
    elif '<img' in text:
        out.append(f'<div class="doc-figure">{re.sub("</?strong>", "", text)}</div>')
    elif re.match(r'(Fig\.|Table) \d', plain):
        out.append(f'<p class="doc-caption">{text}</p>')
    elif text.startswith('<math>') and text.endswith('</math>') and '</math>' not in text[:-7] and '<msub><mrow></mrow>' not in text:
        out.append(f'<div class="doc-equation">{text.replace("<math>", "<math display=" + chr(34) + "block" + chr(34) + ">")}</div>')
    elif section == 'References':
        out.append(f'<p class="doc-reference">{text}</p>')
    else:
        out.append(f'<p>{text}</p>')

body = '\n'.join(out)
body = re.sub(r'((?:<div class="doc-term">.*</div>\n?)+)', r'<dl>\n\1</dl>\n', body)
links = '\n'.join(f'<li class="level-{l}"><a href="#{s}">{esc(t)}</a></li>' for l, s, t in contents)
body = body.replace('<!--contents-->', f'<nav aria-label="Table of contents"><h2>Table of Contents</h2>\n<ul>\n{links}\n</ul></nav>')
cover, _, rest = body.partition('<nav ')
page = (HERE / 'template.html').read_text().replace('<!--document-->', f'<header class="doc-cover">\n{cover}</header>\n<nav {rest}')
(OUT / 'index.html').write_text(page)
shutil.copyfile(sys.argv[1], OUT / 'scirv-technical-document.docx')
print(len(images), 'pictures,', len(contents), 'headings,', page.count('<math'), 'equations')
