#!/bin/zsh
# scripts/ship-lessons.sh G28 X10 … — everything a new lesson needs after its JSON is written:
# content check, photos, free Kokoro voice, Whisper listen-back, A4 sheets. Stops at the first failure.
set -e
cd "${0:A:h}/.."
ids=("$@"); csv=${(j:,:)ids}
node scripts/check-b2.mjs | tail -1
node scripts/fetch-pics.mjs $ids | tail -1
node scripts/generate-audio.mjs --b2 --ep $csv --engine kokoro | grep '^kokoro'
node scripts/tts/voice-jobs.mjs $ids > $TMPDIR/voice-jobs.json
~/.local/share/uv/tools/mlx-whisper/bin/python scripts/tts/check_voice.py < $TMPDIR/voice-jobs.json 2>/dev/null | grep -v '^Fetching'
node scripts/make-sheets.mjs $ids | tail -1
