import { useEffect, useLayoutEffect } from 'react';
import { useStore } from './store';
import { christmasOn, seasonYear } from './season';
import { setSfx } from './audio';
import { TRACKS as SOUNDS, playMusic, setMusicVolume } from './music';

import {trackFor} from './ambience';
export function useTheme(path: string) {
  const { s, setSettings, ready } = useStore();
  const xmas = christmasOn(s.season);
  const nightBook=!!s.nightPaper&&path.startsWith('/read/');
  const theme=nightBook?'dark':s.theme;
  const song=trackFor(s,path);
  useLayoutEffect(()=>{
    const root=document.documentElement;
    root.dataset.text=String(s.textScale===112||s.textScale===125?s.textScale:100);
    root.dataset.motion=s.still?'reduce':'system';
    if(nightBook)root.dataset.nightBook='on';else delete root.dataset.nightBook;
  },[s.textScale,s.still,nightBook]);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    setSfx(s.sfx);

    const mq = matchMedia('(prefers-color-scheme: dark)');
    const syncResolved = () => {
      const resolved = theme === 'dark' || (theme === 'auto' && mq.matches) ? 'dark' : 'light';
      root.dataset.resolvedTheme = resolved;
      const color = nightBook ? '#11181f' : resolved === 'dark'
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
  }, [theme, s.sfx, xmas,nightBook]);
  useEffect(() => { document.documentElement.dataset.look = s.look ?? '3d'; }, [s.look]);
  useEffect(() => {
    if (xmas) document.documentElement.dataset.season = 'christmas'; else delete document.documentElement.dataset.season;
    // only after saved settings load, or this write would replace them with defaults
    if (ready && xmas && s.xmasYear !== seasonYear()) setSettings({ xmasYear: seasonYear() });
    // Keep older choices if possible.
    if (ready && !SOUNDS[s.musicTrack]) setSettings({ musicTrack: 'trail' });
  }, [ready, xmas, s.xmasYear, s.musicTrack]);

  useEffect(() => { playMusic(s.music ? (Object.hasOwn(SOUNDS,song) ? song : 'trail') : null, s.musicVol); }, [s.music, song]);
  // a volume change alone must not restart the piece from bar 1
  useEffect(() => { setMusicVolume(s.musicVol); }, [s.musicVol]);
  return xmas;
}
