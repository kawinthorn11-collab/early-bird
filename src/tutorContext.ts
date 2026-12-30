import {independent,recentEvidence,skills,type Skill} from './journey';
// What Mr.Pete may know about the learner: a short, factual summary of progress, sent with each question.
// No name, email or account details: the summary goes to an outside model provider.
import { episodeById, mocks, TRACKS } from './studyOutline';
import { PATH, todayOf, type Stop } from './path';
import { studyStreak } from './streak';
import { dueStages, rounds, units } from './microPractice';
import { computeDenaliReadiness } from './denaliReview';
import { findBook } from './bookCatalog';
import { todayISO, type ISODate } from './dates';
import type { Progress } from './types';

const describe = (st: Stop) => {
  const e = st.kind === 'ep' ? episodeById(st.id) : undefined;
  if (e) return `day ${st.day} (week ${st.week}) "${e.title_en}" / "${e.title_th}", ${TRACKS[e.track].en}, ${e.level}. Goal: ${e.goal_th}`;
  const m = mocks.find((x) => x.id === st.id);
  return `day ${st.day} (week ${st.week}) mock test "${m?.title_th ?? st.title}"`;
};

export function tutorLesson(from:string) {
  const opened = from.match(/^#\/(ep|ear|mock)\/([a-zA-Z0-9_-]+)(?:\/minute)?$/);
  if (!opened) return;
  return PATH.find(s => s.id === opened[2] && s.kind === (opened[1] === 'mock' ? 'mock' : 'ep'));
}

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
  const checked=recentEvidence(p,7,date).filter(e=>!['skip','self'].includes(e.help));
  if(checked.length){
    const grades=(Object.keys(skills) as Skill[]).flatMap(s=>{
      const rows=checked.filter(e=>e.skill===s);
      return rows.length?[s+' '+rows.filter(e=>e.ok&&independent(e)).length+'/'+rows.length]:[];
    });
    lines.push('Last 7 days, independent successes / checked attempts (speaking and writing use key terms only): '+grades.join(', ')+'.');
  }
  const { shiftDone, medals, overall, chapter, stations } = computeDenaliReadiness(p);
  const due = dueStages(p, date);
  const story = ['Preparing in Bangkok for Denali', 'First Shift at 49th State Brewing', 'Denali Aurora Celebration'][chapter-1];
  lines.push('Denali restaurant English: ' + shiftDone + '/' + rounds.length + ' stages, ' + medals + '/' + units.length +
    ' unit medals. Story chapter: Ch. ' + chapter + ' (' + story + ').');
  lines.push('Practice goals completed (not a proficiency or job assessment): ' + overall + '%. ' +
    stations.map(s => s.id + ' ' + s.pct + '%').join(', ') + '.');
  if (due.length) lines.push('Due to review: ' + due.length + '. First: ' + due[0].title + ' (unit ' + due[0].unit + ').');
  const reading = from.match(/^#\/read\/([a-z0-9-]+)(?:\/(\d{1,4}))?$/);
  const activeBook = reading && findBook(reading[1]);
  if (activeBook) {
    const number = Number(reading?.[2]) || p.books?.[activeBook.id]?.page;
    lines.unshift('Current book: ' + activeBook.title + ' (' + activeBook.level +
      (number && number > 0 && number <= activeBook.pages ? ', page ' + number : '') + '). Practice question: ' + activeBook.question);
  }
  const onTrail = from.match(/^#\/(unit|guide|check|mini|shift|shift-loop)\/(?:rescue\/)?([a-z0-9-]+)$/);
  if (onTrail) {
    const section = ['unit', 'guide', 'check'].includes(onTrail[1])
      ? units.find(u => String(u.id) === onTrail[2])
      : units.find(u => u.lessons.includes(onTrail[2]));
    if (section) lines.unshift('Current Denali unit: ' + section.english + '. Target phrase: ' + section.guide.phrase);
  }
  const recent = PATH.filter((s) => eps[s.id]).sort((a, b) => eps[b.id].done.localeCompare(eps[a.id].done) || b.day - a.day).slice(0, 3);
  if (recent.length) lines.push(`Recently finished: ${recent.map((s) => `"${s.title}" (${eps[s.id].done}, quiz ${eps[s.id].best}%)`).join('; ')}.`);
  const here = tutorLesson(from);
  if (here) lines.unshift(`The student opened Mr.Pete from this lesson page: ${describe(here)}.`);
  const pl = p.placement?.at(-1);
  if (pl) {
    const sk = Object.entries(pl.skills).sort((a, b) => a[1] - b[1]);
    lines.push(`Placement test ${pl.date} (0-100 scale, EF SET bands: B1 41-50, B2 51-60): level ${pl.level}, score ${pl.score}. Weakest skills: ${sk.slice(0, 2).map(([k, v]) => `${k} ${v}`).join(', ')}; strongest: ${sk.at(-1)![0]} ${sk.at(-1)![1]}.`);
  }
  const tx = p.toeic?.filter((r) => r.total != null).at(-1);
  if (tx) lines.push(`Latest full TOEIC mock ${tx.date}: ${tx.total} (listening ${tx.listening}, reading ${tx.reading}).`);
  const { current } = studyStreak(p, date);
  lines.push(`Study streak: ${current} day(s). XP: ${p.xp}.`);

  // Active books being read or recently finished (helps Mr.Pete weave book context into practice)
  const books = Object.entries(p.books ?? {})
    .filter(([, b]) => b.at || b.read?.length)
    .sort(([, a], [, b]) => b.at - a.at)
    .slice(0, 3)
    .map(([id, mark]) => {
      const b = findBook(id);
      if (!b) return null;
      return mark.finished ? `"${b.title}" (${b.level}, finished)` : `"${b.title}" (${b.level}, p.${mark.page}/${b.pages})`;
    })
    .filter(Boolean);
  if (books.length) lines.push('Books reading / read: ' + books.join('; ') + '.');

  const words = p.vocab.slice(-8).map((v) => v.word);
  if (words.length) lines.push(`Words saved recently: ${words.join(', ')}.`);
  const library = Object.values(p.bookWords ?? {}).filter(w => 'word' in w).sort((a, b) => b.saved - a.saved).slice(0, 8);
  if (library.length) {
    lines.push('Saved English words and phrases: ' + library.map(w =>
      w.word + (w.difficult ? ' (needs practice)' : '')
    ).join(', '));
  }

  // Synced recurring mistakes from Layer 2 memory (never raw private practice responses)
  const mistakes = !(p.coachMemory?.corrections ?? p.coachMemory?.remember ?? true) ? [] : (p.coachMemory?.mistakes ?? []).filter(m => !m.resolved).slice(0, 5);
  if (mistakes.length) {
    lines.push('Active mistake patterns to practice: ' + mistakes.map(m => `${m.pattern} (${m.count}x, e.g. "${m.fix}")`).join('; ') + '.');
  }

  const practice = Object.values(p.practice ?? {}).sort((a, b) => b.at - a.at).slice(0, 3);
  if (practice.length) lines.push('Recent speaking or writing tasks: ' + practice.map(r => r.label).join(', '));
  return lines.join('\n');
}
