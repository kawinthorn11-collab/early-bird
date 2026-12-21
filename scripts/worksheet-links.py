"""Prepare QR images locally for printable lessons. Run with uv run --with 'qrcode[pil]'."""
import base64
import json
import io
from pathlib import Path

import qrcode

out = {}
for lesson in sorted((Path(__file__).resolve().parent.parent/'content/b2/episodes').glob('*.json')):
    url = f'https://kawinthorn11-collab.github.io/early-bird/#/ep/{lesson.stem}/minute'
    image = qrcode.make(url, border=4, box_size=6)
    buffer = io.BytesIO()
    image.save(buffer, format='PNG')
    out[lesson.stem] = {'url':url,'data':'data:image/png;base64,'+base64.b64encode(buffer.getvalue()).decode('ascii')}
print(json.dumps(out))
