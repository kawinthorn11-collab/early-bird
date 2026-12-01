# Listens back to generated lesson audio with Whisper and flags lines that do not say what the script says.
# Usage: ~/.local/share/uv/tools/mlx-whisper/bin/python scripts/tts/check_voice.py < jobs.json   ([{text, file}])
import json, re, sys
import mlx_whisper

def words(t):
    t = t.lower().replace('**', '')
    t = re.sub(r"[^a-z0-9' ]+", ' ', t)
    return t.split()

def wer(ref, hyp):
    d = list(range(len(hyp) + 1))
    for i, r in enumerate(ref, 1):
        prev, d[0] = d[0], i
        for j, h in enumerate(hyp, 1):
            prev, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, prev + (r != h))
    return d[-1] / max(1, len(ref))

jobs = json.load(sys.stdin)
bad = 0
for j in jobs:
    hyp = mlx_whisper.transcribe(j['file'], path_or_hf_repo='mlx-community/whisper-large-v3-turbo', language='en')['text']
    # digits vs spelled numbers and hyphens make small differences that are not voice errors
    score = wer(words(j['text']), words(hyp))
    if score > 0.2:
        bad += 1
        print(f'CHECK {score:.0%}  script: {j["text"]}\n           heard: {hyp.strip()}', flush=True)
print(f'{len(jobs)} lines checked, {bad} to review')
