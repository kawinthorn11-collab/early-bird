"""Offline integrity check for published speech. Requires PyAV and NumPy.

Run from the repository root. No API or learner data is required. Clips already
shared with other modules are checked by scripts/check-site-media.mjs.
"""
import argparse
from collections import defaultdict
import json
from pathlib import Path

import av
import numpy as np


def read(file):
    return json.loads(Path(file).read_text(encoding='utf-8'))


def recordings():
    for book in read('content/library.json'):
        folder = Path('public/books') / book['id']
        edition = read(folder / 'pages.json')
        if len(edition['timing']) != len(edition['pages']):
            raise ValueError(f'Missing page times in {folder}')
        for page, times in enumerate(edition['timing'], 1):
            yield 'pages', folder / f'{page}.webm', times[-1] / 100
    for path in sorted(Path('public/books/voice').glob('*.webm')):
        yield 'practice', path, None
    manifest = read('content/story-voices.json')
    for kind in ('words', 'gloss'):
        for key in manifest[kind]:
            yield kind, Path(f'public/story-{kind}/{key}.webm'), None


def decode(path):
    # The published WebM tracks use mono Opus. Decode all packets including the tail.
    with av.open(str(path)) as stream:
        chunks = []
        for frame in stream.decode(audio=0):
            if frame.sample_rate != 48000 or frame.format.name != 'fltp' or len(frame.layout.channels) != 1:
                raise ValueError(f'Unexpected audio format at {path}')
            chunks.append(frame.to_ndarray()[0])
    if not chunks:
        raise ValueError('empty track')
    pcm = np.concatenate(chunks)
    power = np.mean(np.square(pcm), dtype=np.float64)
    return len(pcm) / 48000, 10 * np.log10(max(power, 1e-12))


def lesson_recordings():
    for group in ('course', 'shift'):
        manifest = read(f'content/b2/{group}-timing.json')
        for key, times in manifest['marks'].items():
            name = key + ('-line' if group == 'shift' else '') + '.webm'
            yield group, Path('public/denali') / group / name, times[-1] / 100
    for path in sorted(Path('public/echo').glob('*.webm')):
        yield 'phrases', path, None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--lessons', action='store_true', help='Check timed lesson and phrase audio instead of picture books')
    args = parser.parse_args()
    problems = []
    durations = defaultdict(list)
    for kind, path, end in (lesson_recordings() if args.lessons else recordings()):
        try:
            seconds, level = decode(path)
            if not level > -42 or seconds <= 0.375:
                raise ValueError(f'{seconds:.2f}s at {level:.2f} dBFS')
            if end is None and seconds >= 15:
                raise ValueError(f'check long clip {seconds:.2f}s')
            if end is not None and end > seconds + 0.02:
                raise ValueError(f'timing {end:.2f}s exceeds {seconds:.2f}s')
            durations[kind].append(seconds)
        except (OSError, ValueError, av.FFmpegError) as error:
            problems.append((str(path), str(error)))
    for kind, lengths in durations.items():
        print(f'{kind}: {len(lengths)} decoded, {min(lengths):.3f}–{max(lengths):.3f}s, total {sum(lengths):.2f}s')
    for path, error in problems[:15]:
        print(path, error)
    if problems:
        raise SystemExit(f'{len(problems)} missing or invalid recordings')


if __name__ == '__main__':
    main()
