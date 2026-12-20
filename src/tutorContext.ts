// What Mr.Pete may know about the learner: a short, factual summary of progress, sent with each question.
// No name, email or account details: the summary goes to an outside model provider.
import { episodeById, mocks, TRACKS } from './studyOutline';
import { PATH, todayOf, type Stop } from './path';
import { studyStreak } from './streak';
import { todayISO, type ISODate } from './dates';
import type { Progress } from './types';

const describe = (st: Stop) => {
  const e = st.kind === 'ep' ? episodeById(st.id) : undefined;
  if (e) return `day ${st.day} (week ${st.week}) "${e.title_en}" / "${e.title_th}", ${TRACKS[e.track].en}, ${e.level}. Goal: ${e.goal_th}`;
  const m = mocks.find((x) => x.id === st.id);
  return `day ${st.day} (week ${st.week}) mock test "${m?.title_th ?? st.title}"`;
};

/** `from` is the app address the learner was on when they opened Mr.Pete, such as "#/ep/G05". */
export function tutorContext(p: Progress, from = '', date: ISODate = todayISO()): string {
  const t = todayOf(p, date);
  const eps = p.b2?.eps ?? {};
  const lines = [
    `Today is ${date}. Course: a ${PATH.length}-day path to B2; ${t.doneCount} of ${PATH.length} finished.`,
    t.doneToday
      ? `Today's lesson is finished: ${describe(t.now)}.${t.next ? ` Next (tomorrow): ${describe(t.next)}.` : ''}`
      : `Today's lesson, not finished yet: ${describe(t.now)}.${t.next ? ` After it: ${describe(t.next)}.` : ''}`,
  ];
  const recent = PATH.filter((s) => eps[s.id]).sort((a, b) => eps[b.id].done.localeCompare(eps[a.id].done) || b.day - a.day).slice(0, 3);
  if (recent.length) lines.push(`Recently finished: ${recent.map((s) => `"${s.title}" (${eps[s.id].done}, quiz ${eps[s.id].best}%)`).join('; ')}.`);
  const opened = from.match(/^#\/(ep|mock)\/([\w-]+)/);
  const here = opened && PATH.find((s) => s.id === opened[2]);
  if (here) lines.push(`The student opened Mr.Pete from this lesson page: ${describe(here)}.`);
  const pl = p.placement?.at(-1);
  if (pl) {
    const sk = Object.entries(pl.skills).sort((a, b) => a[1] - b[1]);
    lines.push(`Placement test ${pl.date} (0-100 scale, EF SET bands: B1 41-50, B2 51-60): level ${pl.level}, score ${pl.score}. Weakest skills: ${sk.slice(0, 2).map(([k, v]) => `${k} ${v}`).join(', ')}; strongest: ${sk.at(-1)![0]} ${sk.at(-1)![1]}.`);
  }
  const tx = p.toeic?.filter((r) => r.total != null).at(-1);
  if (tx) lines.push(`Latest full TOEIC mock ${tx.date}: ${tx.total} (listening ${tx.listening}, reading ${tx.reading}).`);
  const { current } = studyStreak(p, date);
  lines.push(`Study streak: ${current} day(s). XP: ${p.xp}.`);
  const words = p.vocab.slice(-8).map((v) => v.word);
  if (words.length) lines.push(`Words saved recently: ${words.join(', ')}.`);
  const library = Object.values(p.bookWords ?? {}).filter(w => 'word' in w).sort((a,b) => b.saved - a.saved).slice(0, 8);
  if (library.length) lines.push('English words saved from books: ' + library.map(w => w.word + (w.difficult ? ' (needs practice)' : '')).join(', '));
  const practice = Object.values(p.practice ?? {}).sort((a,b) => b.at - a.at).slice(0, 3);
  if (practice.length) lines.push('Recent speaking or writing tasks: ' + practice.map(r => r.label).join(', '));
  return lines.join('\n');
}
