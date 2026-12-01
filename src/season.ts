export type SeasonPref = 'auto' | 'on' | 'off';

/** Bangkok calendar date as month (1-12) and day, so the season flips at local midnight. */
function bkk(d: Date) {
  const [m, day, y] = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Bangkok', year: 'numeric', month: 'numeric', day: 'numeric' }).format(d).split('/').map(Number);
  return { m, day, y };
}

/** Christmas look and music: on automatically from 1 December to 6 January. */
export function christmasOn(pref: SeasonPref, d = new Date()) {
  if (pref !== 'auto') return pref === 'on';
  const { m, day } = bkk(d);
  return m === 12 || (m === 1 && day <= 6);
}

/** The season's year, so the Christmas track is switched on once per season, not every visit. */
export const seasonYear = (d = new Date()) => { const { m, y } = bkk(d); return y - (m === 1 ? 1 : 0); };
