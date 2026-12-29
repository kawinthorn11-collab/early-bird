import fieldwork from '../content/b2/fieldwork.json';

export type LessonVideo = {
  id: string; title: string; channel: string; seconds: number;
  file?: { url: string; page: string; bytes: number; seconds: number; sha256: string };
};
export type FieldNote = {
  line: string; focus: string; focusAt: number; meaning: string; cue: string; tip: string;
  question: string; correct: string; other: string; video: LessonVideo;
};
export const fieldNotes: Record<string, FieldNote> = fieldwork;
export const clipTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2,'0')}`;
export const clipDuration = (v:LessonVideo) => v.file?.seconds ?? v.seconds;
export const courseVoice = (id: string) => 'denali/course/' + id + '.webm';
export const meaningVoice = (id: string) => 'denali/meanings/' + id + '.webm';
export const youtubeThumb = (v: LessonVideo) => 'https://i.ytimg.com/vi/' + v.id + '/mqdefault.jpg';
export const youtubeWatch = (v: LessonVideo) => 'https://www.youtube.com/watch?v=' + v.id;
export const youtubePlayer = (v: LessonVideo) =>
  'https://www.youtube-nocookie.com/embed/' + v.id + '?playsinline=1&rel=0&cc_lang_pref=en&cc_load_policy=1&autoplay=1';

export const VIDEO_CACHE = 'early-bird-classroom-voa-v1';
export function cacheKey(video: LessonVideo) {
  return new URL(import.meta.env.BASE_URL + 'offline/voa/' + video.id + '-' + video.file!.sha256, document.baseURI).href;
}

export async function downloadLessonVideo(video: LessonVideo, signal: AbortSignal) {
  const file = video.file;
  if (!file) throw new Error('No publisher download');
  const response = await fetch(file.url, { credentials:'omit', referrerPolicy:'no-referrer', signal });
  if (!response.ok) throw new Error('Publisher unavailable');
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength !== file.bytes) throw new Error('Incomplete download');
  const checksum = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  if (Array.from(checksum, x=>x.toString(16).padStart(2,'0')).join('') !== file.sha256) {
    throw new Error('Edition changed');
  }
  if (signal.aborted) throw new Error('Cancelled');
  const blob = new Blob([bytes], { type:'video/mp4' });
  const cache = await caches.open(VIDEO_CACHE);
  await cache.put(cacheKey(video), new Response(blob));
  return blob;
}
