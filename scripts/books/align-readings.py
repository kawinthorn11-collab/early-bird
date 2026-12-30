"""Align book or lesson words to local wav2vec2 CTC scores.
Run after score_readings.py with the same scratch directory. Needs numpy and num2words.
The release file contains only integer centiseconds, not audio or model data.
"""
import argparse
from difflib import SequenceMatcher
import hashlib
import json
from pathlib import Path
import re

import numpy as np
from num2words import num2words

# Keep in sync with spokenTokens in src/storyTiming.ts. Numbers take time too.
TOKEN = re.compile(r"[a-zA-ZéÉ]+(?:['’][a-zA-ZéÉ]+)*|\d+(?::\d+)?")

def normalize(token):
    if not token[0].isdigit():
        return token.upper().replace('É','E').replace('’',"'")
    pieces = [int(s) for s in token.split(':')]
    text = ' '.join(num2words(n, to='year' if 1900<=n<2000 or 2010<=n<=2020 else 'cardinal') for n in pieces)
    return '|'.join(re.findall('[A-Z]+',text.upper()))


def viterbi(x, labels):
    """The best CTC path may repeat a symbol, advance or skip a blank between distinct labels."""
    count = 2*len(labels)+1
    states = np.zeros(count,dtype=np.int32)
    states[1::2] = labels
    impossible = -1e9
    skip = np.full(count,impossible,dtype=np.float32)
    skip[3::2] = np.where(labels[1:]!=labels[:-1],0,impossible)
    path = np.empty((len(x),count),dtype=np.int8)
    scores = np.full(count,impossible,dtype=np.float32)
    scores[0] = 0
    candidates = np.full((3,count),impossible,dtype=np.float32)
    indices = np.arange(count)
    for i,row in enumerate(x):
        candidates[0] = scores
        candidates[1,1:] = scores[:-1]
        candidates[2,2:] = scores[:-2] + skip[2:]
        choice = np.argmax(candidates,axis=0)
        path[i] = choice
        scores = candidates[choice,indices] + row[states]
    j = count-2 + int(scores[-1]>scores[-2])
    if scores[j] < impossible/2:
        raise ValueError(f'No valid path for {len(labels)} labels and {len(x)} frames')
    trace = np.empty(len(x),dtype=np.int32)
    for i in reversed(range(len(x))):
        trace[i] = j
        j -= int(path[i,j])
    starts = np.searchsorted(trace,np.arange(1,count,2))
    ends = np.searchsorted(trace,np.arange(1,count,2),side='right')-1
    if j or np.any(starts>ends):
        raise ValueError('Missing characters in CTC trace')
    return starts,ends


def align(score, page, vocab):
    words = [normalize(t) for t in TOKEN.findall(page)]
    text = '|'.join(words)
    target = np.array([vocab[t] for t in text],dtype=np.int32)
    x = score['x'].astype(np.float32)
    # A name or number may not be in the acoustic model's vocabulary.
    # Do not let an impossible spelling drag adjacent words out of place.
    x = np.maximum(x,-12.0)
    x[:,vocab['|']] = np.maximum(x[:,vocab['|']],-5.0)
    left,right = viterbi(x,target)
    length = round(score['length'].item()*100)
    cs = []
    idx = 0
    costs = []
    for word in words:
        stop = idx+len(word)
        peaks = x[left[idx:stop],target[idx:stop]]
        costs.append(round(float(-peaks.mean()),2))
        # One posterior per 320 samples at 16 kHz. Peaks usually lie just inside the word.
        a,b = int(left[idx])*2, int(right[stop-1])*2
        lo,hi = max(0,a-7),min(length,b+13)
        if cs:
            split = int(right[idx-2])+int(left[idx])+2
            cs[-1] = min(cs[-1],split)
            lo = max(lo,split)
        cs.extend([lo,hi])
        idx=stop+1
    if any(b<=a for a,b in zip(cs[::2],cs[1::2])) or sorted(cs)!=cs:
        raise ValueError('Bad timing data')
    guess = score['guess'].item()
    plain = text.replace('|',' ')
    similarity = SequenceMatcher(None,plain,guess,autojunk=False).ratio()
    return cs, dict(confidence=round(similarity,4),length=length,cost=round(float(np.mean(costs)),2),
                    expected=plain,received=guess,marks=cs,words=words,costs=costs)


def waveform(path):
    # Same time base as score_readings. Use a fixed bar count so nothing has
    # to decode a second copy of the audio on a learner's phone.
    import subprocess
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1',
                                   '-ar', '8000', '-f', 'f32le', '-'])
    samples = np.frombuffer(raw, dtype='<f4')
    bars = np.array([np.sqrt(np.mean(bar**2)) for bar in np.array_split(samples, 43)])
    reference = np.percentile(bars, 96)
    if not np.isfinite(reference) or reference <= 0:
        raise ValueError('Empty recording ' + str(path))
    heights = np.rint(3 + 32 * np.sqrt(np.minimum(1, bars / reference))).astype(int)
    return ''.join('0123456789abcdefghijklmnopqrstuvwxyz'[n] for n in heights)


def align_lessons(args, vocab):
    from score_readings import lesson_lines
    review = {}
    timings = {}
    waves = {}
    digests = {}
    for group, item, text, audio in lesson_lines():
        key = f'{group}-{item}'
        path = args.scratch / 'logits' / f'{key}.npz'
        if args.partial and not path.exists():
            continue
        with np.load(path, allow_pickle=False) as report:
            digest = hashlib.sha256(audio.read_bytes()).hexdigest()
            if report['audio'].item() != digest:
                raise ValueError('Recompute stale scores for ' + key)
            try:
                cs, stats = align(report, text, vocab)
            except Exception as e:
                raise ValueError('Cannot align ' + key) from e
            review[key] = stats
            timings.setdefault(group, {})[item] = cs
            if args.write:
                waves.setdefault(group, {})[item] = [stats['length'],waveform(audio)]
            digests.setdefault(group, []).append([item, text, digest])
    if not review:
        raise ValueError('No scores. Run score_readings.py --lessons first.')
    (args.scratch/'lesson-review.json').write_text(json.dumps(review, ensure_ascii=False))
    if args.write:
        for group, marks in timings.items():
            payload = json.dumps(sorted(digests[group]), ensure_ascii=False, separators=(',', ':'))
            stamp = hashlib.sha256(payload.encode()).hexdigest()
            lines = [f'    "{k}": '+json.dumps(marks[k],separators=(',',':')) for k in sorted(marks)]
            dest = Path('content/b2', group+'-timing.json')
            levels = [f'    "{k}": '+json.dumps(waves[group][k],separators=(',',':')) for k in sorted(marks)]
            dest.write_text('{\n  "source": "' + stamp + '",\n  "marks": {\n' + ',\n'.join(lines) +
                            '\n  },\n  "waves": {\n' + ',\n'.join(levels) + '\n  }\n}\n')
    print(len(review), 'recordings,', sum(len(d['words']) for d in review.values()), 'tokens,',
          sum(d['length'] for d in review.values()) / 100, 'seconds')
    for name, item in sorted(review.items(), key=lambda pair: -pair[1]['cost'])[:5]:
        print(name, item['confidence'], item['cost'], item['expected'][:70], '/', item['received'][:70])


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('scratch',type=Path)
    parser.add_argument('--write',action='store_true',help='Embed timings in the published editions')
    parser.add_argument('--partial',action='store_true',help='Inspect available scores without writing editions')
    inputs = parser.add_mutually_exclusive_group()
    inputs.add_argument('--book')
    inputs.add_argument('--pictures',action='store_true',help='Align only narrated PDF pictures')
    inputs.add_argument('--lessons', action='store_true', help='Use course, restaurant and game lines instead of books')
    args = parser.parse_args()
    if args.write and args.partial:
        parser.error('Partial checks cannot write editions')
    vocab = json.loads((args.scratch/'w2v/vocab.json').read_text())
    if args.lessons:
        return align_lessons(args, vocab)
    if args.pictures:
        books = [b for b in json.loads(Path('content/editions.json').read_text()) if b['pdf'].get('document')=='picture']
    else:
        books = json.loads(Path('content/library.json').read_text())
    editions = []
    review = {}
    for book in sorted(books,key=lambda b:(not b.get('original'),b['id'])):
        name = book['id']
        if args.book and args.book!=name:
            continue
        root = Path('public/books/pictures' if args.pictures else 'public/books')/name
        ed = Path('content/picture-readings')/(name+'.json') if args.pictures else root/'pages.json'
        data = json.loads(ed.read_text())
        data.pop('timing',None)
        timing = []
        for n,page in enumerate(data['pages'],start=2 if args.pictures else 1):
            k = f'{name}-{n}'
            path = args.scratch/'logits'/f'{k}.npz'
            if args.partial and not path.exists():
                continue
            with np.load(path,allow_pickle=False) as report:
                digest = hashlib.sha256((root/f'{n}.webm').read_bytes()).hexdigest()
                if report['audio'].item()!=digest:
                    raise ValueError('Recompute stale scores for '+k)
                try:
                    cs,stats = align(report,page,vocab)
                except Exception as e:
                    raise ValueError('Cannot align '+k) from e
                timing.append(cs)
                review[k] = stats
        editions.append((ed,data,timing))
    if not review:
        parser.error('No matching scores')
    (args.scratch/('pictures-review.json' if args.pictures else 'review.json')).write_text(json.dumps(review,ensure_ascii=False))
    if args.write:
        for path,data,timing in editions:
            head = json.dumps(data,ensure_ascii=False,indent=2)[:-2]
            lines = [json.dumps(times,separators=(',',':')) for times in timing]
            path.write_text(head+',\n  "timing": [\n    '+',\n    '.join(lines)+'\n  ]\n}\n')
    print(len(review),'pages,',sum(len(d['words']) for d in review.values()),'tokens,',
          sum(d['length'] for d in review.values())/100,'seconds')
    for name,r in sorted(review.items(),key=lambda item:-item[1]['cost'])[:4]:
        print(name,r['confidence'],r['cost'],r['expected'][:45],'/',r['received'][:45])


if __name__=='__main__':
    main()
