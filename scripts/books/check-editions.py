"""Compare each illustrated PDF with its web edition. Requires PyMuPDF."""
import json
from pathlib import Path
import re
import unicodedata

import pymupdf


def normalize(text):
    # PDF line wraps, ligatures, accents and quotation marks may differ.
    return re.sub('[^a-z0-9]+', '', unicodedata.normalize('NFKD', text.lower()))


def inspect(book):
    name = book['id']
    folder = Path('public/books') / name
    edition = json.loads((folder / 'pages.json').read_text(encoding='utf-8'))
    problems = []
    with pymupdf.open(folder / (name + '.pdf')) as doc:
        if len(doc) != len(edition['pages']) + 2:
            return [f'{name}: unexpected number of pages']
        for n, text in enumerate(edition['pages'], 1):
            page = doc[n]
            if not normalize(text) or normalize(text) not in normalize(page.get_text()):
                problems.append(f'{name}/{n}: page wording differs')
            for x0, y0, x1, y1, *_ in page.get_text('blocks'):
                if x0 < 0 or y0 < 0 or x1 > page.rect.width + 1 or y1 > page.rect.height + 1:
                    problems.append(f'{name}/{n}: content falls outside the page')
        if not book.get('original'):
            last = doc[-1]
            if 'Creative Commons Attribution 3.0' not in last.get_text() or len(last.get_links()) < 3:
                problems.append(f'{name}: check the credit and licence page')
    return problems


def main():
    titles = json.loads(Path('content/library.json').read_text(encoding='utf-8'))
    problems = [issue for book in titles for issue in inspect(book)]
    if problems:
        raise SystemExit('\n'.join(problems))
    print(f"{len(titles)} PDF editions, {sum(b['pages'] for b in titles)} reading pages, "
          f"{sum(not b.get('original') for b in titles)} CC BY 3.0 credit pages checked")


if __name__ == '__main__':
    main()
