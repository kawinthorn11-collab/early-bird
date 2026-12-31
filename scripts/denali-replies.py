"""Make interactive A4 pages from the same 60 conversations as the website.

uv run --with 'reportlab>=4.4' --with uharfbuzz --with pymupdf --with 'fonttools[woff]' --with 'qrcode[pil]' --with zxing-cpp --with numpy --with pypdf python scripts/denali-replies.py
"""
import io
import json
import re
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
import pymupdf as pdf
import qrcode
import zxingcpp
from fontTools.ttLib import TTFont
from pypdf import PdfReader
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont as Font
from reportlab.pdfgen.canvas import Canvas

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT/'public'
OUT = ASSETS/'sheets/denali-replies.pdf'
PLAY = 'https://kawinthorn11-collab.github.io/early-bird/#/memory/guests/reply/'
W, H = A4
L, R = 34, 561
INK, GREEN, TEAL, ROSE = '#173532', '#074c40', '#116951', '#9c3043'
GRAY, MINT, LINE, PALE, PAPER = '#48635e', '#e4f5ed', '#b5cec4', '#fff0d3', '#ffffff'
THAI = re.compile(r'([\u0E00-\u0E7F]+)')
PETS = ('pig-mic', 'shiba-server', 'husky-chef', 'pig-hello', 'shiba-hug', 'husky-read')


def load(name):
    return json.loads((ROOT/'content'/f'shift-{name}.json').read_text())


topics, lines, coach = load('workbook'), load('transfer'), load('reply-coach')
sets = [(n, topic, section) for n, topic in enumerate(topics) for section in topic['sets']]


def register_fonts(directory):
    for style, family, weight in [('head', 'prompt', 600), ('body', 'sarabun', 400), ('bold', 'sarabun', 600)]:
        for script in ['thai', 'latin']:
            src = ROOT/f'node_modules/@fontsource/{family}/files/{family}-{script}-{weight}-normal.woff2'
            name = style + script
            f = TTFont(src)
            # Fontsource slices share a PostScript name. Registering them under
            # that single name makes ReportLab substitute Thai glyphs for Latin.
            for record in f['name'].names:
                if record.nameID==6:
                    record.string=(record.toUnicode()+'-'+script).encode(record.getEncoding())
            f.flavor = None
            path = directory/(name + '.ttf')
            f.save(path)
            pdfmetrics.registerFont(Font(name, str(path), shapable=True))


def runs(s, style, size):
    for t in filter(None, THAI.split(s)):
        thai = THAI.fullmatch(t) is not None
        font = style + ('thai' if thai else 'latin')
        yield t, font, thai, pdfmetrics.stringWidth(t, font, size)


def width(s, style, size):
    return sum(r[3] for r in runs(s, style, size))


def rect(x, y, w, h):
    return x, H-y-h, x+w, H-y


class Workbook:
    def __init__(self, dest):
        self.c = Canvas(str(dest), pagesize=A4, pageCompression=1, lang='th-TH')
        self.c.setCreator('Early Bird')
        self.c.setTitle('Early Bird - 60 Denali conversations')
        self.c.setAuthor('Early Bird BU')
        self.c.setSubject('Work and Travel listening and speaking practice with two possible replies')
        self.images = [ImageReader(str(ASSETS/f'camp/{pet}.webp')) for pet in PETS]
        self.qrs = []
        self.slots = {}

    def text(self, x, y, s, size, style='body', color=INK, *, align='left', space=None):
        total = width(s, style, size)
        if space and total > space:
            raise ValueError((s, total, space))
        x -= total * {'right': 1, 'center': .5, 'left': 0}[align]
        assert x >= 25 and x + total <= W-25, (s, x, total)
        self.c.setFillColor(HexColor(color))
        for t, face, thai, advance in runs(s, style, size):
            self.c.setFont(face, size)
            self.c.drawString(x, H-y, t, shaping=thai)
            x += advance

    def box(self, x, y, w, h, fill=PAPER, stroke=None, radius=6):
        self.c.setFillColor(HexColor(fill))
        self.c.setLineWidth(.7)
        if stroke:
            self.c.setStrokeColor(HexColor(stroke))
        self.c.roundRect(x, H-y-h, w, h, radius, stroke=int(bool(stroke)), fill=1)

    def rule(self, y):
        self.c.setStrokeColor(HexColor(LINE))
        self.c.setLineWidth(.7)
        self.c.line(L, H-y, R, H-y)

    def code(self, x, y, size, key):
        url = PLAY + key
        qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=4)
        qr.add_data(url)
        qr.make(fit=True)
        matrix = qr.get_matrix()
        unit = size/len(matrix)
        path = self.c.beginPath()
        for i, row in enumerate(matrix):
            for run in re.finditer('1+', ''.join('1' if v else '0' for v in row)):
                path.rect(x+unit*run.start(), H-y-(i+1)*unit, unit*len(run[0]), unit)
        self.c.setFillColor(HexColor(INK))
        self.c.drawPath(path, fill=1, stroke=0)
        self.c.linkURL(url, rect(x, y, size, size), relative=0, thickness=0)
        self.qrs.append((self.c.getPageNumber()-1, pdf.Rect(x, y, x+size, y+size), url))

    def field(self, key, label, x, y, w, h, limit, multiline=False):
        self.slots[key] = label
        self.box(x, y, w, h, stroke=LINE, radius=5)
        self.c.acroForm.textfield(name=key, tooltip=label, value='', fontName='Helvetica', fontSize=11.5,
            x=x+4, y=H-y-h+3, width=w-8, height=h-6, maxlen=limit, textColor=HexColor(INK),
            fillColor=HexColor(PAPER), borderWidth=0, fieldFlags='multiline' if multiline else '')

    def header(self, index, subject, topic, group, answers):
        page = self.c.getPageNumber()
        color = ROSE if answers else TEAL
        self.c.bookmarkPage(f'p{page}')
        self.c.addOutlineEntry(group['name'] if not answers else 'Two ways to reply', f'p{page}', int(answers))
        self.text(L, 39, 'Early Bird', 16.4, 'head', GREEN)
        self.text(127, 38, 'DENALI    /    WORK & TRAVEL', 10.2, 'bold', TEAL)
        self.text(R, 38, f'SET   {index+1:02}   /   12', 10.4, 'head', GRAY, align='right')
        self.rule(49)
        self.text(L, 82, topic['name'], 23, 'head', GREEN, space=384)
        self.text(L, 104, group['name'], 13.5, 'bold', color)
        self.c.drawImage(self.images[subject], R-71, H-115, 62, 62, mask='auto', preserveAspectRatio=True)
        if answers:
            title, note = 'เช็กคำตอบ', 'เทียบใจความกับสองตัวอย่าง ใช้คำอื่นได้ แล้วลองตอบอีกครั้งโดยปิดหน้านี้'
        else:
            title, note = 'ฟังแล้วตอบ', 'แตะหรือสแกน QR เพื่อฟังหนึ่งข้อ จดคำสำคัญในช่องสั้น เขียนคำตอบในช่องใหญ่'
            if len(group['scenes']) <= 4:
                note = 'แตะหรือสแกน QR จดคำสำคัญในช่องสั้น แล้วลองเขียนคำตอบสองแบบในช่องใหญ่'
        self.box(L, 118, R-L, 32, PALE if answers else MINT, radius=7)
        self.text(L+13, 138, title, 11.5, 'head', color, space=87)
        self.text(L+100, 138, note, 11, 'body', INK, space=417)
        self.rule(779)
        self.text(L, 805, f'{page:02} / 24', 11, 'head', GREEN)
        self.text(L+75, 805, 'Pete & Punch      •      English in Alaska', 10.3, 'body', GRAY)
        other = page-1 if answers else page+1
        label = 'กลับไปฝึก' if answers else 'ดูตัวอย่างตอบ'
        self.box(R-139, 787, 139, 27, MINT if answers else PALE, radius=6)
        self.text(R-69.5, 805, f'{label}    /    {other:02}', 10.6, 'head', GREEN if answers else ROSE, align='center')
        self.c.linkRect(label, f'p{other}', rect(R-139, 787, 139, 27), relative=0, thickness=0)

    def exercise(self, number, key, name, y, step):
        size = min(85, step-18)
        self.code(L-1, y+(step-size)/2, size, key)
        self.text(132, y+23, f'{number:02}', 12, 'head', TEAL)
        self.text(159, y+23, name, 11.8, 'bold', INK, space=166)
        self.text(337, y+23, 'Key words', 10, 'bold', GRAY)
        self.field(key+'-words', f'{name} - Key words', 392, y+5, R-392, 26, 23)
        self.field(key+'-reply', f'{name} - My reply in English', 132, y+37, R-132, step-48,
                   min(280, 54 * int((step-58)/14)), True)

    def model(self, number, key, name, y, step):
        item, note = lines[key], coach[key]
        size = 11.2 if step < 110 else 12
        self.box(L, y+10, 37, 27, MINT, radius=7)
        self.text(L+18.5, y+28, f'{number:02}', 11.7, 'head', TEAL, align='center')
        self.c.linkURL(PLAY+key, rect(L, y+10, 37, 27), relative=0, thickness=0)
        self.text(83, y+22, name, 12.4, 'head', GREEN, space=449)
        rows = [('Listen',item['line'],'bold',INK),('A',item['reply'],'body',INK),
                ('B',note['another'],'body',INK),('Check',note['check'],'bold',TEAL)]
        if step > 150:
            rows.append(('Try', 'Start a new reply with “'+note['start']+' …”', 'body', INK))
        for i, (label, text, face, color) in enumerate(rows):
            base = y+22+(i+1)*min(31, (step-34)/len(rows))
            if width(text,face,size)>R-130:
                # Keep the whole sentence on one line so the two readings can be compared at a glance.
                scale = (R-130)/width(text, face, size)
                if scale*size < 10.25:
                    raise ValueError((text, scale*size))
            else:
                scale = 1
            self.text(83, base, label, 10.2, 'bold', ROSE if i==3 else GRAY)
            self.text(130, base, text, size*scale, face, color, space=R-129)

    def build(self):
        offset = 1
        for index, (subject, topic, group) in enumerate(sets):
            scenes = group['scenes']
            step = 620/len(scenes)
            for answers in (False, True):
                self.header(index,subject,topic,group,answers)
                for i,(key,name) in enumerate(scenes.items()):
                    y = 155+i*step
                    if i:
                        self.rule(y)
                    (self.model if answers else self.exercise)(i+offset,key,name,y,step)
                self.c.showPage()
            offset += len(scenes)
        self.c.save()


def check_fields(file, expected):
    reader = PdfReader(file)
    fields = reader.get_fields()
    assert set(fields) == set(expected)
    page_widgets = {}
    for page in reader.pages:
        for entry in page.get('/Annots', []):
            w = entry.get_object()
            if w.get('/Subtype') != '/Widget':
                continue
            assert w['/T'] not in page_widgets and w['/AP']['/N'].get_data()
            page_widgets[w['/T']] = w['/V']
            assert fields[w['/T']]['/V'] == w['/V']
    assert page_widgets == expected


def verify(path, book):
    assert len(book.qrs)==60 and len(book.slots)==120
    check_fields(path, {name:'' for name in book.slots})
    trial = {}
    with pdf.open(path) as doc:
        assert len(doc)==len(doc.get_toc())==24
        for i,page in enumerate(doc):
            assert abs(page.rect.width-W)<.01 and abs(page.rect.height-H)<.01
            assert all(20 < a < c < W-20 and 16 < b < d < H-16 for a,b,c,d,*_ in page.get_text('blocks'))
            links = page.get_links()
            assert [l['page'] for l in links if l['kind']==pdf.LINK_GOTO]==[i^1]
            scenes = sets[i//2][2]['scenes']
            assert [l['uri'] for l in links if l['kind']==pdf.LINK_URI]==[PLAY+key for key in scenes]
            widgets = list(page.widgets())
            assert len(widgets)==(0 if i%2 else len(scenes)*2)
            for field in widgets:
                assert field.field_label and not field.field_value
                assert not any(field.rect.intersects(w.rect) for w in widgets if w.xref!=field.xref)
                sample = 'next boat' if field.field_name.endswith('-words') else 'Two for the next boat, right?'
                field.field_value = trial[field.field_name] = sample
                field.update()
        for page, box, url in book.qrs:
            pixels=doc[page].get_pixmap(clip=box,matrix=pdf.Matrix(2.5,2.5),colorspace=pdf.csGRAY)
            code=zxingcpp.read_barcode(np.frombuffer(pixels.samples, dtype=np.uint8).reshape(pixels.height,pixels.width))
            assert code and code.text==url, (page,url)
        check_fields(io.BytesIO(doc.tobytes()), trial)
    print('Denali replies | 24 A4 pages, 60 QR codes, 120 lesson links, 24 page links and 120 editable fields checked')


if __name__=='__main__':
    with TemporaryDirectory() as d:
        temp=Path(d)
        register_fonts(temp)
        draft=temp/'denali-replies.pdf'
        book=Workbook(draft)
        book.build()
        verify(draft,book)
        OUT.write_bytes(draft.read_bytes())
