import assert from 'node:assert/strict';
import { tutorContext } from '../src/tutorContext';
import { PATH } from '../src/path';
import { episodes } from '../src/b2';
import type { Progress } from '../src/types';

const D = '2027-01-10';
const base = { createdAt: 0, xp: 120, days: { '2027-01-09': { xp: 10, done: ['x'] }, [D]: { xp: 10, done: ['y'] } }, attempts: [], lastSeen: {}, srs: {}, lessons: {}, units: {}, vocab: [{ word: 'reluctant', t: 1 }], speak: { sessions: [], interviews: 0 }, myAnswers: {} } as unknown as Progress;

const fresh = tutorContext(base, '', D);
assert.ok(fresh.includes(`Today's lesson, not finished yet: day 1 (week 1) "${episodes[0].title_en}"`), 'a new learner is on day 1, named in English');
assert.match(fresh, /Study streak: 2 day/, 'the streak counts yesterday and today');
assert.match(fresh, /reluctant/, 'saved words are listed');
assert.doesNotMatch(fresh, /Placement test|TOEIC mock/, 'no test lines without results');

const p = { ...base, b2: { start: D, eps: { [PATH[0].id]: { done: D, best: 90 } } }, placement: [{ date: D, score: 47, level: 'B1', skills: { grammar: 52, vocab: 40, reading: 49, listening: 44 }, n: 30, minutes: 20 }] } as unknown as Progress;
const done = tutorContext(p, `#/ep/${PATH[3].id}`, D);
assert.match(done, /Today's lesson is finished: day 1 .*Next \(tomorrow\): day 2/, 'finished today: tomorrow is day 2');
assert.match(done, /quiz 90%/);
assert.match(done, /opened Mr.Pete from this lesson page: day 4/, 'the page the learner came from is named');
assert.match(done, /Weakest skills: vocab 40, listening 44; strongest: grammar 52/);
assert.doesNotMatch(tutorContext(p, '#/settings', D), /opened Mr.Pete from/, 'only lesson pages count');
const trial = { ...base,
  recall: { welcome: { date:'2027-01-09', due:D, difficult:true, at:1, stage:0 } },
  practice: { ['mini-welcome/2027-01-09']: { label:'Welcome', response:'My private text', spoken:false, at:1, date:'2027-01-09' } },
};
const summary = tutorContext(trial, '#/mini/welcome', D);
assert.match(summary, /Denali restaurant English: 1\/60 stages, 0\/12 unit medals/);
assert.match(summary, /Due to review: 1\./);
assert.match(summary, /Target phrase: Would you like/);
assert.doesNotMatch(summary, /private text/);
assert.doesNotMatch(tutorContext(trial, '#/guide/invalid-title', D), /invalid-title|Current Denali unit/);
console.log('tutor context tests passed');

const { nextQuestion } = await import('../src/coachMemory');
const prompt = nextQuestion([], 'Water, please.');
const secondTry = nextQuestion(prompt, 'Water, please.', true);
assert.deepEqual(secondTry,prompt);
assert.equal(nextQuestion(secondTry,'Soup, please.').length,1);
assert.equal(nextQuestion(secondTry,'Soup, please.')[0].content,'Soup, please.');
const chat = [...prompt,{role:'assistant' as const,content:'Certainly.'}];
assert.equal(nextQuestion(chat,'Can I get ice?').length,3);
assert.equal(chat.length,2);
