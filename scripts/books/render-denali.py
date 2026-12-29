"""Typeset the 12 original readers from their edited text and approved page artwork.

Run from the repository root with PyMuPDF, fonttools and brotli after npm ci.
The JPEG illustrations and per-page recordings are checked in alongside the books.
"""
import io
import json
import re
from pathlib import Path
import pymupdf as pdf
from fontTools.ttLib import TTFont

def font(family, weight):
    path = Path("node_modules/@fontsource") / family / "files" / f"{family}-latin-{weight}-normal.woff2"
    tt = TTFont(path)
    tt.flavor = None
    buf = io.BytesIO()
    tt.save(buf)
    return pdf.Font(fontbuffer=buf.getvalue())

bold = font("prompt", 600)
copy = font("sarabun", 400)
base = Path("public/books")
work = json.loads(Path("content/denali-readers.json").read_text())
catalog = [b for b in json.loads(Path("content/library.json").read_text()) if b["id"] not in {x["id"] for x in work}]

def color(s):
    return tuple(c / 255 for c in bytes.fromhex(s))

def page(bg):
    p = doc.new_page(width=420, height=595)
    p.draw_rect(p.rect, fill=bg, color=None)
    return p

def text(p, text, x, baseline, size, ink, width=352, heading=False, step=None):
    f = bold if heading else copy
    key = "Heading" if heading else "Text"
    p.insert_font(fontname=key, fontbuffer=f.buffer)
    y = baseline
    line = ""
    for token in text.split() + [None]:
        candidate = (line + " " + (token or "")).strip()
        if token and f.text_length(candidate, fontsize=size) <= width:
            line = candidate
        else:
            if not line or y >= 585:
                raise ValueError((text, y))
            p.insert_text((x,y), line, fontsize=size, fontname=key, color=ink)
            y += step or size*1.33
            line = token
    return y

def heading(p, label, series="EARLY BIRD"):
    text(p, series, 32, 36, 12, accent, heading=True)
    text(p, label, 290, 36, 10, muted, width=102, heading=True)
    p.draw_line((32,50),(388,50),color=edge,width=0.8)

def foot(p, label):
    p.draw_line((32,551),(388,551),color=edge,width=0.8)
    text(p, title, 32, 571, 10, muted, width=285, heading=True)
    text(p, label, 332, 571, 10, accent, width=70, heading=True)

ink = color("132F31")
muted = color("466561")
white = color("FFFFFF")
paper = color("FFFCF4")
edge = color("CBDAD3")
gold = color("FFDE91")
for index, b in enumerate(work):
    folder = base / b["id"]
    title = b["title"]
    accent = color(b["color"])
    label = f"BOOK {index+1:02d}   /   {b['level']}"
    doc = pdf.open()
    doc.set_metadata({"title":title,"author":"Early Bird","subject":"Denali Stories • " + b["level"]})
    p = page(accent)
    text(p, "EARLY BIRD", 26, 39, 14, white, heading=True)
    text(p, label, 290, 39, 11, gold, width=110, heading=True)
    p.insert_image(pdf.Rect(0,61,420,374), filename=str(folder/f"{b['cover']}.jpg"))
    text(p, "DENALI STORIES", 26, 416, 12, gold, heading=True)
    end = text(p,title,26,464,33,white,width=368,heading=True,step=39)
    assert end < 552, title
    text(p,"Read along in English",26,567,12,white,heading=True)
    p.get_pixmap(matrix=pdf.Matrix(1.2,1.2)).save(str(folder/"0.jpg"),jpg_quality=88)
    for no,line in enumerate(b["pages"],1):
        p = page(paper)
        heading(p, label)
        p.insert_image(pdf.Rect(32,72,388,338),filename=str(folder/f"{no}.jpg"))
        text(p, f"{no:02d}   /   06", 32, 365, 12, accent, heading=True)
        bottom = text(p,line,32,405,19 if len(line)>115 else 21,ink,width=354)
        assert bottom < 568, (title, no, bottom)
        foot(p,b["level"] + "   /   " + str(no))
    p = page(paper)
    heading(p,label)
    text(p,"Your turn",32,104,30,accent,heading=True)
    text(p,"01   /   Check the story",32,152,12,muted,heading=True)
    text(p,b["question"],32,182,18,ink,heading=True)
    text(p,"02   /   Keep this phrase",32,250,12,muted,heading=True)
    y = text(p,b["phrase"],32,281,17,accent,heading=True)
    text(p,b["meaning"],32,y+4,15,ink)
    text(p,"03   /   Speak it out loud",32,393,12,muted,heading=True)
    text(p,b["practice"],32,422,17,ink)
    p.draw_line((32,476),(388,476),color=edge,width=1)
    text(p,"Answer",32,497,10,muted,heading=True)
    text(p,b["answer"],32,517,12,ink)
    foot(p,"PRACTICE")
    doc.subset_fonts()
    doc.save(folder/(b["id"]+".pdf"),garbage=4,deflate=True)
    doc.close()
    stat = {k:b[k] for k in ("id","title","category","style","level","hook","question","answer")}
    raw = " ".join(b["pages"])
    words = len(re.findall(r"[a-zA-ZéÉ]+(?:['’][a-zA-ZéÉ]+)*",raw))
    stat.update(words=words,sentence=round(words/max(1,len(re.findall(r"[.!?]+",raw))),1),pages=len(b["pages"]),original=True)
    catalog.append(stat)
    edition = {k:b[k] for k in ("id","pages","phrase","meaning","practice","senses")}
    edition.update(author="Early Bird",illustrator="Early Bird · AI illustrations",other="Narrated with Kokoro",
        rights="Early Bird • Denali Stories",file=b["id"]+".pdf",
        source="https://kawinthorn11-collab.github.io/early-bird/#/read/"+b["id"],license="Early Bird · Denali Stories")
    path = folder / "pages.json"
    existing = json.loads(path.read_text()) if path.exists() else {}
    body = json.dumps(edition,indent=2,ensure_ascii=False)
    if existing.get("pages") == b["pages"] and existing.get("timing"):
        lines = [json.dumps(times,separators=(",",":")) for times in existing["timing"]]
        body = body[:-2]+',\n  "timing": [\n    '+',\n    '.join(lines)+'\n  ]\n}'
    path.write_text(body+"\n")
Path("content/library.json").write_text(json.dumps(catalog,indent=2,ensure_ascii=False)+"\n")
print(f"Typeset {len(work)} Denali Stories. Rebuild catalogues with node scripts/curate-library-200.mjs --catalog.")
