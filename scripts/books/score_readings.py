"""Compute local acoustic scores from published picture-book or lesson recordings.
Only audio already in the catalog is processed. Model and scores stay outside Git.
Requires ffmpeg, torch, numpy and transformers in a local environment.
"""
import argparse
import hashlib
import itertools
import json
import os
from pathlib import Path
import subprocess
import time
import numpy as np
import torch
from transformers import Wav2Vec2ForCTC

# facebook/wav2vec2-base-960h at 22aad52d435eb6dbaf354bdad9b0da84ce7d6156.
# Keep the cache on the same vocabulary and acoustic model as the alignment pass.
FILES = {
    'model.safetensors': '8aa76ab2243c81747a1f832954586bc566090c83a0ac167df6f31f0fa917d74a',
    'vocab.json': '19727f8944fe6459fc3f240ae2c198395b740f6a029bd23e06656266b83bcf64',
    'config.json': 'd3ec255c063d9f95057b553b19c20135b259875834a4fe9deb218a6be25b4cf3',
}


def verify_files(directory):
    for name, expected in FILES.items():
        with (directory / name).open('rb') as model_file:
            if hashlib.file_digest(model_file, 'sha256').hexdigest() != expected:
                raise ValueError(f'Unexpected {name}. Use the revision in scripts/books/README.md.')


def picture_pages():
    for book in json.loads(Path('content/editions.json').read_text()):
        if book['pdf'].get('document') != 'picture':
            continue
        root = Path('public/books/pictures') / book['id']
        data = json.loads((Path('content/picture-readings') / (book['id']+'.json')).read_text())
        for n, text in enumerate(data['pages'], start=2):
            yield book['id'], n, text, root / f'{n}.webm'


def record_pages():
    books = json.loads(Path('content/library.json').read_text())
    for book in sorted(books, key=lambda b: (not b.get('original'), b['id'])):
        root = Path('public/books') / book['id']
        text = json.loads((root / 'pages.json').read_text())['pages']
        for n, page in enumerate(text, start=1):
            yield book['id'], n, page, root / f'{n}.webm'


def lesson_lines():
    """Stable file keys match the explicitly chosen recording in the player."""
    def read(name):
        return json.loads(Path('content', name + '.json').read_text())

    for key, note in read('b2/fieldwork').items():
        yield 'course', key, note['line'], Path('public/denali/course', key + '.webm')
    follow = read('shift-followup')
    for row in [*read('shift'), *read('diner')['orders']]:
        key = row['id']
        yield 'shift', key, row['line'], Path('public/denali/shift', key + '-line.webm')
        if key in follow:
            yield 'shift', key + '-next', follow[key]['line'], Path('public/denali/shift', key + '-next-line.webm')


def scores(filename, model, device):
    frames = subprocess.check_output(['ffmpeg', '-nostdin', '-v','error','-i',str(filename),
                                      '-ac','1','-ar','16000','-f','f32le','-'])
    audio = np.frombuffer(frames, dtype='<f4')
    audio = (audio - audio.mean()) / np.sqrt(audio.var() + 1e-7)
    stride = 320
    # Score the middle of overlapping chunks so longer pages never lose a word at a seam.
    size, pad = 20 * 16000, 2 * 16000
    parts = []
    for i in range(0,len(audio),size):
        left=max(0,i-pad)
        chunk=audio[left:i+size+pad]
        if len(chunk)<400:
            continue
        signal=torch.from_numpy(chunk).to(device)
        res=model(signal[None]).logits[0].float().log_softmax(-1)
        j=(i-left)//stride
        parts.append(res[j:j+size//stride].cpu().numpy())
    return np.concatenate(parts), len(audio)/16000


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('scratch', type=Path)
    parser.add_argument('--device',default='cpu')
    parser.add_argument('--limit',type=int)
    inputs = parser.add_mutually_exclusive_group()
    inputs.add_argument('--book')
    inputs.add_argument('--pictures',action='store_true',help='Narrated PDF story pages, excluding the cover and credits')
    inputs.add_argument('--lessons', action='store_true', help='Course, restaurant and listening game instead of books')
    args=parser.parse_args()
    torch.set_num_threads(2)
    base=args.scratch/'w2v'
    verify_files(base)
    destination=args.scratch/'logits'
    destination.mkdir(exist_ok=True)
    model=Wav2Vec2ForCTC.from_pretrained(base,local_files_only=True).to(args.device).eval()
    tokens={v:k for k,v in json.loads((base/'vocab.json').read_text()).items()}
    t=time.monotonic()
    count=0
    elapsed=0
    lines = lesson_lines if args.lessons else picture_pages if args.pictures else record_pages
    with torch.inference_mode():
        for book, page, text, file in lines():
            if args.book and book!=args.book:
                continue
            path=destination/f'{book}-{page}.npz'
            check=hashlib.sha256(file.read_bytes()).hexdigest()
            if path.exists():
                with np.load(path,allow_pickle=False) as cached:
                    if cached['audio'].item()==check:
                        continue
            likelihoods, seconds = scores(file, model,args.device)
            greedy=''.join(tokens[k]for k,_ in itertools.groupby(likelihoods.argmax(-1)) if k>0).replace('|',' ').strip()
            tmp=path.with_suffix('.part.npz')
            np.savez(tmp,x=likelihoods.astype(np.float16),length=seconds,guess=greedy,audio=check)
            os.replace(tmp,path)
            elapsed+=seconds
            count+=1
            if count<6 or count%25==0:
                print(count,book,page,'audio',round(elapsed,1),'s in',round(time.monotonic()-t,1),'s',greedy[:65],flush=True)
            if args.limit and count>=args.limit:
                break
    print(count,'new lines' if args.lessons else 'new pages',round(elapsed,2),'seconds of audio',flush=True)


if __name__=='__main__':
    main()
