import { useMemo } from 'react';
import { useStore } from './store';
import { go } from './ui';
import { Marquee } from './fx';
import { poolFor, shuffle } from './gamePool';

/** A ribbon of phrases from finished lessons (new learners see the first lessons'), tap one to practise in the games. */
export default function Phrases() {
  const { p } = useStore();
  const rows = useMemo(() => { const xs = shuffle(poolFor(p, 24)).slice(0, 24); return [xs.slice(0, 12), xs.slice(12)]; }, [p.b2]);
  if (rows[0].length < 6) return null;
  const chip = (x: { en: string; th: string }) => <button key={x.en} className="phrase fx-glow" onClick={() => go('/games')} title="ไปฝึกในมินิเกม"><b>{x.en}</b><small>{x.th}</small></button>;
  return (
    <section className="sb-phrases" aria-labelledby="phr-h">
      <h2 id="phr-h">วลีที่เคยเจอ <button className="link" onClick={() => go('/games')}>🎮 ฝึกในมินิเกม →</button></h2>
      <Marquee label="วลีจากบทเรียน" seconds={60}>{rows[0].map(chip)}</Marquee>
      {rows[1].length >= 6 && <Marquee label="วลีจากบทเรียน แถวสอง" reverse seconds={70}>{rows[1].map(chip)}</Marquee>}
    </section>
  );
}
