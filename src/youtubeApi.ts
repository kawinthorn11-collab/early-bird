export type YTPlayer = {
  playVideo(): void; pauseVideo(): void; seekTo(s: number, allow: boolean): void; getCurrentTime(): number;
  getPlayerState(): number; getDuration(): number; setPlaybackRate(r: number): void; destroy(): void;
};
type YTNamespace = { Player: new (el: HTMLElement, o: object) => YTPlayer };
const win = window as unknown as { YT?: YTNamespace; onYouTubeIframeAPIReady?: () => void };
let api: Promise<YTNamespace> | null = null;
export const loadApi = () => (api ??= new Promise((ok) => {
  if (win.YT?.Player) return ok(win.YT);
  const prev = win.onYouTubeIframeAPIReady;
  win.onYouTubeIframeAPIReady = () => { prev?.(); ok(win.YT!); };
  if (!document.getElementById('yt-api')) { const s = document.createElement('script'); s.id = 'yt-api'; s.src = 'https://www.youtube.com/iframe_api'; document.head.append(s); }
}));
