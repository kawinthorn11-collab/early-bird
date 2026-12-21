import assert from 'node:assert/strict';
import * as full from '../src/b2';
import * as compact from '../src/studyOutline';
import { ALL_PAIRS } from '../src/gamePool';

assert.deepEqual(compact.episodes, full.episodes.map(({ scenes, notes, quiz, rehearsals, ...e }) => e));
assert.deepEqual(compact.mocks, full.mocks.map(({ sections, ...m }) => m));
const examples = full.episodes.flatMap(e => e.scenes.flatMap(s => s.k === 'examples'
  ? s.items.map(([en]) => en.replace(/\*\*/g, '').trim().toLowerCase()) : []));
const source = new Set(examples);
assert.ok(ALL_PAIRS.length > 100);
assert.ok(ALL_PAIRS.every(pair => source.has(pair.en.toLowerCase())));
console.log('lesson summaries and game phrases match the course');
