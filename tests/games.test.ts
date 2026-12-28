import assert from 'node:assert/strict';
import { cardsFor, ALL_PAIRS, buildable, missedWords, poolFor, shuffle, tiles, typedScore } from '../src/gamePool';
import { earnedFood } from '../src/petCare';
import { mergeProgress } from '../src/syncMerge';
import { emptyProgress } from '../src/store';
import { existsSync } from 'node:fs';
import { episodes } from '../src/b2';

assert.ok(ALL_PAIRS.length > 500, `the lessons give plenty of phrases (${ALL_PAIRS.length})`);
assert.ok(ALL_PAIRS.every((x) => x.en && /[\u0E00-\u0E7F]/.test(x.th) && !x.en.includes('**')), 'every phrase has a real Thai meaning');
assert.equal(new Set(ALL_PAIRS.map((x) => x.en.toLowerCase())).size, ALL_PAIRS.length, 'no phrase twice');
assert.ok(ALL_PAIRS.filter(buildable).length > 300, 'enough sentences for the builder');

for (const kind of ['match','build','dictation','rush'] as const) {
  const cards = cardsFor({},'en',kind);
  assert.ok(cards.length >= 20);
  assert.ok(cards.every(item=>item.lang==='en' && !/[ก-๙]/.test(item.meaning) && existsSync('public/'+item.src)));
  assert.equal(new Set(cards.map(item=>item.en.toLowerCase())).size, cards.length);
  assert.equal(new Set(cards.map(item=>item.meaning.toLowerCase())).size, cards.length);
  if (kind==='dictation'||kind==='build') assert.ok(cards.every(item=>item.en===item.line));
  if (kind==='build') assert.ok(cards.every(buildable));
  assert.ok(cardsFor({},'th',kind).every(item=>item.lang==='th' && /[ก-๙]/.test(item.meaning)));
}
const fresh = poolFor({});
assert.ok(fresh.length >= 40, 'a new learner still gets a full pool');
const e = episodes[5];
const mine = poolFor({ b2: { start: '2026-12-01', eps: { [e.id]: { done: '2026-12-01', best: 80 } } } }, 1);
assert.ok(mine.every((x) => x.ep === e.id), 'finished lessons are what you play');

assert.equal(typedScore('I gotta run. See you tomorrow!', "i gotta run see you tomorrow"), 1, 'case and punctuation do not count');
assert.ok(typedScore('I gotta run. See you tomorrow!', 'I got to run see you tomorrow') < 0.85, 'a different word is caught');
assert.deepEqual(missedWords('Take it easy.', 'take easy'), ['it']);
assert.deepEqual(missedWords('We had had lunch.', 'we had lunch'), ['had']);
assert.ok(typedScore('I had tea.', 'Tea had I.') < 1);
assert.deepEqual(tiles('Catch you later!'), ['Catch', 'you', 'later!'], 'punctuation stays on its word');
assert.deepEqual([...shuffle([1, 2, 3, 4])].sort(), [1, 2, 3, 4]);

const p = { ...emptyProgress(), days: { '2026-12-04': { xp: 0, done: ['game-match', 'game-rush'] }, '2026-12-05': { xp: 0, done: ['game-match'] } } };
assert.equal(earnedFood(p).filter((f) => f.emoji === '🍬').length, 3, 'one sweet per game per day');
const a = { ...emptyProgress(), games: { match: { best: 80, plays: 3 } } }, b = { ...emptyProgress(), games: { match: { best: 60, plays: 5 }, rush: { best: 40, plays: 1 } } };
assert.deepEqual(mergeProgress(a, b).games, { match: { best: 80, plays: 5 }, rush: { best: 40, plays: 1 } }, 'best scores survive syncing');
console.log('games tests passed');
