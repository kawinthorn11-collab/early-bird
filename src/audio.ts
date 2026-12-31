// Voice playback: pre-generated ElevenLabs files when present, Web Speech otherwise. SFX are synthesized (no files). Background music lives in music.ts.
import voiceHost from '../content/voice-host.json';
import { sharedVoice } from './voiceFile';
import { duckForSpeech } from './music';
import { localReadingVoice } from './readingCache';
import { localDrillVoice } from './drillCache';
/** Only the local dev server has /api (Whisper, 9Router, subtitles). The GitHub Pages build is static. */
export const HAS_SERVER = import.meta.env.DEV;
const PROXY = (import.meta.env.VITE_NOTION_PROXY as string | undefined)?.replace(/\/$/, '');
/** Mr.Pete: the dev server locally, otherwise the Cloudflare Worker, which reaches 9Router on the owner's Mac. */
export const TUTOR_API = HAS_SERVER ? '/api/tutor' : PROXY ? `${PROXY}/tutor` : '';
/** Mr.Pete's voice (text → speech) and ears (speech → text). Off: the ElevenLabs quota is used up and the owner chose
 * not to use voice. Put back `HAS_SERVER ? '/api/tutor-voice' : ''` (and '/api/tutor-hear') to bring talk mode back on the dev server. */
export const TUTOR_VOICE: string = '';
export const TUTOR_HEAR: string = '';
let portable=false;
export const asset = (p:string) => import.meta.env.VITE_SHARED_VOICES==='1' && !portable && sharedVoice(p)
  ? voiceHost.origin+'/'+p : import.meta.env.BASE_URL+p;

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
  portable=true;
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
  // The first tap can replace the short primer immediately with real narration.
  // Its rejected play promise must never re-arm the primer over a live recording.
  if (!player || unlocked || (current===player && releaseAudio)) return;
  unlocked = true;
  player.src = SILENT;
  player.play().catch(() => { if (player.src===SILENT) unlocked=false; });
}
if (typeof window !== 'undefined') for (const ev of ['click', 'touchend']) addEventListener(ev, unlockAudio, { capture: true });

let current: HTMLAudioElement | null = null;
export const learningAudioPlaying=()=>!!current&&!current.paused&&!current.ended&&current.readyState>=3&&current.src!==SILENT;
let audioEpoch = 0;
let releaseAudio: (() => void) | null = null;
export function stopAll() {
  duckForSpeech(false);
  audioEpoch++; releaseAudio?.(); releaseAudio = null;
  current?.pause(); current = null;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

/** Play an audio blob on the shared (iOS-unlocked) element. Resolves when it ends or is stopped. */
export function playBlob(b: Blob): Promise<void> {
  stopAll();
  if (!player) return Promise.resolve();
  const a = player, url = URL.createObjectURL(b);
  a.onended = a.onerror = a.onloadedmetadata = a.onplaying = null;
  a.src = url; a.defaultPlaybackRate = a.playbackRate = 1;
  current = a;
  return new Promise((res) => {
    const done = () => {
      if (releaseAudio!==done) return;
      releaseAudio=null;
      URL.revokeObjectURL(url);
      duckForSpeech(false);
      a.onpause = a.onended = a.onerror = a.onplaying = null;
      res();
    };
    // Switching back to the model can replace onpause before the event is delivered.
    releaseAudio=done;
    a.onplaying = () => { if (releaseAudio===done) { unlocked=true; duckForSpeech(true); } };
    a.onended = a.onerror = done;
    a.onpause = () => { if (a.paused) done(); };
    a.play().catch(done);
  });
}

export async function hasFile(voice: Voice, text: string, slow = false) {
  return !!(await loadManifest())[audioKey(voice, text, slow)];
}

/** Speak text. Resolves when playback ends. */
/** `alt`: another voice whose recorded file may be used when `voice` has none (before falling back to the browser voice). */
export type AudioRange = readonly [startCs:number, endCs:number];
export type RateControl = { current?: (value:number)=>void };
type SpeakOpts = { recordingOnly?:boolean; rateControl?: RateControl; range?: AudioRange; onUnavailable?:()=>void; onEnded?:()=>void; src?: string; onProgress?: (seconds:number|null)=>void; slow?: boolean; lang?: 'en' | 'th'; rate?: number; onStart?: (seconds: number) => void; alt?: Voice };
// Reading metadata tells us a duration, not whether the browser let the learner hear it.
// The same player handles lesson recordings, quiz examples and the portable classroom.
function playRecording(a:HTMLAudioElement, file:string, rate:number, opts:SpeakOpts, local?:Blob) {
  const epoch=audioEpoch;
  current=a;
  a.onpause=a.onloadedmetadata=a.ontimeupdate=null;
  // These are offsets into the explicit page recording, never into its TTS fallback.
  const range=file===opts.src ? opts.range : undefined;
  const start=range ? range[0]/100 : 0;
  const end=range ? range[1]/100 : Infinity;
  if (range && (!Number.isFinite(start+end) || start<0 || end<=start)) return Promise.resolve('missing' as const);
  const objectUrl=local && URL.createObjectURL(local);
  a.src=objectUrl??asset(file);
  a.defaultPlaybackRate=a.playbackRate=rate;
  return new Promise<'done'|'unavailable'|'missing'>((resolve)=>{
    let frame=0;
    let started=false;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const atEnd=()=>{
      if (epoch!==audioEpoch || releaseAudio!==cancel) return true;
      if (!started || a.currentTime<end) return false;
      a.pause();
      done('done');
      opts.onEnded?.();
      return true;
    };
    const tick=()=>{
      if (atEnd()) return;
      // Timed captions belong to a specific take. A fallback may have a different pace.
      if (!opts.src || file===opts.src) opts.onProgress?.(a.currentTime);
      frame=requestAnimationFrame(tick);
    };
    const done=(result:'done'|'unavailable'|'missing')=>{
      if(releaseAudio!==cancel)return;
      releaseAudio=null;
      clearTimeout(timeout);
      duckForSpeech(false);
      a.onplaying=a.onended=a.onerror=a.onwaiting=a.onstalled=a.onloadedmetadata=a.ontimeupdate=null;
      if(frame)cancelAnimationFrame(frame);
      if (opts.rateControl) opts.rateControl.current=undefined;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      opts.onProgress?.(null);
      if(result!=='done')a.pause();
      resolve(result);
    };
    const cancel=()=>done('done');
    const failed=()=>done(started?'unavailable':'missing');
    const stalled=()=>{
      clearTimeout(timeout);
      timeout=setTimeout(()=>done('unavailable'),15000);
    };
    releaseAudio=cancel;
    // The control belongs to this recording alone, including local blob playback.
    if (opts.rateControl) opts.rateControl.current=value=>{
      if (releaseAudio!==cancel || !Number.isFinite(value) || value<0.5 || value>2) return;
      a.playbackRate=rate=value;
    };
    if (range) {
      a.onloadedmetadata=()=>{
        if (releaseAudio!==cancel) return;
        if (a.duration<=start) { failed(); return; }
        try { a.currentTime=start; } catch { failed(); }
      };
      // requestAnimationFrame sleeps when the screen is locked during Walk Radio.
      a.ontimeupdate=atEnd;
    }
    a.onplaying=()=>{
      if(releaseAudio!==cancel)return;
      clearTimeout(timeout);
      if(started)return;
      // On hosts without seeking, use the sentence fallback instead of playing a wrong page.
      if(range && (a.currentTime<start-0.15 || a.currentTime>=end)) { failed(); return; }
      started=true;
      unlocked=true;
      duckForSpeech(true);
      opts.onStart?.(((range ? Math.min(end,a.duration || end) : a.duration) - start)/rate);
      if(opts.onProgress || range)tick();
    };
    a.onwaiting=stalled;
    a.onstalled=()=>{if(!started || a.readyState<3)stalled();};
    a.onended=()=>{
      if(releaseAudio!==cancel)return;
      done(started?'done':'unavailable');
      if (started) opts.onEnded?.();
    };
    a.onerror=failed;
    stalled();
    a.play().catch(error=>{
      if(error?.name==='NotAllowedError')done('unavailable');
      else failed();
    });
  });
}

export async function speak(text: string, voice: Voice = 'reader', opts: SpeakOpts = {}): Promise<void> {
  stopAll();
  const epoch=audioEpoch;
  if (opts.src && player?.canPlayType(opts.src.endsWith('.mp3') ? 'audio/mpeg' : 'audio/webm; codecs="opus"')) {
    const stored=localDrillVoice(opts.src)??localReadingVoice(opts.src,asset(opts.src));
    // Preserve the initial user gesture for all other sounds.
    const local=stored ? await stored : undefined;
    if (epoch!==audioEpoch) return;
    const result=await playRecording(player,opts.src,(opts.slow ? 0.76 : 1)*(opts.rate??1),opts,local);
    if (result==='done' || epoch!==audioEpoch) return;
    if (result==='unavailable') {opts.onUnavailable?.();return;}
  }
  // A voice-specific question cannot silently substitute a different voice.
  if (opts.recordingOnly && opts.src) { opts.onUnavailable?.(); return; }
  const m = await loadManifest();
  if (epoch !== audioEpoch) return;
  const has = (v: Voice) => m[audioKey(v, text, opts.slow)] ?? (opts.slow ? m[audioKey(v, text)] : undefined);
  if (!has(voice) && opts.alt && has(opts.alt)) voice = opts.alt;
  const file = has(voice);
  if (file && player) {
    const rate = (opts.slow && !m[audioKey(voice, text, true)] ? 0.75 : 1) * (opts.rate ?? 1);
    const result=await playRecording(player,'audio/'+file,rate,opts);
    if(epoch!==audioEpoch || result==='done')return;
    if(result==='unavailable' || opts.onUnavailable) {opts.onUnavailable?.();return;}
  }
  return webSpeak(text, voice, opts);
}

function webSpeak(text: string, voice: Voice, opts: SpeakOpts) {
  if (!('speechSynthesis' in window)) {opts.onUnavailable?.();return Promise.resolve();}
  const lang = opts.lang ?? (voice === 'guide' || voice === 'ake' ? 'th' : 'en');
  const u = new SpeechSynthesisUtterance(text);
  const want = lang === 'th' ? 'th' : ['strict', 'reader', 'lily', 'george'].includes(voice) ? 'en-GB' : voice === 'charlie' ? 'en-AU' : 'en-US';
  const vs = speechSynthesis.getVoices();
  u.voice = vs.find((v) => v.lang.startsWith(want)) ?? vs.find((v) => v.lang.startsWith(lang)) ?? null;
  u.lang = u.voice?.lang ?? (lang === 'th' ? 'th-TH' : 'en-US');
  u.rate = (opts.slow ? 0.7 : 0.95) * (opts.rate ?? 1);
  const est = (lang === 'th' ? text.length / 13 : text.length / 14) / (opts.rate ?? 1);
  return new Promise<void>(resolve=>{
    let started=false;
    const done=(failed:boolean)=>{
      if(releaseAudio!==cancel)return;
      clearTimeout(timeout);
      releaseAudio=null;
      duckForSpeech(false);
      u.onstart=u.onend=u.onerror=null;
      if(failed){speechSynthesis.cancel();opts.onUnavailable?.();}
      resolve();
    };
    const cancel=()=>done(false);
    releaseAudio=cancel;
    u.onstart=()=>{duckForSpeech(true);started=true;opts.onStart?.(est);};
    u.onend=()=>{ if (started) opts.onEnded?.(); done(!started); };
    u.onerror=()=>done(true);
    const timeout=setTimeout(()=>done(true),Math.max(5000,3000+est*(opts.slow?2800:1900)));
    speechSynthesis.speak(u);
  });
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
