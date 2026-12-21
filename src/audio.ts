// Voice playback: pre-generated ElevenLabs files when present, Web Speech otherwise. SFX are synthesized (no files). Background music lives in music.ts.
/** Only the local dev server has /api (Whisper, 9Router, subtitles). The GitHub Pages build is static. */
export const HAS_SERVER = import.meta.env.DEV;
const PROXY = (import.meta.env.VITE_NOTION_PROXY as string | undefined)?.replace(/\/$/, '');
/** Mr.Pete: the dev server locally, otherwise the Cloudflare Worker, which reaches 9Router on the owner's Mac. */
export const TUTOR_API = HAS_SERVER ? '/api/tutor' : PROXY ? `${PROXY}/tutor` : '';
/** Mr.Pete's voice (text → speech) and ears (speech → text). Off: the ElevenLabs quota is used up and the owner chose
 * not to use voice. Put back `HAS_SERVER ? '/api/tutor-voice' : ''` (and '/api/tutor-hear') to bring talk mode back on the dev server. */
export const TUTOR_VOICE: string = '';
export const TUTOR_HEAR: string = '';
export const asset = (p: string) => `${import.meta.env.BASE_URL}${p}`;

/** guide/ake speak Thai; the rest are English voices (see VOICES in scripts/generate-audio.mjs). */
export type Voice = 'guide' | 'ake' | 'kind' | 'strict' | 'asian' | 'reader' | 'will' | 'jess' | 'charlie' | 'lily' | 'george' | 'liam' | 'chris' | 'eric' | 'brian';

/** djb2 hash — must match scripts/lib.mjs so the generator and the app agree on file names. */
export function audioKey(voice: string, text: string, slow = false) {
  const s = `${voice}|${text.trim()}${slow ? '|slow' : ''}`;
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

let manifest: Promise<Record<string, string>> | undefined;
// The portable classroom opens with file://, so it supplies its own local file list.
export function classroomAudio(files: Record<string,string>) {
  manifest = Promise.resolve(files);
}

const loadManifest = () => manifest ??= fetch(asset('audio/manifest.json'))
  .then(r => { if (!r.ok) throw new Error(); return r.json() as Promise<Record<string, string>>; })
  .catch(() => { manifest = undefined; return {} as Record<string, string>; });

// One shared element for every clip: iOS Safari lets an element play without a fresh tap only after a tap has started it once.
const player = typeof Audio === 'undefined' ? null : new Audio();
const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';
let unlocked = false;
export function unlockAudio() {
  if (!player || unlocked) return;
  unlocked = true;
  player.src = SILENT;
  player.play().catch(() => { unlocked = false; });
}
if (typeof window !== 'undefined') for (const ev of ['click', 'touchend']) addEventListener(ev, unlockAudio, { capture: true });

let current: HTMLAudioElement | null = null;
let audioEpoch = 0;
let releaseAudio: (() => void) | null = null;
export function stopAll() {
  audioEpoch++; releaseAudio?.(); releaseAudio = null;
  current?.pause(); current = null;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

/** Play an audio blob on the shared (iOS-unlocked) element. Resolves when it ends or is stopped. */
export function playBlob(b: Blob): Promise<void> {
  stopAll();
  if (!player) return Promise.resolve();
  const a = player, url = URL.createObjectURL(b);
  a.onended = a.onerror = a.onloadedmetadata = null;
  a.src = url; a.defaultPlaybackRate = a.playbackRate = 1;
  current = a;
  return new Promise((res) => {
    const done = () => { URL.revokeObjectURL(url); a.onpause = null; res(); };
    a.onended = a.onerror = a.onpause = done;
    a.play().catch(done);
  });
}

export async function hasFile(voice: Voice, text: string, slow = false) {
  return !!(await loadManifest())[audioKey(voice, text, slow)];
}

/** Speak text. Resolves when playback ends. */
/** `alt`: another voice whose recorded file may be used when `voice` has none (before falling back to the browser voice). */
type SpeakOpts = { src?: string; onProgress?: (seconds:number|null)=>void; slow?: boolean; lang?: 'en' | 'th'; rate?: number; onStart?: (seconds: number) => void; alt?: Voice };
export async function speak(text: string, voice: Voice = 'reader', opts: SpeakOpts = {}): Promise<void> {
  stopAll();
  const epoch = audioEpoch;
  if (opts.src && player?.canPlayType(opts.src.endsWith('.mp3') ? 'audio/mpeg' : 'audio/webm; codecs="opus"')) {
    const a = player;
    current = a;
    a.onpause = a.onended = a.onerror = a.onloadedmetadata = null;
    a.src = asset(opts.src);
    a.defaultPlaybackRate = a.playbackRate = opts.slow ? 0.76 : 1;
    let frame = 0;
    const tick = () => {
      if (epoch !== audioEpoch || !opts.onProgress) return;
      opts.onProgress(a.currentTime);
      frame = requestAnimationFrame(tick);
    };
    a.onplaying = () => {
      opts.onStart?.(a.duration / a.playbackRate);
      if (opts.onProgress && !frame) tick();
    };
    const played = await new Promise<boolean>(resolve => {
      const done = (ok: boolean) => {
        if (releaseAudio !== cancelled) return;
        releaseAudio = null;
        a.onplaying = a.onended = a.onerror = null;
        if (frame) cancelAnimationFrame(frame);
        opts.onProgress?.(null);
        resolve(ok);
      };
      const cancelled = () => done(true);
      releaseAudio = cancelled;
      a.onended = () => done(true);
      a.onerror = () => done(false);
      a.play().catch(() => done(false));
    });
    if (played || epoch !== audioEpoch) return;
  }
  const m = await loadManifest();
  if (epoch !== audioEpoch) return;
  const has = (v: Voice) => m[audioKey(v, text, opts.slow)] ?? (opts.slow ? m[audioKey(v, text)] : undefined);
  if (!has(voice) && opts.alt && has(opts.alt)) voice = opts.alt;
  const file = has(voice);
  if (file && player) {
    const a = player;
    const rate = (opts.slow && !m[audioKey(voice, text, true)] ? 0.75 : 1) * (opts.rate ?? 1);
    a.onended = a.onerror = null;
    a.src = asset(`audio/${file}`);
    a.defaultPlaybackRate = a.playbackRate = rate;
    a.onloadedmetadata = () => { a.playbackRate = rate; opts.onStart?.(a.duration / rate); };
    current = a;
    // if the browser still blocks playback, wait about as long as the line would take so scenes don't race ahead
    return new Promise<void>((resolve) => {
      let timeout: ReturnType<typeof setTimeout> | undefined;
      const done = () => {
        if (releaseAudio !== done) return;
        releaseAudio = null;
        clearTimeout(timeout);
        a.onloadedmetadata = a.onended = a.onerror = null;
        resolve();
      };
      releaseAudio = done;
      a.onended = a.onerror = done;
      a.play().catch(() => {
        if (releaseAudio === done) timeout = setTimeout(done, 1000 + text.length * 80);
      });
    });
  }
  return webSpeak(text, voice, opts);
}

function webSpeak(text: string, voice: Voice, opts: SpeakOpts) {
  if (!('speechSynthesis' in window)) return Promise.resolve();
  const lang = opts.lang ?? (voice === 'guide' || voice === 'ake' ? 'th' : 'en');
  const u = new SpeechSynthesisUtterance(text);
  const want = lang === 'th' ? 'th' : ['strict', 'reader', 'lily', 'george'].includes(voice) ? 'en-GB' : voice === 'charlie' ? 'en-AU' : 'en-US';
  const vs = speechSynthesis.getVoices();
  u.voice = vs.find((v) => v.lang.startsWith(want)) ?? vs.find((v) => v.lang.startsWith(lang)) ?? null;
  u.lang = u.voice?.lang ?? (lang === 'th' ? 'th-TH' : 'en-US');
  u.rate = (opts.slow ? 0.7 : 0.95) * (opts.rate ?? 1);
  const est = (lang === 'th' ? text.length / 13 : text.length / 14) / (opts.rate ?? 1);
  u.onstart = () => opts.onStart?.(est);
  return new Promise<void>((res) => { u.onend = () => res(); u.onerror = () => res(); speechSynthesis.speak(u); setTimeout(res, 2000 + text.length * 140); });
}

/* ---------- sound effects (WebAudio) ---------- */
let ctx: AudioContext | null = null;
const ac = () => (ctx ??= new AudioContext());
export let sfxOn = true;
export const setSfx = (on: boolean) => { sfxOn = on; };

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.15) {
  const c = ac(); const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, c.currentTime + start);
  g.gain.linearRampToValueAtTime(gain, c.currentTime + start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + dur);
  o.connect(g).connect(c.destination); o.start(c.currentTime + start); o.stop(c.currentTime + start + dur + 0.05);
}

export function sfx(kind: 'ok' | 'no' | 'win' | 'tap' | 'level') {
  if (!sfxOn) return;
  if (kind === 'ok') { tone(660, 0, 0.12, 'triangle'); tone(990, 0.09, 0.18, 'triangle'); }
  if (kind === 'no') { tone(220, 0, 0.18, 'sine', 0.12); tone(180, 0.12, 0.2, 'sine', 0.1); }
  if (kind === 'tap') tone(880, 0, 0.05, 'square', 0.04);
  if (kind === 'win') [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.3, 'triangle'));
  if (kind === 'level') [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.08, 0.25, 'square', 0.06));
}

/** Which interviewer asks a question — fixed per question so its pre-generated voice file can be reused (matches scripts/generate-audio.mjs). */
export const interviewerFor = (id: string): 'kind' | 'strict' | 'asian' => (['kind', 'strict', 'asian'] as const)[parseInt(audioKey('x', id), 36) % 3];
