# Free, open-source voice for lesson audio: Kokoro-82M (Apache-2.0), run locally.
# Reads a JSON list of {voice, text, out} on stdin and writes each line as MP3 or WebM/Opus to `out`.
# Setup once: uv venv ~/.cache/early-bird-tts --python 3.12 && VIRTUAL_ENV=~/.cache/early-bird-tts uv pip install "kokoro>=0.9" soundfile
import json, subprocess, sys
import numpy as np
from kokoro import KPipeline

# App voice names (src/audio.ts) mapped to Kokoro voices; all lesson voices are male, as the course requires.
VOICE = {
    'liam': 'am_michael',  # narrator, American
    'will': 'am_puck',
    'brian': 'am_fenrir',  # deeper
    'chris': 'am_echo',
    'eric': 'am_eric',
    'george': 'bm_george',  # British
}
RATE = 24000

def pronunciation(pipe, text, voice, speed):
    # A carrier phrase prevents a spurious onset on isolated words (e.g. "ode").
    # Cut in the natural pause, using Kokoro's token timings instead of a fixed trim.
    result = next(pipe('Repeat after me. ' + text, voice=voice, speed=speed))
    tokens = result.tokens
    dot = next(i for i, t in enumerate(tokens) if t.text == '.')
    # KPipeline places its timestamps three 25 ms frames before the audio.
    lo = round((tokens[dot].start_ts + 0.075) * RATE)
    hi = round((tokens[dot + 1].start_ts + 0.075) * RATE)
    samples = result.audio.numpy()
    start = min(range(lo + (hi - lo) // 4, hi - (hi - lo) // 8 + 1, 120),
                key=lambda at: np.mean(samples[at-220:at+220] ** 2))
    word = samples[start:].copy()
    word[:192] *= np.linspace(0, 1, 192)
    return word


jobs = json.load(sys.stdin)
pipes = {}
for i, j in enumerate(jobs):
    v = VOICE[j['voice']]
    lang = v[0]  # 'a' American, 'b' British
    if lang not in pipes:
        pipes[lang] = KPipeline(lang_code=lang, repo_id='hexgrad/Kokoro-82M')
    pipe = pipes[lang]
    if j.get('pronunciation'):
        audio = pronunciation(pipe, j['text'], v, j['speed'])
    else:
        audio = np.concatenate([a.numpy() for _, _, a in pipe(j['text'], voice=v, speed=j.get('speed', 0.95))])
    # 0.15 s of silence each side so the start of a word is never clipped by the player
    pad = np.zeros(int(RATE * 0.15), dtype=np.float32)
    samples = np.concatenate([pad, audio, pad])
    if j.get('tone'):
        from intonation import shape_samples
        samples = shape_samples(samples, RATE, j['tone'])
    pcm = (np.clip(samples, -1, 1) * 32767).astype('<i2').tobytes()
    encoding = (['-ar', '24000', '-c:a', 'libopus', '-b:a', '24k' if j.get('bitrate') == 24 else '32k', '-application', 'voip']
                if j['out'].endswith('.webm') else ['-ar', '24000', '-b:a', '56k']
                if j.get('bitrate') == 56 else ['-ar', '44100', '-b:a', '64k'])
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-',
                    '-af', 'loudnorm=I=-18:TP=-1.5', *encoding, j['out']], input=pcm, check=True)
    print(f'{i + 1}/{len(jobs)} {j["voice"]} {j["text"][:50]}', flush=True)
