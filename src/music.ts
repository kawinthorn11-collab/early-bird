// Focus sound, synthesized in the browser so it works offline and costs nothing.
// Every track is wordless on purpose: lyrics are what interferes with reading (Vasilev et al. 2018 meta-regression).

export type TrackId = 'xmas' | 'calm' | 'piano' | 'rain' | 'pink' | 'brown' | 'alpha';
type Stop = () => void;
type Track = { name_th: string; note_th: string; start: (c: AudioContext, out: AudioNode) => Stop };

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
const EIGHTH = 60 / 84 / 2;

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

const CHORDS = [[130.8, 164.8, 196], [110, 130.8, 164.8], [87.3, 110, 130.8], [98, 123.5, 146.8]];
const PENTA = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];

export const TRACKS: Record<TrackId, Track> = {
  xmas: {
    name_th: 'เพลงคริสต์มาส',
    note_th: 'วอลซ์กล่องดนตรีจังหวะช้า มีเสียงกระดิ่งเบา ๆ ทำนองแต่งใหม่สำหรับแอปนี้ ไม่มีเนื้อร้อง',
    start: waltz,
  },
  calm: {
    name_th: 'คอร์ดช้า ผ่อนคลาย',
    note_th: 'คอร์ดยาว ๆ จังหวะช้า ไม่มีเนื้อร้อง เหมาะกับการอ่านและทำโจทย์',
    start: (c, out) => { let i = 0; return loop(c, (at) => { CHORDS[i++ % CHORDS.length].forEach((f, k) => note(c, out, f, at + k * 0.03, 4.4, 'sine', 0.16, 0.9)); return 4; }); },
  },
  piano: {
    name_th: 'เปียโนเบา ๆ',
    note_th: 'โน้ตเปียโนห่าง ๆ แบบสุ่ม ไม่มีทำนองให้ร้องตาม จึงไม่ดึงความสนใจ',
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
    note_th: 'เสียงธรรมชาติสม่ำเสมอ ช่วยกลบเสียงรบกวนรอบตัว',
    start: noiseTrack('pink', 0.55, (c, src) => {
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;
      return src.connect(hp).connect(lp);
    }),
  },
  pink: {
    name_th: 'Pink noise',
    note_th: 'งานวิจัยพบว่าช่วยคนที่มีอาการสมาธิสั้นได้เล็กน้อย แต่ไม่ช่วยคนทั่วไป ลองแล้วไม่ชอบก็ปิดได้',
    start: noiseTrack('pink', 0.5),
  },
  brown: {
    name_th: 'Brown noise',
    note_th: 'เสียงทุ้มคล้ายน้ำตกไกล ๆ หลายคนชอบ แต่ยังไม่มีงานวิจัยยืนยันผล',
    start: noiseTrack('brown', 0.5),
  },
  alpha: {
    name_th: 'Binaural 10 Hz (ต้องใส่หูฟัง)',
    note_th: 'หูซ้ายขวาได้ยินความถี่ต่างกัน 10 Hz งานวิจัยยังขัดแย้งกัน ถ้าจะลอง ให้ฟังก่อนเริ่มเรียนสัก 5 นาที',
    start: (c, out) => {
      const g = c.createGain(); g.gain.value = 0.12; g.connect(out);
      const os = ([[200, -1], [210, 1]] as const).map(([f, pan]) => {
        const o = c.createOscillator(); o.frequency.value = f;
        const p = c.createStereoPanner(); p.pan.value = pan;
        o.connect(p).connect(g); o.start(); return o;
      });
      return () => { os.forEach((o) => o.stop()); g.disconnect(); };
    },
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
