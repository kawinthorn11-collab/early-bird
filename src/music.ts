// Download only the selected instrumental. Other sounds use the local focus file or Web Audio.
// Every track is wordless on purpose: lyrics are what interferes with reading (Vasilev et al. 2018 meta-regression).

export type TrackId = 'trail' | 'cafe' | 'sky' | 'focus' | 'xmas' | 'snow' | 'fireside' | 'hearth' | 'silent' | 'green' | 'candle' | 'star' | 'flakes' | 'alpha' | 'theta' | 'breathe';
type Stop = () => void;
/** `bpm`: quarter notes per minute for the composed pieces. */
type Track = { name_th: string; note_th: string; start: (c: AudioContext, out: AudioNode) => Stop; bpm?: number };

function note(c: AudioContext, out: AudioNode, freq: number, at: number, dur: number, type: OscillatorType, gain: number, attack = 0.02, hold = 0) {
  const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(gain, at + attack);
  if (hold) g.gain.setValueAtTime(gain, at + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(out); o.start(at); o.stop(at + dur + 0.05);
}

/** Runs `step` just ahead of the audio clock; `step` returns seconds until its next call. */
function loop(c: AudioContext, step: (at: number) => number): Stop {
  let next = c.currentTime + 0.05;
  const tick = () => { while (next < c.currentTime + 0.6) next += step(next); };
  tick();
  const t = window.setInterval(tick, 200);
  return () => clearInterval(t);
}

function noise(c: AudioContext, color: 'pink' | 'brown') {
  const len = c.sampleRate * 4;
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (color === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      else { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.11; }
    }
  }
  const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
  return src;
}

const hz = (name: string) => {
  const [, letter, acc, octave] = /^([A-G])(#|b)?(\d)$/.exec(name)!;
  return 440 * 2 ** ((12 * +octave + [9, 11, 0, 2, 4, 5, 7]['ABCDEFG'.indexOf(letter)] + (acc === '#' ? 1 : acc ? -1 : 0) - 57) / 12);
};

// Original waltz, D major 3/4, AABA. Each voicing is the bass note, then the pad.
const VOICING: Record<string, string> = {
  D: 'D2 A3 D4 F#4', Bm: 'B2 B3 D4 F#4', Em7: 'E2 B3 D4 G4', A7: 'A2 C#4 E4 G4', 'F#m': 'F#2 A3 C#4 F#4',
  'F#7': 'F#2 A#3 C#4 E4', B7: 'B2 A3 D#4 F#4', E7: 'E2 B3 D4 G#4', G: 'G2 B3 D4 G4', Gm: 'G2 Bb3 D4 G4',
};
// Each bar: chord, or two chords where the second takes over on beat 3; melody as pitch:eighths, '-' for a rest.
const HEAD = [['D', 'F#5:1 E5:1 D5:1 B5:3'], ['Bm', 'A5:3 F#5:1 D5:2'], ['Em7', 'G5:1 F#5:1 E5:1 B5:3'], ['A7', 'A5:3 G5:1 E5:2']];
const WALTZ = [
  ...HEAD, ['D', 'A5:1 B5:1 C#6:1 D6:3'], ['B7', 'A5:3 F#5:1 D#5:2'], ['Em7', 'E5:1 F#5:1 G5:1 B5:3'], ['A7', 'A5:4 -:2'],
  ...HEAD, ['F#7', 'C#6:3 B5:1 A#5:2'], ['B7', 'A5:3 F#5:1 D#5:2'], ['Em7 A7', 'E5:2 B5:2 A5:1 G5:1'], ['D', 'F#5:6'],
  ['G', 'D6:3 C#6:1 B5:2'], ['A7', 'C#6:3 B5:1 A5:2'], ['F#m', 'A5:3 G#5:1 F#5:2'], ['Bm', 'F#5:2 B5:2 D6:2'],
  ['Em7', 'B5:3 G5:1 E5:2'], ['F#7', 'F#5:2 A#5:2 C#6:2'], ['Bm E7', 'D6:3 C#6:1 B5:1 G#5:1'], ['A7', 'A5:3 G5:1 F#5:1 E5:1'],
  ...HEAD.slice(0, 3), ['A7', 'A5:3 B5:1 C#6:2'], ['G', 'D6:2 B5:4'], ['Gm', 'D6:2 Bb5:4'], ['D', 'A5:4 F#5:2'], ['D A7', 'D5:4 -:2'],
].map(([chords, tune]) => {
  let pos = 0;
  const melody = tune.split(' ').map((t) => { const [p, n] = t.split(':'); pos += +n; return { at: pos - +n, f: p === '-' ? 0 : hz(p) }; });
  if (pos !== 6) throw new Error(`waltz bar "${tune}" lasts ${pos} eighths, not 6`);
  return { chords: chords.split(' ').map((s) => VOICING[s].split(' ').map(hz)), melody: melody.filter((m) => m.f) };
});
export const WALTZ_BPM = 66;
const EIGHTH = 60 / WALTZ_BPM / 2;

function roomTail(c: AudioContext) {
  const len = Math.round(c.sampleRate * 2.4), buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch); let lp = 0;
    for (let i = 0; i < len; i++) { lp += 0.3 * (Math.random() * 2 - 1 - lp); d[i] = lp * Math.exp(-i / (0.45 * c.sampleRate)); }
  }
  return buf;
}

function waltz(c: AudioContext, out: AudioNode): Stop {
  const fade = c.createGain(); fade.connect(out);
  const mix = c.createGain(); mix.connect(fade);
  const room = c.createConvolver(); room.buffer = roomTail(c);
  const wet = c.createGain(); wet.gain.value = 0.3;
  mix.connect(room).connect(wet).connect(fade);
  const warm = c.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 1100; warm.connect(mix);
  const air = c.createBiquadFilter(); air.type = 'highpass'; air.frequency.value = 6500; air.connect(mix);
  const hiss = c.createBuffer(1, Math.round(c.sampleRate / 4), c.sampleRate);
  const h = hiss.getChannelData(0); for (let i = 0; i < h.length; i++) h[i] = Math.random() * 2 - 1;

  const musicBox = (f: number, at: number, g: number) => { note(c, mix, f, at, 2.6, 'sine', g, 0.004); note(c, mix, f * 2.76, at, 0.4, 'sine', g * 0.2, 0.002); };
  const sleighBell = (at: number, g: number) => {
    const s = c.createBufferSource(); const e = c.createGain(); s.buffer = hiss;
    // gain defaults to 1, and noise that starts a frame before the envelope's first event would click
    e.gain.value = 0;
    e.gain.setValueAtTime(0.0001, at); e.gain.linearRampToValueAtTime(g, at + 0.003); e.gain.exponentialRampToValueAtTime(0.0001, at + 0.12);
    s.connect(e).connect(air); s.start(at, Math.random() * 0.08); s.stop(at + 0.15);
  };

  let n = 0;
  const stopLoop = loop(c, (at) => {
    const bar = n % WALTZ.length, again = Math.floor(n / WALTZ.length) % 2 === 1; n++;
    const { chords, melody } = WALTZ[bar];
    chords.forEach(([bass, ...pad], k) => {
      const from = 4 * k, to = k + 1 < chords.length ? 4 : 6, t = at + from * EIGHTH, len = (to - from) * EIGHTH;
      note(c, warm, bass, t, len + 0.6, 'triangle', 0.16);
      pad.forEach((f) => note(c, warm, f, t, len + 0.9, 'triangle', 0.045, 0.25, len));
      // second time round the music box adds the waltz "pah-pah" on beats 2 and 3
      if (again) [2, 4].filter((e) => e >= from && e < to).forEach((e) => pad.forEach((f) => musicBox(f, at + e * EIGHTH, 0.03)));
    });
    melody.forEach((m) => musicBox(m.f, at + m.at * EIGHTH, 0.11));
    if (again || bar >= 16) [2, 4].forEach((e) => sleighBell(at + e * EIGHTH, 0.02));
    if (bar % 8 === 7) [0, 1, 2, 3].forEach((k) => sleighBell(at + 4 * EIGHTH + k * 0.07, 0.03 - k * 0.006));
    return 6 * EIGHTH;
  });
  return () => { stopLoop(); fade.gain.setTargetAtTime(0, c.currentTime, 0.08); setTimeout(() => fade.disconnect(), 1000); };
}


/* ---------- two more original pieces, 4/4, slow, with fireplace and snow ambience ---------- */

/** Bars of [chords, melody]; each bar must add up to `len` eighths (8 for 4/4, 6 for 3/4 and 6/8). */
function score(voicing: Record<string, string>, bars: string[][], len = 8) {
  return bars.map(([chords, tune]) => {
    let pos = 0;
    const melody = tune.split(' ').map((t) => { const [p, n] = t.split(':'); pos += +n; return { at: pos - +n, n: +n, f: p === '-' ? 0 : hz(p) }; });
    if (pos !== len) throw new Error(`bar "${tune}" lasts ${pos} eighths, not ${len}`);
    return { len, chords: chords.split(' ').map((c) => voicing[c].split(' ').map(hz)), melody: melody.filter((m) => m.f) };
  });
}

// "Snowy Night", F major, a music-box lullaby: original melody, AB form.
const SNOW_VOICING: Record<string, string> = {
  F: 'F2 A3 C4 F4', Dm7: 'D2 A3 C4 F4', Bbmaj7: 'Bb1 A3 D4 F4', C7sus: 'C2 Bb3 C4 F4', C7: 'C2 Bb3 E4 G4', Gm7: 'G2 Bb3 D4 F4', C: 'C2 G3 C4 E4',
};
export const SNOW_BPM = 58;
const SNOW = score(SNOW_VOICING, [
  ['F', 'C5:2 F5:2 A5:3 G5:1'], ['Dm7', 'F5:2 E5:2 D5:4'], ['Bbmaj7', 'D5:2 F5:2 Bb5:3 A5:1'], ['C7sus', 'G5:6 -:2'],
  ['F', 'C5:2 F5:2 A5:3 C6:1'], ['Gm7', 'Bb5:2 A5:2 G5:4'], ['Bbmaj7', 'F5:2 G5:2 A5:2 D5:2'], ['C', 'G5:2 E5:2 F5:4'],
  ['Bbmaj7', 'D6:3 C6:1 Bb5:4'], ['F', 'C6:3 A5:1 F5:4'], ['Gm7', 'Bb5:3 A5:1 G5:2 F5:2'], ['C7', 'E5:4 G5:4'],
  ['Dm7', 'A5:3 F5:1 D5:4'], ['Bbmaj7', 'F5:3 D5:1 Bb4:4'], ['Gm7 C7', 'G5:4 E5:4'], ['F', 'F5:8'],
]);

// "Fireside", C major, slow piano: broken chords in the left hand, a sparse original tune on top.
const FIRE_VOICING: Record<string, string> = {
  Cmaj7: 'C3 G3 B3 E4', Am7: 'A2 E3 G3 C4', Fmaj7: 'F2 C3 E3 A3', G6: 'G2 D3 E3 B3', Em7: 'E2 B2 D3 G3', Dm7: 'D3 A3 C4 F4', G7sus: 'G2 D3 F3 C4',
};
export const FIRE_BPM = 62;
const FIRE = score(FIRE_VOICING, [
  ['Cmaj7', 'G5:4 E5:2 D5:2'], ['Am7', 'C5:6 -:2'], ['Fmaj7', 'A5:4 G5:2 E5:2'], ['G6', 'D5:6 -:2'],
  ['Em7', 'G5:2 B5:2 A5:2 G5:2'], ['Am7', 'E5:6 -:2'], ['Dm7', 'F5:2 E5:2 D5:2 A5:2'], ['G7sus', 'G5:6 -:2'],
]);

/** Soft felt-piano tone: quick attack, a little second harmonic that fades first. */
const pianoNote = (c: AudioContext, out: AudioNode, f: number, at: number, g: number) => {
  note(c, out, f, at, 3.2, 'triangle', g, 0.006);
  note(c, out, f * 2, at, 0.9, 'sine', g * 0.25, 0.004);
};
const boxNote = (c: AudioContext, out: AudioNode, f: number, at: number, g: number) => {
  note(c, out, f, at, 2.8, 'sine', g, 0.004);
  note(c, out, f * 2.76, at, 0.45, 'sine', g * 0.18, 0.002);
};

/** Fire in a hearth: a low rumble and random crackles. */
function fireplace(c: AudioContext, out: AudioNode, level = 1): Stop {
  const g = c.createGain(); g.gain.value = level; g.connect(out);
  const rumble = noise(c, 'brown'); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
  const rg = c.createGain(); rg.gain.value = 0.35; rumble.connect(lp).connect(rg).connect(g); rumble.start();
  const burst = c.createBuffer(1, Math.round(c.sampleRate * 0.05), c.sampleRate);
  const d = burst.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.006));
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.7; bp.connect(g);
  const stop = loop(c, (at) => {
    const s = c.createBufferSource(); const e = c.createGain(); s.buffer = burst;
    e.gain.value = 0.04 + Math.random() * 0.16; s.playbackRate.value = 0.6 + Math.random() * 1.2;
    s.connect(e).connect(bp); s.start(at);
    return Math.random() < 0.2 ? 0.03 + Math.random() * 0.08 : 0.15 + Math.random() * 0.7;
  });
  return () => { stop(); rumble.stop(); g.disconnect(); };
}

/** Wind over snow: filtered noise that slowly swells and settles. */
function snowWind(c: AudioContext, out: AudioNode, level = 1): Stop {
  const src = noise(c, 'pink'); const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 550; bp.Q.value = 0.6;
  const g = c.createGain(); g.gain.value = 0.25 * level;
  const lfo = c.createOscillator(); lfo.frequency.value = 0.07; const depth = c.createGain(); depth.gain.value = 0.15 * level;
  lfo.connect(depth).connect(g.gain); src.connect(bp).connect(g).connect(out); src.start(); lfo.start();
  return () => { src.stop(); lfo.stop(); g.disconnect(); };
}

/** Plays a scored piece on a loop through a warm room, with an ambience bed underneath. */
function piece(bars: ReturnType<typeof score>, bpm: number, voice: 'box' | 'piano', bed: (c: AudioContext, out: AudioNode, level?: number) => Stop) {
  return (c: AudioContext, out: AudioNode): Stop => {
    const eighth = 60 / bpm / 2;
    const fade = c.createGain(); fade.connect(out);
    const mix = c.createGain(); mix.connect(fade);
    const room = c.createConvolver(); room.buffer = roomTail(c);
    const wet = c.createGain(); wet.gain.value = 0.35; mix.connect(room).connect(wet).connect(fade);
    const warm = c.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 1400; warm.connect(mix);
    const stopBed = bed(c, fade, 0.5);
    const play = voice === 'box' ? boxNote : pianoNote;
    let n = 0;
    const stopLoop = loop(c, (at) => {
      const { len: barLen, chords, melody } = bars[n % bars.length]; n++;
      chords.forEach(([bass, ...rest], k) => {
        const from = (barLen / chords.length) * k, len = (barLen / chords.length) * eighth, t = at + from * eighth;
        note(c, warm, bass, t, len + 0.8, 'triangle', 0.13);
        if (voice === 'piano') rest.forEach((f, j) => pianoNote(c, warm, f, t + j * eighth, 0.05));
        else rest.forEach((f) => note(c, warm, f, t, len + 1, 'sine', 0.035, 0.4, len));
      });
      melody.forEach((m) => play(c, mix, m.f, at + m.at * eighth, voice === 'box' ? 0.1 : 0.12));
      return barLen * eighth;
    });
    return () => { stopLoop(); stopBed(); fade.gain.setTargetAtTime(0, c.currentTime, 0.08); setTimeout(() => fade.disconnect(), 1000); };
  };
}


/* ---------- carols old enough to be public domain, and more original pieces ---------- */

// "Silent Night" (Franz Gruber, 1818), C major 6/8, arranged for music box.
const SILENT_VOICING: Record<string, string> = { C: 'C3 G3 C4 E4', G7: 'G2 F3 B3 D4', F: 'F2 A3 C4 F4' };
export const SILENT_BPM = 64;
const SILENT = score(SILENT_VOICING, [
  ['C', 'G5:1.5 A5:0.5 G5:1 E5:3'], ['C', 'G5:1.5 A5:0.5 G5:1 E5:3'], ['G7', 'D6:2 D6:1 B5:3'], ['C', 'C6:2 C6:1 G5:3'],
  ['F', 'A5:2 A5:1 C6:1.5 B5:0.5 A5:1'], ['C', 'G5:1.5 A5:0.5 G5:1 E5:3'], ['F', 'A5:2 A5:1 C6:1.5 B5:0.5 A5:1'], ['C', 'G5:1.5 A5:0.5 G5:1 E5:3'],
  ['G7', 'D6:2 D6:1 F6:1.5 D6:0.5 B5:1'], ['C', 'C6:3 E6:3'], ['C G7', 'C6:1.5 G5:0.5 E5:1 G5:1.5 F5:0.5 D5:1'], ['C', 'C5:6'],
], 6);

// "Greensleeves" (English folk tune, 16th century), A minor 6/8. The last eighth of a phrase is the next phrase's pickup.
const GREEN_VOICING: Record<string, string> = { Am: 'A2 E3 A3 C4', G: 'G2 D3 G3 B3', E: 'E2 B2 E3 G#3', C: 'C3 G3 C4 E4' };
export const GREEN_BPM = 60;
const GREEN_A = [['Am', 'C6:2 D6:1 E6:1.5 F6:0.5 E6:1'], ['G', 'D6:2 B5:1 G5:1.5 A5:0.5 B5:1']];
const GREEN = score(GREEN_VOICING, [
  ...GREEN_A, ['Am', 'C6:2 A5:1 A5:1.5 G#5:0.5 A5:1'], ['E', 'B5:2 G#5:1 E5:2 A5:1'],
  ...GREEN_A, ['Am E', 'C6:1.5 B5:0.5 A5:1 G#5:1.5 F#5:0.5 G#5:1'], ['Am', 'A5:5 -:1'],
  ['C', 'G6:3 G6:1.5 F#6:0.5 E6:1'], ['G', 'D6:2 B5:1 G5:1.5 A5:0.5 B5:1'], ['Am', 'C6:2 A5:1 A5:1.5 G#5:0.5 A5:1'], ['E', 'B5:2 G#5:1 E5:3'],
  ['C', 'G6:3 G6:1.5 F#6:0.5 E6:1'], ['G', 'D6:2 B5:1 G5:1.5 A5:0.5 B5:1'], ['Am E', 'C6:1.5 B5:0.5 A5:1 G#5:1.5 F#5:0.5 G#5:1'], ['Am', 'A5:5 A5:1'],
], 6);

// "Candlelight", G major 3/4, original: a rocking lullaby for the music box.
const CANDLE_VOICING: Record<string, string> = { G: 'G2 D3 G3 B3', Em: 'E2 B2 E3 G3', C: 'C3 G3 C4 E4', D: 'D2 A2 D3 F#3', Am: 'A2 E3 A3 C4', D7: 'D2 C3 F#3 A3' };
export const CANDLE_BPM = 60;
const CANDLE = score(CANDLE_VOICING, [
  ['G', 'B5:2 D6:2 B5:2'], ['Em', 'G5:4 B5:2'], ['C', 'E6:2 D6:2 C6:2'], ['D', 'A5:6'],
  ['G', 'B5:2 D6:2 G6:2'], ['Em', 'F#6:2 E6:2 B5:2'], ['Am D7', 'C6:2 B5:1 A5:1 F#5:2'], ['G', 'G5:6'],
  ['C', 'E6:3 D6:1 C6:2'], ['G', 'D6:3 B5:1 G5:2'], ['Am', 'C6:2 E6:2 C6:2'], ['D', 'A5:4 -:2'],
  ['C', 'G6:3 E6:1 C6:2'], ['G', 'B5:3 D6:1 G5:2'], ['Am D7', 'A5:2 C6:2 F#5:2'], ['G', 'G5:6'],
], 6);

// "North Star", E-flat major 4/4, original: long notes high on the music box over winter wind.
const STAR_VOICING: Record<string, string> = { Eb: 'Eb2 Bb2 Eb3 G3', Cm: 'C2 G2 C3 Eb3', Ab: 'Ab1 Eb2 Ab2 C3', Bb: 'Bb1 F2 Bb2 D3', Fm7: 'F2 C3 Eb3 Ab3', Bbsus: 'Bb1 F2 Bb2 Eb3' };
export const STAR_BPM = 56;
const STAR = score(STAR_VOICING, [
  ['Eb', 'G5:2 Bb5:2 Eb6:4'], ['Cm', 'D6:2 C6:2 G5:4'], ['Ab', 'Ab5:2 C6:2 Eb6:3 D6:1'], ['Bbsus Bb', 'D6:6 -:2'],
  ['Eb', 'Eb6:2 G6:2 F6:2 Eb6:2'], ['Cm', 'D6:3 C6:1 G5:4'], ['Fm7', 'Ab5:2 C6:2 Bb5:2 Ab5:2'], ['Bb', 'F5:6 -:2'],
  ['Ab', 'C6:4 Eb6:4'], ['Eb', 'Bb5:4 G5:4'], ['Fm7 Bb', 'Ab5:2 G5:2 F5:4'], ['Eb', 'Eb5:8'],
]);

/** Music-box notes picked at random from a pentatonic scale over slowly changing chords, so it never repeats. */
function flakes(c: AudioContext, out: AudioNode): Stop {
  const fade = c.createGain(); fade.connect(out);
  const room = c.createConvolver(); room.buffer = roomTail(c);
  const wet = c.createGain(); wet.gain.value = 0.45; room.connect(wet).connect(fade);
  const mix = c.createGain(); mix.connect(fade); mix.connect(room);
  const warm = c.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 900; warm.connect(mix);
  const scale = ['D5', 'E5', 'F#5', 'A5', 'B5', 'D6', 'E6', 'F#6'].map(hz);
  const pads = ['D3 A3 F#4', 'B2 F#3 D4', 'G2 D3 B3', 'A2 E3 C#4'].map((v) => v.split(' ').map(hz));
  const stopBed = snowWind(c, fade, 0.35);
  let k = 0;
  const stopPad = loop(c, (at) => { pads[k++ % pads.length].forEach((f) => note(c, warm, f, at, 14, 'sine', 0.04, 3, 9)); return 12; });
  const stopNotes = loop(c, (at) => {
    boxNote(c, mix, scale[Math.floor(Math.random() * scale.length)], at, 0.1 + Math.random() * 0.06);
    if (Math.random() < 0.25) boxNote(c, mix, scale[Math.floor(Math.random() * 4)], at + 0.18, 0.05);
    return 0.9 + Math.random() * 2.2;
  });
  return () => { stopPad(); stopNotes(); stopBed(); fade.gain.setTargetAtTime(0, c.currentTime, 0.08); setTimeout(() => fade.disconnect(), 1000); };
}

/** A binaural beat: one tone in each ear, `beat` Hz apart, under a soft drone and rain. Needs headphones. */
function binaural(beat: number, carrier: number) {
  return (c: AudioContext, out: AudioNode): Stop => {
    const fade = c.createGain(); fade.connect(out);
    const merge = c.createChannelMerger(2); const tg = c.createGain(); tg.gain.value = 0.09; merge.connect(tg).connect(fade);
    const tones = [carrier, carrier + beat].map((f, ch) => { const o = c.createOscillator(); o.frequency.value = f; o.connect(merge, 0, ch); o.start(); return o; });
    const rain = noise(c, 'pink'); const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5000; const rg = c.createGain(); rg.gain.value = 0.12;
    rain.connect(hp).connect(lp).connect(rg).connect(fade); rain.start();
    const warm = c.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 700; warm.connect(fade);
    const pads = ['A2 E3 C#4', 'F#2 C#3 A3', 'D3 A3 F#4', 'E2 B2 G#3'].map((v) => v.split(' ').map(hz));
    let k = 0;
    const stopPad = loop(c, (at) => { pads[k++ % pads.length].forEach((f) => note(c, warm, f, at, 18, 'sine', 0.035, 5, 11)); return 16; });
    return () => { stopPad(); tones.forEach((o) => o.stop()); rain.stop(); fade.gain.setTargetAtTime(0, c.currentTime, 0.08); setTimeout(() => fade.disconnect(), 1000); };
  };
}

/** A pad that swells for 5 seconds and settles for 5, with a soft bell at each in-breath: six breaths a minute. */
function breathe(c: AudioContext, out: AudioNode): Stop {
  const fade = c.createGain(); fade.connect(out);
  const room = c.createConvolver(); room.buffer = roomTail(c); const wet = c.createGain(); wet.gain.value = 0.4; room.connect(wet).connect(fade);
  const swell = c.createGain(); swell.gain.value = 0.0001; swell.connect(fade); swell.connect(room);
  const warm = c.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 800; warm.connect(swell);
  const drone = ['F2', 'C3', 'A3', 'E4'].map((n) => { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = hz(n); const g = c.createGain(); g.gain.value = 0.085; o.connect(g).connect(warm); o.start(); return o; });
  const stopBed = fireplace(c, fade, 0.25);
  const stop = loop(c, (at) => {
    swell.gain.setValueAtTime(0.25, at); swell.gain.linearRampToValueAtTime(1, at + 5); swell.gain.linearRampToValueAtTime(0.25, at + 10);
    boxNote(c, room, hz('C6'), at, 0.05);
    return 10;
  });
  return () => { stop(); stopBed(); drone.forEach((o) => o.stop()); fade.gain.setTargetAtTime(0, c.currentTime, 0.08); setTimeout(() => fade.disconnect(), 1000); };
}

export const FOCUS_EVENT = 'eb-focus-sound';
export const FOCUS_GAIN = 0.075; // Kept exported for compatibility & tests.

export type FocusPreset = 'off' | 'whisper' | 'soft' | 'cozy';
export const FOCUS_PRESETS: Record<FocusPreset, { label: string; vol: number }> = {
  off: { label: 'ปิด', vol: 0 },
  whisper: { label: 'เบามาก', vol: 0.25 },
  soft: { label: 'เบา', vol: 0.55 },
  cozy: { label: 'สบายๆ', vol: 0.85 },
};

export function focusPresetFor(music: boolean, track: TrackId, vol: number): FocusPreset {
  if (!music || track !== 'focus' || vol <= 0) return 'off';
  if (vol <= 0.35) return 'whisper';
  if (vol <= 0.7) return 'soft';
  return 'cozy';
}

export function focusPresetSettings(preset: FocusPreset): { music: boolean; musicTrack: TrackId; musicVol?: number } {
  if (preset === 'off') return { music: false, musicTrack: 'focus' };
  return { music: true, musicTrack: 'focus', musicVol: FOCUS_PRESETS[preset].vol };
}

function localFocusUrl() {
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  return (base.endsWith('/') ? base : base + '/') + 'audio/focus-freq.mp3';
}

// Perceptual calibration for the -20 LUFS normalized local focus-freq.mp3:
// `master` applies volume * 0.5, so boosting the track node to 0.42 yields:
// - whisper (vol 0.25): ~0.052 linear (~-25.6 dB) — subtle, genuinely audible focus floor
// - default (vol 0.40): ~0.084 linear (~-21.5 dB) — cozy soft undertone
// - soft    (vol 0.55): ~0.115 linear (~-18.8 dB)
// - cozy    (vol 0.85): ~0.178 linear (~-15.0 dB)
const LOCAL_FOCUS_TRIM = 0.42;
let decodedFocus: AudioBuffer | null = null;

function quietStream(c: AudioContext, out: AudioNode): Stop {
  const proxy = (import.meta as { env?: { VITE_NOTION_PROXY?: string } }).env?.VITE_NOTION_PROXY?.replace(/\/$/, '');
  const localUrl = localFocusUrl();
  let disposed = false;
  let audioEl: HTMLAudioElement | null = null;
  let mediaSrc: MediaElementAudioSourceNode | null = null;
  let bufferSrc: AudioBufferSourceNode | null = null;
  const fade = c.createGain();
  fade.gain.setValueAtTime(0.0001, c.currentTime);
  fade.connect(out);

  const fail = () => { if (!disposed) dispatchEvent(new Event(FOCUS_EVENT)); };
  const fadeIn = (target: number) => {
    if (disposed) return;
    const now = c.currentTime;
    fade.gain.cancelScheduledValues(now);
    fade.gain.setValueAtTime(Math.max(0.0001, fade.gain.value), now);
    fade.gain.linearRampToValueAtTime(target, now + 1.2);
  };

  const startBuffer = (buf: AudioBuffer) => {
    if (disposed) return;
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(fade);
    bufferSrc = src;
    const kick = () => {
      if (disposed) return;
      c.resume().catch(() => {});
    };
    try {
      src.start(0);
      fadeIn(LOCAL_FOCUS_TRIM);
      kick();
    } catch {
      startElement(localUrl, LOCAL_FOCUS_TRIM, true);
    }
  };

  const startElement = (url: string, targetGain: number, allowRemoteFallback: boolean) => {
    if (disposed) return;
    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';
    audio.loop = true;
    audioEl = audio;
    try {
      mediaSrc = c.createMediaElementSource(audio);
      mediaSrc.connect(fade);
    } catch {
      // Fallback: play element directly at calibrated volume if MediaElementSource fails.
      audio.volume = Math.min(1, Math.max(0.02, volume * 0.25));
    }
    audio.src = url;
    const start = () => {
      if (disposed) return;
      c.resume().catch(() => {});
      audio.play().then(() => {
        fadeIn(targetGain);
      }).catch(e => {
        if (disposed) return;
        if (e.name === 'NotAllowedError') window.addEventListener('click', start, { once: true });
        else if (allowRemoteFallback && proxy) {
          audio.onerror = null;
          audio.pause();
          mediaSrc?.disconnect(); mediaSrc = null;
          startElement(proxy + '/focus', FOCUS_GAIN * 2.2, false);
        } else fail();
      });
    };
    audio.onerror = () => {
      if (disposed) return;
      if (allowRemoteFallback && proxy) {
        audio.onerror = null;
        audio.pause();
        mediaSrc?.disconnect(); mediaSrc = null;
        startElement(proxy + '/focus', FOCUS_GAIN * 2.2, false);
      } else fail();
    };
    start();
  };

  // Prefer gapless Web Audio decoded buffer of the bundled local MP3 (zero 502s, works offline, zero loop gap).
  if (decodedFocus) {
    startBuffer(decodedFocus);
  } else if (typeof fetch === 'function' && typeof c.decodeAudioData === 'function') {
    fetch(localUrl)
      .then(r => { if (!r.ok) throw new Error('local-missing'); return r.arrayBuffer(); })
      .then(ab => c.decodeAudioData(ab))
      .then(buf => {
        decodedFocus = buf;
        startBuffer(buf);
      })
      .catch(() => {
        if (disposed) return;
        if (proxy) startElement(proxy + '/focus', FOCUS_GAIN * 2.2, false);
        else startElement(localUrl, LOCAL_FOCUS_TRIM, false);
      });
  } else {
    startElement(localUrl, LOCAL_FOCUS_TRIM, true);
  }

  return () => {
    disposed = true;
    try {
      const now = c.currentTime;
      fade.gain.cancelScheduledValues(now);
      fade.gain.setTargetAtTime(0.0001, now, 0.08);
    } catch {}
    if (bufferSrc) {
      const s = bufferSrc; bufferSrc = null;
      setTimeout(() => { try { s.stop(); s.disconnect(); } catch {} }, 350);
    }
    if (audioEl) {
      const a = audioEl; audioEl = null;
      a.onerror = null; a.pause(); a.removeAttribute('src'); a.load();
    }
    setTimeout(() => {
      try { mediaSrc?.disconnect(); fade.disconnect(); } catch {}
    }, 400);
  };
}

export const CAMP_MUSIC = ['trail', 'cafe', 'sky'] as const;
type CampTrack = (typeof CAMP_MUSIC)[number];

function campTrack(id: CampTrack) {
  return (c: AudioContext, out: AudioNode): Stop => {
    // A single decoded loop avoids range requests and tiny gaps on every repeat.
    const controller = new AbortController();
    const song = c.createBufferSource();
    const gain = c.createGain();
    gain.gain.value = 0;
    const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
    const timeout = window.setTimeout(() => controller.abort(), 20000);
    let closed = false;
    void (async () => {
      try {
        const res = await fetch(base + 'camp/' + id + '.mp3', { signal:controller.signal });
        if (!res.ok) throw new Error('missing track');
        const buffer = await c.decodeAudioData(await res.arrayBuffer());
        if (closed) return;
        song.buffer = buffer;
        song.loop = true;
        song.connect(gain).connect(out);
        gain.gain.setTargetAtTime(0.72, c.currentTime, 0.25);
        song.start();
      } catch {
        if (!closed) dispatchEvent(new Event(FOCUS_EVENT));
      } finally { window.clearTimeout(timeout); }
    })();
    return () => {
      closed = true;
      controller.abort();
      window.clearTimeout(timeout);
      if (song.buffer) {
        gain.gain.setTargetAtTime(0, c.currentTime, 0.045);
        song.stop(c.currentTime + 0.24);
      }
      window.setTimeout(() => { song.disconnect(); gain.disconnect(); }, 300);
    };
  };
}

export const TRACKS: Record<TrackId, Track> = {
  trail: {
    name_th: 'Morning Trail',
    note_th: 'มาริมบาจังหวะสนุกสำหรับเกมฝึกฟัง แต่งใหม่ให้โฟกัสกับประโยคสั้น ๆ',
    start: campTrack('trail'),
  },
  cafe: {
    name_th: 'Denali Café',
    note_th: 'กีตาร์และเปียโนไฟฟ้าจังหวะเบา แต่งใหม่ให้ผ่อนคลายระหว่างซ้อมบทสนทนา',
    start: campTrack('cafe'),
  },
  sky: {
    name_th: 'Northern Lights',
    note_th: 'เปียโนช้า ๆ แต่งใหม่สำหรับช่วงอ่านหนังสืออย่างสงบ',
    start: campTrack('sky'),
  },
  focus: {
    name_th: '🎧 Denali · เสียงความถี่เบามาก',
    note_th: 'เสียงพื้นหลังความถี่เบามาก เล่นได้ทันทีแบบออฟไลน์ วนลูปนุ่มนวล และลดเสียงอัตโนมัติเมื่อฟังเสียงอ่านหรือเปิดไมค์ ช่วยให้โฟกัส',
    start: quietStream,
  },
  xmas: {
    name_th: '🎄 วอลซ์กล่องดนตรี',
    note_th: 'กล่องดนตรีกับกระดิ่งเบา ๆ จังหวะช้า แต่งใหม่สำหรับแอปนี้ ไม่มีเนื้อร้อง ช่วยให้ผ่อนคลาย',
    start: waltz, bpm: WALTZ_BPM,
  },
  snow: {
    name_th: '❄️ คืนหิมะตก',
    note_th: 'กล่องดนตรีช้า ๆ กับเสียงลมหิมะ แต่งใหม่สำหรับแอปนี้ ช่วยให้ใจสงบตอนอ่าน',
    start: piece(SNOW, SNOW_BPM, 'box', snowWind), bpm: SNOW_BPM,
  },
  fireside: {
    name_th: '🔥 เปียโนข้างเตาผิง',
    note_th: 'เปียโนนุ่ม ๆ กับเสียงไฟแตกเปาะแปะ แต่งใหม่สำหรับแอปนี้ ช่วยให้โฟกัส',
    start: piece(FIRE, FIRE_BPM, 'piano', fireplace), bpm: FIRE_BPM,
  },
  hearth: {
    name_th: '🪵 เตาผิงกับลมหิมะ',
    note_th: 'เสียงไฟในเตากับลมหนาว ไม่มีดนตรี ช่วยกลบเสียงรอบตัว',
    start: (c, out) => { const a = fireplace(c, out, 0.9), b = snowWind(c, out, 0.7); return () => { a(); b(); }; },
  },
  silent: {
    name_th: '🕯️ Silent Night กล่องดนตรี',
    note_th: 'เพลงคริสต์มาสปี 1818 ที่เป็นสาธารณสมบัติแล้ว เรียบเรียงใหม่เป็นกล่องดนตรีกับลมหิมะ ช่วยให้ผ่อนคลาย',
    start: piece(SILENT, SILENT_BPM, 'box', snowWind), bpm: SILENT_BPM,
  },
  green: {
    name_th: '🌲 Greensleeves กล่องดนตรี',
    note_th: 'ทำนองพื้นบ้านอังกฤษเก่าที่ใช้ในเพลงคริสต์มาส เรียบเรียงใหม่ช้า ๆ ข้างเตาผิง ช่วยให้ใจสงบ',
    start: piece(GREEN, GREEN_BPM, 'box', fireplace), bpm: GREEN_BPM,
  },
  candle: {
    name_th: '🕯️ แสงเทียน',
    note_th: 'เพลงกล่อมจังหวะโยกเบา ๆ แต่งใหม่สำหรับแอปนี้ ช่วยให้ผ่อนคลาย',
    start: piece(CANDLE, CANDLE_BPM, 'box', fireplace), bpm: CANDLE_BPM,
  },
  star: {
    name_th: '⭐ ดาวเหนือ',
    note_th: 'กล่องดนตรีเสียงสูงโน้ตยาวกับลมหนาว แต่งใหม่สำหรับแอปนี้ ช่วยให้ใจสงบ',
    start: piece(STAR, STAR_BPM, 'box', snowWind), bpm: STAR_BPM,
  },
  flakes: {
    name_th: '❄️ เกล็ดหิมะ (ไม่ซ้ำ)',
    note_th: 'กล่องดนตรีสุ่มโน้ตทีละตัวจากบันไดเสียงห้าโน้ต ฟังได้ยาวไม่วนซ้ำ ช่วยให้โฟกัส',
    start: flakes,
  },
  alpha: {
    name_th: '🎧 คลื่น 10 Hz (alpha)',
    note_th: 'เสียงหูซ้ายกับหูขวาต่างกัน 10 Hz ต้องใส่หูฟัง มีเสียงฝนเบา ๆ ข้างใต้ ใช้ตอนอ่านให้ผ่อนคลาย',
    start: binaural(10, 200),
  },
  theta: {
    name_th: '🎧 คลื่น 6 Hz (theta)',
    note_th: 'เสียงหูซ้ายกับหูขวาต่างกัน 6 Hz ต้องใส่หูฟัง ช้ากว่าแบบ alpha เหมาะตอนพักระหว่างบท ช่วยให้ผ่อนคลาย',
    start: binaural(6, 180),
  },
  breathe: {
    name_th: '🌬️ หายใจช้า นาทีละ 6 ครั้ง',
    note_th: 'เสียงค่อย ๆ ดังขึ้น 5 วินาทีให้หายใจเข้า แล้วเบาลง 5 วินาทีให้หายใจออก กระดิ่งบอกจังหวะ ช่วยให้ใจสงบก่อนสอบ',
    start: breathe,
  },
};

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let stopCurrent: Stop | null = null;
let volume = 0.4;
let ducked = false;
let speechDucked = false;
let narrating = false;
let videoActive = false;
let hidden = false;
let speechWatch: number | undefined;
let speechReleaseTimer: number | undefined;

// Perceptual curve, voice priority and full mic mute.
const level = () => {
  if (ducked || videoActive || hidden) return 0;
  const base = Math.pow(Math.max(0, Math.min(1, volume)), 1.15) * 0.5;
  return speechDucked || narrating ? base * 0.24 : base;
};

function apply(tau = 0.18) {
  if (ctx && master) master.gain.setTargetAtTime(level(), ctx.currentTime, tau);
}

function updateVisibility() {
  hidden = document.hidden;
  apply(hidden ? 0.01 : 0.22);
}

function updateSpeechWatch(active: boolean) {
  if (typeof window === 'undefined') return;
  if (!active) {
    if (speechWatch) { window.clearInterval(speechWatch); speechWatch = undefined; }
    if (speechReleaseTimer) { window.clearTimeout(speechReleaseTimer); speechReleaseTimer = undefined; }
    document.removeEventListener('visibilitychange', updateVisibility);
    speechDucked = videoActive = false;
    return;
  }
  if (speechWatch) return;
  document.addEventListener('visibilitychange', updateVisibility);
  updateVisibility();
  speechWatch = window.setInterval(() => {
    // Stay quiet during the video and while the learner repeats a line aloud.
    const video = !!document.querySelector('iframe[src*="youtube"], .clip-tools[data-speaking=true]')
      || [...document.querySelectorAll('video,audio')].some(el => el instanceof HTMLMediaElement && !el.paused && !el.muted);
    if (video !== videoActive) { videoActive = video; apply(video ? 0.02 : 0.25); }
    const speaking = (typeof document !== 'undefined' && !!document.querySelector('.eb-play[aria-pressed="true"]'))
      || ('speechSynthesis' in window && window.speechSynthesis.speaking);
    if (speaking) {
      if (speechReleaseTimer) { window.clearTimeout(speechReleaseTimer); speechReleaseTimer = undefined; }
      if (!speechDucked) { speechDucked = true; apply(0.12); }
    } else if (speechDucked && !speechReleaseTimer) {
      speechReleaseTimer = window.setTimeout(() => {
        speechReleaseTimer = undefined;
        speechDucked = false;
        apply(0.28);
      }, 400);
    }
  }, 220);
}

/** Start a track, or stop when `track` is null. Safe to call repeatedly. */
export function playMusic(track: TrackId | null, vol = volume) {
  volume = vol;
  stopCurrent?.(); stopCurrent = null;
  if (!track) { updateSpeechWatch(false); return; }
  if (typeof AudioContext === 'undefined') { queueMicrotask(() => dispatchEvent(new Event(FOCUS_EVENT))); return; }
  ctx ??= new AudioContext();
  if (!master) { master = ctx.createGain(); master.gain.value = level(); master.connect(ctx.destination); }
  apply();
  try { stopCurrent = TRACKS[track].start(ctx, master); updateSpeechWatch(true); }
  catch { updateSpeechWatch(false); queueMicrotask(() => dispatchEvent(new Event(FOCUS_EVENT))); }
  // browsers keep audio suspended until the first tap
  if (ctx.state === 'suspended') { ctx.resume().catch(() => {}); addEventListener('pointerdown', () => ctx?.resume(), { once: true }); }
}

export function setMusicVolume(v: number) { volume = v; apply(); }

/** Silence the music while the microphone is recording so it never leaks into the transcript. */
export function duckMusic(on: boolean) { ducked = on; apply(on ? 0.006 : 0.20); }

/** Softly duck music while narration or TTS speaks. */
export function duckForSpeech(on: boolean) { narrating = on; apply(on ? 0.035 : 0.28); }
