import { useEffect } from 'react';
import { useStore } from './store';
import { christmasOn, seasonYear } from './season';
import { setSfx } from './audio';
import { TRACKS as SOUNDS, playMusic, setMusicVolume } from './music';

export function useTheme() {
  const { s, setSettings, ready } = useStore();
  const xmas = christmasOn(s.season);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = s.theme;
    setSfx(s.sfx);

    const mq = matchMedia('(prefers-color-scheme: dark)');
    const syncResolved = () => {
      const resolved = s.theme === 'dark' || (s.theme === 'auto' && mq.matches) ? 'dark' : 'light';
      root.dataset.resolvedTheme = resolved;
      const color = resolved === 'dark'
        ? (xmas ? '#06120d' : '#10221d')
        : (xmas ? '#f3f8f4' : '#f7f9f5');
      let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.name = 'theme-color';
        document.head.append(meta);
      }
      meta.content = color;
    };

    syncResolved();
    mq.addEventListener('change', syncResolved);
    return () => mq.removeEventListener('change', syncResolved);
  }, [s.theme, s.sfx, xmas]);
  useEffect(() => { document.documentElement.dataset.look = s.look ?? '3d'; }, [s.look]);
  useEffect(() => {
    if (xmas) document.documentElement.dataset.season = 'christmas'; else delete document.documentElement.dataset.season;
    // only after saved settings load, or this write would replace them with defaults
    if (ready && xmas && s.xmasYear !== seasonYear()) setSettings({ xmasYear: seasonYear() });
    // a track saved before the list was trimmed to music boxes plays as the waltz
    if (ready && !SOUNDS[s.musicTrack]) setSettings({ musicTrack: 'xmas' });
  }, [ready, xmas, s.xmasYear, s.musicTrack]);

  useEffect(() => { playMusic(s.music ? (SOUNDS[s.musicTrack] ? s.musicTrack : 'xmas') : null, s.musicVol); }, [s.music, s.musicTrack]);
  // a volume change alone must not restart the piece from bar 1
  useEffect(() => { setMusicVolume(s.musicVol); }, [s.musicVol]);
  return xmas;
}
