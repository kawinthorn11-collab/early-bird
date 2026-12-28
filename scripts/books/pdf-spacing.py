"""Generate word boundaries only for ERIC scans where PDF.js joins adjacent words.
From the project root, run python scripts/books/pdf-spacing.py <cache> with PyMuPDF.
The cache holds reviewed publisher PDFs named <book-id>.pdf; none are copied.
"""
from hashlib import sha256
from pathlib import Path
import json
import re
import subprocess
import sys
import pymupdf as fitz

CACHE = Path(sys.argv[1])
TARGET = Path("public/books/spacing")
TARGET.mkdir(parents=True, exist_ok=True)
editions = json.loads(Path("content/editions.json").read_text())
files = []
for book in editions:
    if not book["pdf"]["url"].startswith("https://files.eric.ed.gov/"):
        continue
    file = CACHE / (book["id"] + ".pdf")
    if sha256(file.read_bytes()).hexdigest() != book["pdf"]["sha256"]:
        raise ValueError("Check publisher edition of " + str(file))
    files.append(file)

def signature(text):
    # Verify a page still matches the order of letters in the browser.
    value = 5381
    for char in text:
        value = (value * 33 + ord(char)) & 0xffffffff
    return value

def compact(text):
    return re.sub("[^a-zA-Z0-9]", "", text)

def spacing(page, items):
    # Match by position in the sequence of letters and digits. Do not guess
    # when the two engines disagree about that sequence or re-order columns.
    text = page.get_text()
    letters = compact(text)
    if not letters or letters != compact("".join(items)):
        return None
    boundaries = set()
    index = 0
    for word in text.split():
        boundaries.add(index)
        index += len(compact(word))
    index = 0
    offsets = []
    for item in items:
        for i, char in enumerate(item):
            if not (char.isascii() and char.isalnum()):
                continue
            if index in boundaries and i and not item[i-1].isspace() and item[i-1] not in "([{'’/-$":
                offsets.append(index)
            index += 1
    if not offsets:
        return None
    return [signature(letters), offsets]

hints = {file.stem:{} for file in files}
doc = None
last = None
with subprocess.Popen(["node", "scripts/books/pdf-items.mjs", *files],
                      stdout=subprocess.PIPE, text=True) as process:
    for line in process.stdout:
        source, n, items = json.loads(line)
        if source != last:
            if doc is not None:
                doc.close()
            doc = fitz.open(source)
            last = source
        hint = spacing(doc[n-1], items)
        if hint:
            hints[Path(source).stem][n] = hint
    if process.wait():
        raise RuntimeError("Could not read PDF text layer")
if doc is not None:
    doc.close()
for name, pages in hints.items():
    (TARGET / (name + ".json")).write_text(json.dumps(pages,separators=(",",":")) + "\n")
print(len(hints), "editions,", sum(len(x) for x in hints.values()), "pages with word boundaries,",
      sum(len(page[1]) for pages in hints.values() for page in pages.values()), "spaces")
