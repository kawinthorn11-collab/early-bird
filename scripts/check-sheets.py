"""Check printable BU material and add a nested outline to either compiled PDF.
uv run --with pymupdf --with zxing-cpp --with numpy scripts/check-sheets.py path/to/fieldbook.pdf
An optional --out path writes a fresh, compressed PDF with navigation. Originals are never overwritten.
"""
import argparse
import csv
import json
import re
from pathlib import Path

import numpy as np
import pymupdf
import zxingcpp

root = Path(__file__).resolve().parents[1]
episodes = sorted((json.loads(p.read_text()) for p in (root/'content/b2/episodes').glob('*.json')),
                  key=lambda e: (e['week'],e['id']))
base = 'https://kawinthorn11-collab.github.io/early-bird/#/ep/'
parser = argparse.ArgumentParser()
parser.add_argument('file',type=Path)
parser.add_argument('--out',type=Path)
parser.add_argument('--csv',type=Path)
parser.add_argument('--split',type=Path,help='Write a separate PDF for each lesson after validation')
args = parser.parse_args()
book = pymupdf.open(args.file)
is_short = args.file.stem == 'fieldbook'
assert len(episodes) == 246
if is_short:
    assert len(book) == len(episodes), len(book)
toc, rows = [], []
prev = 0
n = 0
for stage, ep in enumerate(episodes,1):
    start = n
    lesson = ep['id']
    url = base + lesson
    if ep['week'] != prev:
        prev = ep['week']
        toc.append([1, f'สัปดาห์ที่ {prev}', n+1])
    toc.append([2,f'{stage:03d}   {lesson}   {ep["scenes"][0]["big"]}', n+1])
    qr = ''
    if is_short:
        page = book[n]
        assert lesson in page.get_text()
        links = [l.get('uri') for l in page.get_links()]
        assert set(links) == {url, url+'/minute'}, (stage,links)
        # Decode rendered pixels. Reading a PDF link would miss misprinted or clipped codes.
        pix=page.get_pixmap(clip=pymupdf.Rect(468,36,575,153),matrix=pymupdf.Matrix(2.6,2.6),colorspace=pymupdf.csGRAY)
        result=zxingcpp.read_barcode(np.frombuffer(pix.samples,dtype=np.uint8).reshape(pix.height,pix.width))
        assert result and result.text == url+'/minute', (stage,lesson, result.text if result else 'missing')
        qr=result.text
        n+=1
    else:
        # Each full sheet has a stage-specific heading on every page and a final summary key.
        while n < len(book) and re.search(r'\b'+lesson+r'\b',book[n].get_text()[:100]):
            n+=1
        assert n > start, (lesson,start+1,book[start].get_text()[:110])
        assert any(l.get('uri')==url for l in book[start].get_links()), (lesson,start+1)
        key = re.sub(r'\s','',book[n-1].get_text())
        for number, item in enumerate(ep['quiz'],1):
            assert f"{number}.{'ABCD'[item['a']]}" in key, (lesson,'missing answer',number,n)
    for i in range(start,n):
        p=book[i]
        assert abs(p.rect.width-595)<1 and abs(p.rect.height-842)<1
        assert len(p.get_text().strip()) > 120,(lesson,i+1,'almost empty')
        bad=[b[:4]for b in p.get_text('blocks') if b[0]<16 or b[1]<12 or b[2]>p.rect.width-16 or b[3]>p.rect.height-12]
        assert not bad,(lesson,i+1,'text outside safe area',bad[:2])
    rows.append([stage,lesson,prev,ep['level'],start+1,n,url,qr])
assert n == len(book), (n,len(book))
if args.split:
    if is_short:
        raise ValueError('Print a single page from the listening book instead.')
    args.split.mkdir(exist_ok=True,parents=True)
    for stage, lesson, week, level, start, end, url, _ in rows:
        chapter = pymupdf.open()
        chapter.insert_pdf(book,from_page=start-1,to_page=end-1)
        title = episodes[stage-1]['title_en']
        chapter.set_metadata({'title':f'{lesson} · {title}', 'author':'Early Bird'})
        out = args.split / (lesson+'.pdf')
        chapter.save(out,garbage=4,deflate=True)
        chapter.close()
        with pymupdf.open(out) as check:
            assert len(check) == end-start+1
            assert all(page.get_text() == book[start-1+i].get_text() for i,page in enumerate(check))
            assert url in [link.get('uri') for link in check[0].get_links()]
if args.csv:
    with args.csv.open('w',encoding='utf-8-sig') as f:
        w=csv.writer(f)
        w.writerow(['Stage','ID','Week','Level','Start','End','Lesson','Decoded QR'])
        w.writerows(rows)
if args.out:
    assert args.out.resolve() != args.file.resolve()
    book.set_toc(toc, collapse=1)
    book.set_metadata({'title': 'Early Bird · '+('ฝึกฟังและตอบ 246 ด่าน' if is_short else 'บทเรียนและแบบฝึกทั้ง 52 สัปดาห์'), 'author':'Early Bird'})
    book.save(args.out,clean=False,deflate=True,garbage=4)
else:
    if book.get_toc():
        assert toc == book.get_toc(), 'Outline no longer matches the course'
print(f'{args.file.name} · {len(book)} A4 pages · {len(rows)} stages · {len(toc)-len(rows)} weeks · {sum(bool(r[-1]) for r in rows)} scannable codes')
