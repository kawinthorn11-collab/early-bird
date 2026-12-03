// Focus sound, synthesized in the browser so it works offline and costs nothing.
// Every track is wordless on purpose: lyrics are what interferes with reading (Vasilev et al. 2018 meta-regression).

export type TrackId = 'xmas' | 'snow' | 'fireside' | 'hearth' | 'calm' | 'piano' | 'rain' | 'pink' | 'brown' | 'alpha' | 'theta';
type Stop = () => void;
/** `xmas`: part of the Christmas set; `bpm`: quarter notes per minute for the composed pieces; `headphones`: only works through headphones. */
type Track = { name_th: string; note_th: string; start: (c: AudioContext, out: AudioNode) => Stop; xmas?: boolean; bpm?: number; headphones?: boolean };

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

function noiseTrack(color: 'pink' | 'brown', gain: number, shape?: (c: AudioContext, src: AudioNode) => AudioNode) {
  return (c: AudioContext, out: AudioNode): Stop => {
    const src = noise(c, color); const g = c.createGain(); g.gain.value = gain;
    (shape ? shape(c, src) : src).connect(g).connect(out);
    src.start();
    return () => { src.stop(); g.disconnect(); };
  };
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

/** Bars of [chords, melody]; each bar must add up to 8 eighths. */
function score(voicing: Record<string, string>, bars: string[][]) {
  return bars.map(([chords, tune]) => {
    let pos = 0;
    const melody = tune.split(' ').map((t) => { const [p, n] = t.split(':'); pos += +n; return { at: pos - +n, n: +n, f: p === '-' ? 0 : hz(p) }; });
    if (pos !== 8) throw new Error(`bar "${tune}" lasts ${pos} eighths, not 8`);
    return { chords: chords.split(' ').map((c) => voicing[c].split(' ').map(hz)), melody: melody.filter((m) => m.f) };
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
      const { chords, melody } = bars[n % bars.length]; n++;
      chords.forEach(([bass, ...rest], k) => {
        const from = (8 / chords.length) * k, len = (8 / chords.length) * eighth, t = at + from * eighth;
        note(c, warm, bass, t, len + 0.8, 'triangle', 0.13);
        if (voice === 'piano') rest.forEach((f, j) => pianoNote(c, warm, f, t + j * eighth, 0.05));
        else rest.forEach((f) => note(c, warm, f, t, len + 1, 'sine', 0.035, 0.4, len));
      });
      melody.forEach((m) => play(c, mix, m.f, at + m.at * eighth, voice === 'box' ? 0.1 : 0.12));
      return 8 * eighth;
    });
    return () => { stopLoop(); stopBed(); fade.gain.setTargetAtTime(0, c.currentTime, 0.08); setTimeout(() => fade.disconnect(), 1000); };
  };
}

function binaural(beat: number, base = 200) {
  return (c: AudioContext, out: AudioNode): Stop => {
    const g = c.createGain(); g.gain.value = 0.12; g.connect(out);
    const os = ([[base, -1], [base + beat, 1]] as const).map(([f, pan]) => {
      const o = c.createOscillator(); o.frequency.value = f;
      const p = c.createStereoPanner(); p.pan.value = pan;
      o.connect(p).connect(g); o.start(); return o;
    });
    return () => { os.forEach((o) => o.stop()); g.disconnect(); };
  };
}

const CHORDS = [[130.8, 164.8, 196], [110, 130.8, 164.8], [87.3, 110, 130.8], [98, 123.5, 146.8]];
const PENTA = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];

export const TRACKS: Record<TrackId, Track> = {
  xmas: {
    name_th: '🎄 วอลซ์กล่องดนตรี',
    note_th: 'กล่องดนตรีกับกระดิ่งเบา ๆ จังหวะช้า แต่งใหม่สำหรับแอปนี้ ไม่มีเนื้อร้อง ช่วยให้ผ่อนคลาย',
    start: waltz, xmas: true, bpm: WALTZ_BPM,
  },
  snow: {
    name_th: '❄️ คืนหิมะตก',
    note_th: 'กล่องดนตรีช้า ๆ กับเสียงลมหิมะ แต่งใหม่สำหรับแอปนี้ ช่วยให้ใจสงบตอนอ่าน',
    start: piece(SNOW, SNOW_BPM, 'box', snowWind), xmas: true, bpm: SNOW_BPM,
  },
  fireside: {
    name_th: '🔥 เปียโนข้างเตาผิง',
    note_th: 'เปียโนนุ่ม ๆ กับเสียงไฟแตกเปาะแปะ แต่งใหม่สำหรับแอปนี้ ช่วยให้โฟกัส',
    start: piece(FIRE, FIRE_BPM, 'piano', fireplace), xmas: true, bpm: FIRE_BPM,
  },
  hearth: {
    name_th: '🪵 เตาผิงกับลมหิมะ',
    note_th: 'เสียงไฟในเตากับลมหนาว ไม่มีดนตรี ช่วยกลบเสียงรอบตัว',
    start: (c, out) => { const a = fireplace(c, out, 0.9), b = snowWind(c, out, 0.7); return () => { a(); b(); }; }, xmas: true,
  },
  calm: {
    name_th: 'คอร์ดช้า ผ่อนคลาย',
    note_th: 'คอร์ดยาว ๆ จังหวะช้า ไม่มีเนื้อร้อง ช่วยให้ผ่อนคลายตอนอ่านและทำโจทย์',
    start: (c, out) => { let i = 0; return loop(c, (at) => { CHORDS[i++ % CHORDS.length].forEach((f, k) => note(c, out, f, at + k * 0.03, 4.4, 'sine', 0.16, 0.9)); return 4; }); },
  },
  piano: {
    name_th: 'เปียโนเบา ๆ',
    note_th: 'โน้ตเปียโนห่าง ๆ ไม่มีทำนองให้ร้องตาม ช่วยให้โฟกัส',
    start: (c, out) => {
      let beat = 0;
      return loop(c, (at) => {
        if (beat++ % 6 === 0) note(c, out, PENTA[beat % 3] / 4, at, 5, 'sine', 0.22, 0.4);
        const f = PENTA[Math.floor(Math.random() * PENTA.length)];
        note(c, out, f, at, 2.6, 'triangle', 0.13);
        note(c, out, f * 2, at, 1.2, 'sine', 0.03);
        return 0.7 + Math.random() * 1.1;
      });
    },
  },
  rain: {
    name_th: 'เสียงฝน',
    note_th: 'เสียงฝนสม่ำเสมอ ช่วยกลบเสียงรบกวนรอบตัว',
    start: noiseTrack('pink', 0.55, (c, src) => {
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;
      return src.connect(hp).connect(lp);
    }),
  },
  pink: {
    name_th: 'Pink noise',
    note_th: 'เสียงซ่าสม่ำเสมอ ช่วยกลบเสียงรอบตัวให้โฟกัสง่ายขึ้น ลองแล้วไม่ชอบก็ปิดได้',
    start: noiseTrack('pink', 0.5),
  },
  brown: {
    name_th: 'Brown noise',
    note_th: 'เสียงทุ้มคล้ายน้ำตกไกล ๆ ช่วยให้ผ่อนคลาย',
    start: noiseTrack('brown', 0.5),
  },
  alpha: {
    name_th: '🎧 Binaural 10 Hz',
    note_th: 'หูซ้ายและขวาได้ยินเสียงต่างกันเล็กน้อย บางคนรู้สึกว่าช่วยโฟกัส ต้องใส่หูฟังเท่านั้น',
    start: binaural(10), headphones: true,
  },
  theta: {
    name_th: '🎧 Binaural 6 Hz',
    note_th: 'โทนต่ำและช้ากว่า บางคนใช้ตอนพักสายตา ช่วยให้ผ่อนคลาย ต้องใส่หูฟังเท่านั้น',
    start: binaural(6), headphones: true,
  },
};

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let stopCurrent: Stop | null = null;
let volume = 0.4;
let ducked = false;

const level = () => (ducked ? 0 : volume * 0.5);

function apply() {
  if (ctx && master) master.gain.setTargetAtTime(level(), ctx.currentTime, 0.15);
}

/** Start a track, or stop when `track` is null. Safe to call repeatedly. */
export function playMusic(track: TrackId | null, vol = volume) {
  volume = vol;
  stopCurrent?.(); stopCurrent = null;
  if (!track) return;
  ctx ??= new AudioContext();
  if (!master) { master = ctx.createGain(); master.gain.value = level(); master.connect(ctx.destination); }
  apply();
  stopCurrent = TRACKS[track].start(ctx, master);
  // browsers keep audio suspended until the first tap
  if (ctx.state === 'suspended') addEventListener('pointerdown', () => ctx?.resume(), { once: true });
}

export function setMusicVolume(v: number) { volume = v; apply(); }

/** Silence the music while the microphone is recording so it never leaks into the transcript. */
export function duckMusic(on: boolean) { ducked = on; apply(); }
