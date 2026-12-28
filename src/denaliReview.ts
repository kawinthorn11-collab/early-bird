import { earned, rounds, units } from './microPractice';
import { studyStreak } from './streak';
import { addDays, todayISO } from './dates';
import type { Progress } from './types';

export type DenaliStation = { id: string; label: string; pct: number };
export type DenaliReadiness = {
  overall: number;
  chapter: 1 | 2 | 3;
  chapterTitle: string;
  stations: DenaliStation[];
  shiftDone: number;
  medals: number;
};

export function computeDenaliReadiness(p: Progress): DenaliReadiness {
  const shiftDone = rounds.filter(r => p.recall?.[r.id]).length;
  const medals = units.filter(u => earned(p, u)).length;
  const shiftPct = Math.min(100, Math.round((shiftDone / Math.max(1, rounds.length)) * 100));
  const speakCount = Object.values(p.practice ?? {}).filter(x => x.spoken || x.response).length;
  const speakPct = Math.min(100, Math.round((speakCount / 25) * 100));
  const booksRead = Object.values(p.books ?? {}).reduce((sum, b) => sum + (b.read?.length ?? 0), 0);
  const readPct = Math.min(100, Math.round((booksRead / 40) * 100));
  const words = Object.values(p.bookWords ?? {}).filter(w => 'word' in w);
  const vocabPct = Math.min(100, Math.round((words.length / 40) * 100));
  const heard = new Set(Object.keys(p.b2?.eps ?? {}));
  for (const key of Object.keys(p.practice ?? {})) {
    const lesson = /^minute-([A-Z]+[0-9]+)\//.exec(key)?.[1];
    if (lesson) heard.add(lesson);
  }
  const lessonsDone = heard.size;
  const listenPct = Math.min(100, Math.round(((lessonsDone + medals * 2) / 30) * 100));

  const stations: DenaliStation[] = [
    { id: 'shifts', label: 'เข้ากะ 49th State Brewing (Shifts)', pct: shiftPct },
    { id: 'speaking', label: 'พูด/ตอบลูกค้าคล่องปาก (Speaking)', pct: speakPct },
    { id: 'listening', label: 'ฟังสำเนียง & บทเรียน (Listening)', pct: listenPct },
    { id: 'reading', label: 'อ่านหนังสืออังกฤษ (Reading)', pct: readPct },
    { id: 'vocab', label: 'คลังศัพท์ Eng→Eng (Vocab)', pct: vocabPct },
  ];
  const overall = Math.round(stations.reduce((s, x) => s + x.pct, 0) / stations.length);
  const chapter: 1 | 2 | 3 = overall >= 75 || medals >= 8 ? 3 : overall >= 30 || medals >= 3 || shiftDone >= 10 ? 2 : 1;
  const chapterTitle = chapter === 3
    ? 'บทที่ 3 · ชนแก้วใต้แสงเหนือ อะแลสกา'
    : chapter === 2
      ? 'บทที่ 2 · กะแรกในร้าน 49th State Brewing'
      : 'บทที่ 1 · เตรียมตัวจากกรุงเทพฯ สู่เดนาลี';
  return { overall, chapter, chapterTitle, stations, shiftDone, medals };
}

export type WeeklyReviewPayload = {
  readiness: number;
  chapter: string;
  streak: number;
  minutes: number;
  stations: { label: string; pct: number }[];
  mistakes: { pattern: string; fix: string; count: number }[];
  words: { word: string; meaning: string }[];
  plan: string[];
};

export function shareableCorrections(p: Progress) {
  const memory = p.coachMemory;
  if (!memory || !(memory.corrections ?? memory.remember ?? true)) return [];
  return (memory.mistakes ?? []).filter(m => !m.resolved && m.fix)
    .sort((a,b) => b.count - a.count || b.lastSeen.localeCompare(a.lastSeen))
    .slice(0,5).map(m => ({ pattern: m.pattern, fix: m.fix, count: m.count }));
}

export function buildWeeklyReview(p: Progress, { includeCorrections = false, includeWords = true, today = todayISO() } = {}): WeeklyReviewPayload {
  const weekStart = addDays(today, -6);
  const minutes = Object.entries(p.days)
    .filter(([d]) => d >= weekStart && d <= today)
    .reduce((sum, [, day]) => sum + (day.min ?? 0), 0);
  const { current: streak } = studyStreak(p, today);
  const readiness = computeDenaliReadiness(p);
  const activeMistakes = includeCorrections ? shareableCorrections(p) : [];
  const savedWords = !includeWords ? [] : Object.values(p.bookWords ?? {})
    .filter(w => 'word' in w)
    .sort((a, b) => b.saved - a.saved)
    .slice(0, 6)
    .map(w => ({ word: w.word, meaning: w.meaning }));
  const weakest = [...readiness.stations].sort((a, b) => a.pct - b.pct)[0];
  const sessions:Record<string,string> = {
    shifts:'ลองเปลี่ยนออร์เดอร์แล้วตอบลูกค้าด้วยคำของตัวเอง',
    speaking:'พูดอีกครั้งโดยปิดตัวอย่าง แล้วฟังเสียงตัวเองเทียบ',
    listening:'ฟังฉากที่สองแบบไม่เปิดข้อความ แล้วลองบอกใจความ',
    reading:'อ่านหน้าถัดไปแล้วเล่าใจความเป็นภาษาอังกฤษหนึ่งประโยค',
    vocab:'ทวนศัพท์ 3 คำโดยนึกความหมายภาษาอังกฤษก่อนเปิดเฉลย',
  };
  const plan = [
    `2 นาที · ฟังลูกค้าในฉากจำลอง 49th State Brewing แล้วพูดตามหนึ่งรอบ`,
    `2 นาที · ${sessions[weakest.id]}`,
    activeMistakes[0]
      ? `1 นาที · ใช้ประโยคที่เลือกแนบในสถานการณ์ใหม่อีกครั้ง`
      : `1 นาที · อ่านนิทานหนึ่งหน้า เลือกคำใหม่แล้วลองอธิบายเป็นภาษาอังกฤษ`,
  ];
  return {
    readiness: readiness.overall,
    chapter: readiness.chapterTitle,
    streak,
    minutes,
    stations: readiness.stations.map(s => ({ label: s.label, pct: s.pct })),
    mistakes: activeMistakes,
    words: savedWords,
    plan,
  };
}
