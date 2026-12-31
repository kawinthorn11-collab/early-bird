import type { TrackId } from './music';
import type { SeasonPref } from './season';
import type { Profile } from './curriculum';
import type { ISODate } from './dates';

export type MCQ = {
  id: string;
  skill: string;
  difficulty: 1 | 2 | 3;
  practice?: import('./lessonScript').PracticeNote;
  stage?: 1 | 2; // 1 = single sentence, 2 = short paragraph
  stem: string; // blank written as ___
  options: string[];
  answer: number;
  explanation_th: string;
  why_wrong: (string | null)[]; // aligned with options; null at the correct answer
};

export type Twist =
  | { id: string; skill: string; type: 'error'; parts: string[]; answer: number; explanation_th: string; why_wrong: (string | null)[] }
  | { id: string; skill: string; type: 'fill'; stem: string; accept: string[]; hint_th: string; explanation_th: string }
  | { id: string; skill: string; type: 'order'; words: string[]; explanation_th: string }
  | { id: string; skill: string; type: 'match'; prompt_th: string; pairs: [string, string][]; explanation_th: string };

export type Beat = { say: string; actor?: 'guide' | 'villain'; anim?: 'enter' | 'shake' | 'jump' | 'zap' | 'swap' | 'think'; board?: string };

export type Lesson = {
  id: string;
  phase: 1 | 2 | 3;
  skill: string;
  title_th: string;
  title_en: string;
  villain: string;
  hook: { beats: Beat[] };
  discover: { examples: string[]; question_th: string; options_th: string[]; answer: number; reveal_th: string };
  rule: { line_th: string; memory_th: string; terms: [string, string][] };
  speak: string[];
  twists: Twist[];
  questions: MCQ[];
  cloze: string;
};

export type Cloze = { id: string; title: string; genre: string; level: 'A2' | 'B1' | 'B2'; text: string; items: MCQ[] };

export type InterviewQ = {
  id: string; cat: string; q: string; q_th: string; follow: string[]; sample: string; frame: string; tip_th: string;
};
export type Interview = { categories: { id: string; name_th: string }[]; questions: InterviewQ[]; survival: { en: string; th: string }[] };
export type Shadow = { id: string; text: string; th: string; level: 'A2' | 'B1' };
export type Skill = { id: string; group: string; name_th: string; name_en: string; lesson?: string };
export type Video = { id: string; topic: string; lang: 'th' | 'en'; title: string; channel: string; duration: string; checked: string; notes_th: { vocab: [string, string][]; questions: string[] } };
export type VideoFile = { topics: { id: string; name_th: string }[]; videos: Video[] };

export type Settings = {
  profile: Profile; name: string;
  theme: 'auto' | 'light' | 'dark'; look?: '3d' | 'modern' | 'scrapbook'; music: boolean; musicTrack: TrackId; musicVol: number; sfx: boolean;
  season: SeasonPref; xmasYear?: number; xmasHintYear?: number;
  stt: 'auto' | 'local' | 'eleven' | 'webspeech'; aiModel: string;
  /** Personal details: kept in this browser only, never synced or sent to a server. */
  me?: Me;
  /** The first-visit welcome page has been answered (signed in or chose to try first). */
  welcomed?: boolean;
  /** Animal avatar id. Unknown legacy ids are mapped for display only. */
  avatar?: string;
  /** Preferred illustration on this device. Practice activities can supply a temporary reaction. */
  petStyle?: import('./avatars').PetPose;
  gameLanguage?: 'en' | 'th';
  /** Friends turned on, and this learner's friend code. */
  friendsOn?: boolean;
  friendCode?: string;
  /** Local display and listening preferences, independent of study progress. */
  sky?: import('./ambience').Sky;
  textScale?: 100|112|125;
  still?: boolean;
  adaptiveMusic?: boolean;
  dailyMinutes?: 0|3|10|25|60;
  nightPaper?: boolean;
  readingSize?: number;
  wideLines?: boolean;
  easyPaper?: boolean;
  followText?:boolean;
  focusNext?: string;
  focusAuto?: boolean;
  focusMinutes?: number;
  focusGoal?: 'one' | 'timer';
  focusReward?: string;
  focusRoutine?: string;
};
export type Me = { university: string; major: string; year: string; goal: string };

export type Attempt = { q: string; s: string; ok: boolean; t: number };
export type SrsItem = { skill: string; qid: string; stage: number; due: number };

export type BookMark = {
  page: number; read: number[]; at: number; finished?: ISODate;
  favorite?: boolean; favoriteAt?: number;
};
export type WordExample = { word: string; meaning: string; sentence: string } & (
  | { book: string; page: number; additional?: true; wordAt?:number; lesson?: never; scene?: never; role?: never }
  | { lesson: string; book?: never; page?: never; scene?: never; role?: never }
  | { scene: string; book?: never; page?: never; lesson?: never; role?: never }
  | { role: string; guided?: boolean; recording: string; meaningKey: string; book?: never; page?: never; lesson?: never; scene?: never }
);
export type BookWord = WordExample & {
  memory?:import('./wordMemory').WordMemory;
  saved: number; at: number; due: ISODate; stage: number; difficult?: boolean;
  own?: string;
  notionReview?: { checked: boolean; editedAt: number };
};
export type PracticeEntry = {
  label: string; date: ISODate; at: number; response: string; spoken: boolean; due?: ISODate;
};

export type CoachMistake = {
  id: string;
  pattern: string;
  wrong: string;
  fix: string;
  source?: string;
  count: number;
  lastSeen: string;
  updatedAt?: number;
  resolved?: boolean;
};

export type CoachEpisode = {
  id: string;
  date: ISODate;
  summary: string;
  topics?: string[];
  at: number;
};

export type CoachMemoryState = {
  clearedAt?: number;
  removed?: Record<string, number>;
  corrections?: boolean;
  nickname?: string;
  goal?: string;
  notes?: string;
  adhdStyle?: 'bite-sized' | 'encouraging' | 'challenge';
  english?: boolean;
  remember?: boolean;
  recent?: string;
  updatedAt?: number;
  mistakes?: CoachMistake[];
  episodes?: CoachEpisode[];
};

export type Progress = {
  nest?:import('./nestProgress').NestState;
  cinema?:import('./cinemaProgress').CinemaState;
  shelf?:import('./shelfProgress').ShelfProgress;
  life?:import('./lifeProgress').LifeProgress;
  journey?:import('./journey').Journey;
  round?: number;
  createdAt: number;
  xp: number;
  /** `min`: active study minutes that day (counted while the app is open and in use). */
  days: Record<string, { xp: number; done: string[]; min?: number; fresh?: boolean }>;
  attempts: Attempt[];
  lastSeen: Record<string, number>;
  srs: Record<string, SrsItem>;
  lessons: Record<string, { step: number; done: boolean; best?: number }>;
  /** Course units finished, with the day they were finished (drives the pre-study schedule). */
  units: Record<string, { done: ISODate; best?: number }>;
  campusRuns?: Record<string, import('./campusProgress').CampusRun>;
  vocab: { word: string; th?: string; src?: string; t: number }[];
  books?: Record<string, BookMark>;
  /** A tombstone prevents offline devices from bringing back a removed card. */
  bookWords?: Record<string, BookWord | { at: number; removed: true }>;
  practice?: Record<string, PracticeEntry>;
  recall?: Record<string, import('./microPractice').Recall>;
  speak: { sessions: number[]; interviews: number };
  myAnswers: Record<string, { th: string; en: string }>;
  runs?: { t: number; xp: number; best: number; ok: number; n: number }[];
  /** Road to B2: the day the 52-week course started, and finished episodes / mock tests with their best score (%). */
  /** One checkpoint per lesson. A completed run leaves a small tombstone for offline devices. */
  courseRuns?: Record<string, import('./courseProgress').CourseRun>;
  b2?: { start: ISODate; eps: Record<string, { done: ISODate; best: number }> };
  /** Placement test results, oldest first. */
  placement?: import('./placementTest').PlacementResult[];
  /** The pet: which earned dishes it has eaten, when, and its name. */
  pet?: import('./petCare').PetState;
  /** TOEIC mock results, oldest first. */
  toeic?: import('./toeicTest').ToeicResult[];
  /** Activity keys already written to the learner's Notion log (see notionActivity.ts). */
  notionLogged?: string[];
  /** Mini-game best score and number of plays. */
  games?: Partial<Record<import('./gamePool').GameId, { best: number; plays: number }>>;
  /** Synced 3-layer AI Coach memory (profile, recurring mistakes, episodic summaries). */
  coachMemory?: CoachMemoryState;
};

export type RecordingMeta = {
  id: string; t: number; kind: string; prompt: string; transcript: string; seconds: number;
  wpm: number; pauses: number; fillers: number; loudOk: number; // share of speaking time in green zone (0-1)
};
