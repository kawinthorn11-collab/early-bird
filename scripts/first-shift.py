"""Build & verify the Denali A4 practice pages. Run after npm install, with ffmpeg available.
uv run --with pymupdf --with 'fonttools[woff]' --with 'qrcode[pil]' --with zxing-cpp --with numpy scripts/first-shift.py
"""
import argparse
import io
import json
import re
import subprocess
from html import escape
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
import pymupdf as pdf
import qrcode
import zxingcpp
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1]
ROUTE = 'https://kawinthorn11-collab.github.io/early-bird/#/path/roles/denali'
DATA = ROOT/'content/b2'
JOBS = json.loads((DATA/'first-shift.json').read_text())
W, H = 595.276, 841.89
INK, GREEN, TEAL, BERRY, MUTE = '#1a3130', '#104637', '#12614b', '#a22645', '#47635d'
RULE, MINT, CREAM, WHITE = '#b2c9c1', '#e9f5ec', '#fff4d9', '#ffffff'
QR = pdf.Rect(470, 29, 558, 117)


def rgb(code):
    return tuple(i/255 for i in bytes.fromhex(code[1:]))


def fonts(directory):
    # Use exactly the two typefaces shipped in the app, with native shaping of Thai marks.
    rules = []
    for face, family, weight in [('head', 'prompt', 600), ('body', 'sarabun', 400), ('bold', 'sarabun', 600)]:
        for lang in ('thai', 'latin'):
            font = TTFont(ROOT / f'node_modules/@fontsource/{family}/files/{family}-{lang}-{weight}-normal.woff2')
            name = face + lang
            font.flavor = None
            font.save(directory / (name + '.ttf'))
            rules.append('@font-face{font-family:' + name + ';src:url(' + name + '.ttf)}')
    return '\n'.join(rules)


class Book:
    def __init__(self, directory):
        self.fonts = fonts(directory)
        self.archive = pdf.Archive(str(directory))
        self.doc = pdf.open()
        self.doc.set_metadata({'title': 'Early Bird | กะแรกที่เดนาลี', 'author': 'Early Bird BU',
                               'subject': 'Work & Travel — seven listening and speaking assignments'})
        self.pals = subprocess.check_output(['ffmpeg', '-loglevel', 'error', '-i',
            str(ROOT/'public/denali/pete-punch.webp'), '-frames:v', '1', '-vf', 'scale=480:-1:flags=lanczos', '-c:v', 'png', '-f', 'image2pipe', '-'])
        self.pals_ref = 0

    def box(self, x, y, w, h, fill, edge=None, radius=6):
        rect = pdf.Rect(x, y, x+w, y+h)
        self.p.draw_rect(rect, color=rgb(edge) if edge else None, fill=rgb(fill) if fill else None,
                         width=.8, radius=min(.47, radius/min(w, h)) if radius else None)
        return rect

    def text(self, x, y, w, h, s, size=12, face='body', color=INK, align='left'):
        css = self.fonts + f'''
        body {{ margin:0; padding:0; font-family:{face}latin,{face}thai,sans-serif;
               color:{color};font-size:{size}pt;line-height:1.40;text-align:{align}; }}'''
        rect = pdf.Rect(x, y, x+w, y+h)
        html = re.sub(r'[\u0E00-\u0E7F]+', lambda m: f'<span style="font-family:{face}thai">{m[0]}</span>', escape(s))
        space, scale = self.p.insert_htmlbox(rect, html, css=css, scale_low=1, archive=self.archive)
        if space < 0 or scale < 1:
            raise ValueError((self.p.number+1, 'does not fit', s, rect))

    def field(self, name, label, x, y, w, h, limit):
        self.box(x, y, w, h, WHITE, RULE, 5)
        widget = pdf.Widget()
        widget.field_name = self.key + '-' + name
        widget.field_label = label
        widget.field_type = pdf.PDF_WIDGET_TYPE_TEXT
        widget.rect = pdf.Rect(x+6, y+4, x+w-6, y+h-4)
        widget.text_font = 'Helv'
        widget.text_fontsize = 12
        widget.text_color = rgb(INK)
        widget.text_maxlen = limit
        widget.field_value = ''
        if h >= 50:
            widget.field_flags = pdf.PDF_TX_FIELD_IS_MULTILINE
        self.p.add_widget(widget)

    def header(self, page, title, english, detail, url):
        self.p = self.doc.new_page(width=W, height=H)
        self.text(36, 28, 102, 28, 'Early Bird', 16, 'head', GREEN)
        self.text(131, 32, 235, 21, 'BU     /     WORK & TRAVEL     •     DENALI', 10, 'bold', TEAL)
        self.text(36, 62, 319, 40, title, 23, 'head', GREEN)
        self.text(36, 102, 310, 25, english, 14, 'bold', BERRY)
        self.text(36, 127, 318, 20, detail, 11, 'body', MUTE)
        self.pals_ref = self.p.insert_image(pdf.Rect(345, 48, 459, 143), stream=self.pals, xref=self.pals_ref)
        buf = io.BytesIO()
        qrcode.make(url, box_size=6, border=4).save(buf, format='PNG')
        self.p.insert_image(QR, stream=buf.getvalue())
        self.text(455, 119, 114, 20, 'แตะหรือสแกนเพื่อเปิด', 10.4, 'bold', TEAL, 'center')
        self.p.insert_link({'kind': pdf.LINK_URI, 'from': pdf.Rect(456, 28, 568, 140), 'uri': url})
        for n in range(7):
            self.box(36 + 75*n, 155, 71, 4, GREEN if n+1 < page else BERRY if n+1 == page else MINT, radius=1)
        self.p.draw_line((36, 789), (558, 789), color=rgb(RULE), width=.75)
        self.text(36, 798, 420, 19, 'EARLY BIRD     /     กะแรกที่เดนาลี     •     Pete & Punch', 10.4, 'bold', MUTE)
        self.text(459, 796, 99, 20, f'{page:02}    /    08', 11.4, 'head', GREEN, 'right')

    def section(self, y, n, label, sub):
        self.box(36, y, 28, 28, GREEN, radius=10)
        self.text(36, y+4, 28, 23, str(n), 13, 'head', WHITE, 'center')
        self.text(75, y+1, 266, 27, label, 15.5, 'head', GREEN)
        self.text(337, y+4, 221, 21, sub, 10.7, 'bold', MUTE, 'right')

    def practice(self, i, job):
        self.key = job['key']
        level, cue = scene(self.key)
        self.header(i, job['title'], job['english'],
                    f"งาน {i} จาก 7    /    {level}    /    {self.key}    /    สวมบท {job['role']}", ROUTE+'/'+self.key)
        self.section(176, 1, 'ฟังให้จบแล้วเลือกคำตอบ', 'LISTEN    /    ให้หูนำก่อนเปิดบทพูด')
        self.text(36, 212, 522, 21, job['cue'], 12.4, 'body')
        self.box(36, 241, 522, 74, MINT, radius=9)
        self.text(49, 250, 496, 26, cue['question'], 13.6, 'bold', GREEN)
        for j, option in enumerate(cue['options']):
            x = 50 + j*166
            self.text(x, 282, 17, 21, 'ABC'[j], 11.5, 'head', TEAL)
            self.text(x+19, 281, 145, 23, option, 12.6, 'body')
        self.text(36, 330, 88, 20, 'เลือก A, B หรือ C', 11, 'bold', MUTE)
        self.field('choice', 'Pick A, B or C from this page', 125, 322, 36, 32, 1)
        self.text(177, 330, 79, 20, 'คำที่ได้ยิน', 11.4, 'bold', MUTE)
        self.field('clue', 'Words I heard', 244, 322, 314, 32, 44)

        self.section(375, 2, 'ลองตอบนอกบท', 'SPEAK    /    เปิดฟังโจทย์ใหม่ในฉาก')
        self.text(36, 412, 522, 25, job['task'], 12.5)
        self.text(36, 441, 520, 22, 'ลองขึ้นต้นด้วย   ' + job['starter'], 12, 'bold', TEAL)
        self.field('reply', 'My reply to the new question', 36, 469, 522, 76, 170)

        self.section(565, 3, 'เปลี่ยนโจทย์แล้วพูดอีกครั้ง', 'TRY AGAIN    /    ฝึกโดยไม่อ่านคำตอบเดิม')
        self.box(36, 604, 522, 43, CREAM, radius=8)
        self.text(48, 616, 221, 21, job['given'], 12, 'body', INK, 'center')
        self.text(269, 616, 56, 22, 'เปลี่ยนเป็น', 10.5, 'bold', BERRY, 'center')
        self.text(326, 615, 219, 24, job['change'], 12.3, 'bold', GREEN, 'center')
        self.field('variant', 'My reply with one detail changed', 36, 658, 522, 73, 170)
        self.text(36, 744, 381, 19, 'พูดก่อนเขียน แล้วค่อยเทียบกับตัวอย่างท้ายเล่ม', 10.6, 'bold', MUTE)
        self.text(36, 760, 381, 19, 'กรอกภาษาอังกฤษแล้วบันทึกสำเนา หรือพิมพ์เพื่อเขียนด้วยมือ', 10.6, 'body', MUTE)
        self.box(432, 744, 126, 32, MINT, radius=9)
        self.text(432, 752, 126, 22, 'ดูตัวอย่างหน้า 8', 11.2, 'bold', GREEN, 'center')

    def answers(self):
        self.header(8, 'ทวนก่อนเลิกกะ', 'Listen back & compare',
                    'เทียบใจความกับตัวอย่าง แล้วแตะแถบตัวเลขเพื่อกลับไปฝึก', ROUTE)
        for i, job in enumerate(JOBS):
            _, q = scene(job['key'])
            y = 176 + 85*i
            self.box(36, y, 36, 68, MINT, radius=8)
            self.text(36, y+22, 36, 25, f'{i+1:02}', 13, 'head', TEAL, 'center')
            self.text(84, y, 214, 22, job['english'], 12.4, 'head', GREEN)
            self.text(282, y, 276, 22, 'ABC'[q['answer']]+'    /    '+q['options'][q['answer']], 12, 'bold', BERRY, 'right')
            self.text(84, y+21, 474, 20, q['focus'] + '    •    ' + q['meaning'], 11.4, 'bold', TEAL)
            self.text(84, y+42, 474, 35, job['answer'], 11.6)
            if i < 6:
                self.p.draw_line((84, y+79), (558, y+79), color=rgb(RULE), width=.55)
        self.text(36, 766, 522, 19, 'ตัวอักษร A, B, C ตรงกับลำดับในเล่มนี้ บนเว็บให้ดูข้อความเพราะตัวเลือกจะสลับที่', 10.8, 'body', MUTE)

    def save(self, target):
        for i, job in enumerate(JOBS, 1):
            self.practice(i, job)
        self.answers()
        for n in range(7):
            self.doc[n].insert_link({'kind': pdf.LINK_GOTO, 'from': pdf.Rect(432,744,558,776), 'page': 7})
            y = 176 + 85*n
            self.doc[7].insert_link({'kind': pdf.LINK_GOTO, 'from': pdf.Rect(36,y,72,y+68), 'page': n})
        self.doc.set_toc([[1, str(n)+'   '+j['title'], n] for n, j in enumerate(JOBS, 1)]
                         + [[1, 'ทวนก่อนเลิกกะ', 8]])
        self.doc.subset_fonts()
        self.doc.save(target, garbage=4, deflate=True)
        self.doc.close()


def scene(key):
    episode, index = key.split('-')
    doc = json.loads((DATA/'episodes'/(episode+'.json')).read_text())
    return doc['level'], doc['rehearsals'][int(index)-1]['listenFor']


def verify(file, previews):
    doc = pdf.open(file)
    assert len(doc) == len(doc.get_toc()) == 8
    fields = {}
    for i, p in enumerate(doc):
        assert not any('Noto' in font[3] for font in p.get_fonts()), 'Unexpected font substitution'
        assert abs(p.rect.width-W) < .1 and abs(p.rect.height-H) < .1
        assert all(20 < x[0] < x[2] < W-20 and 16 < x[1] < x[3] < H-16 for x in p.get_text('blocks'))
        links = p.get_links()
        assert [l['page'] for l in links if l['kind']==pdf.LINK_GOTO] == ([7] if i<7 else list(range(7)))
        pix = p.get_pixmap(clip=QR, matrix=pdf.Matrix(2.3,2.3), colorspace=pdf.csGRAY)
        code = zxingcpp.read_barcode(np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height,pix.width))
        uri = ROUTE + ('/'+JOBS[i]['key'] if i<7 else '')
        assert code and code.text == uri
        assert [l['uri'] for l in links if l['kind']==pdf.LINK_URI] == [uri]
        if previews:
            previews.mkdir(exist_ok=True, parents=True)
            p.get_pixmap(matrix=pdf.Matrix(1.35,1.35)).save(previews/f'work-{i+1}.png')
        inputs = list(p.widgets())
        assert len(inputs) == (4 if i<7 else 0)
        for w in inputs:
            assert w.field_name not in fields and not w.field_value and w.field_label
            fields[w.field_name] = 'A' if w.text_maxlen == 1 else 'I can bring you a glass of water.'
            w.field_value = fields[w.field_name]
            w.update()
    test = pdf.open(stream=doc.tobytes(), filetype='pdf')
    assert {w.field_name:w.field_value for p in test for w in p.widgets()} == fields
    assert len(fields) == 28
    print('Verified 8 A4 pages, 8 QR codes, 8 web links, 14 internal links, 28 fillable fields')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', type=Path, default=ROOT/'public/sheets/first-shift.pdf')
    parser.add_argument('--previews', type=Path)
    args = parser.parse_args()
    with TemporaryDirectory() as workdir:
        source = Path(workdir)/'first-shift.pdf'
        Book(Path(workdir)).save(source)
        verify(source, args.previews)
        args.out.write_bytes(source.read_bytes())
