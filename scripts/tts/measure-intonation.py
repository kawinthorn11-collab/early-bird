"""Measure the recorded examples after rendering. Requires Praat-Parselmouth, NumPy and ffmpeg."""
import json
from pathlib import Path
import subprocess

import numpy as np
from parselmouth import Sound

cues = {
    'P01-1': 'ลงท้าย', 'P01-2': 'ยกเสียงท้าย', 'P01-3': 'ถามย้ำ',
    'P01-4': 'ขึ้นสองครั้งแล้วลง', 'P01-5': 'บอกเล่า', 'P01-6': 'ขึ้นท้ายสองประโยค',
    'P01-7': 'ลงท้าย', 'P01-8': 'ฮัมตามจังหวะ', 'P14-1': 'ลงแล้วขึ้น',
    'P21-1': 'เน้นเสียงตื่นเต้น',
}
tracks = {}
for key, label in cues.items():
    path = Path('public/denali/examples') / (key+'.webm')
    pcm = subprocess.check_output(['ffmpeg', '-loglevel', 'error', '-i', str(path),
        '-ac', '1', '-ar', '24000', '-f', 'f32le', '-'])
    signal = Sound(np.frombuffer(pcm, dtype='<f4').astype(float), 24000)
    pitch = signal.to_pitch(0.01, pitch_floor=70, pitch_ceiling=330)
    time, tones = pitch.xs(), pitch.selected_array['frequency']
    # Use a short median window to reject single-frame tracking errors.
    points = []
    for i in range(0, len(tones), 4):
        group = tones[i:i+4]
        voiced = group[group > 0]
        if len(voiced) > 1:
            points.append([round(time[i:i+4].mean()*1000), round(np.median(voiced))])
    assert len(points) >= 6, key
    change = points[-1][1] - points[-5][1]
    if key in ('P01-2', 'P01-3'):
        assert change > 24, key
    if key in ('P01-1', 'P01-5', 'P01-7'):
        assert change < -15, key
    tracks[key] = {'label': label, 'points': points}
    print(key, label, len(points), 'samples', change, 'Hz change over the last five samples')
Path('content/b2/intonation.json').write_text(
    json.dumps(tracks, ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf8')
