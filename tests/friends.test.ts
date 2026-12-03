import assert from 'node:assert/strict';
import { isCode, newCode, ranked } from '../src/friendsApi';
import { readFileSync } from 'node:fs';

let seed = 1; const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const codes = Array.from({ length: 500 }, () => newCode(rand));
assert.ok(codes.every(isCode), 'every new code is 6 letters or digits the rules accept');
assert.ok(codes.every((c) => !/[01IO]/.test(c)), 'codes skip characters that look alike');
assert.ok(new Set(codes).size > 495, 'codes rarely repeat');
assert.ok(!isCode('abc123') && !isCode('ABCDE') && isCode('K7Q2XZ'));

const p = (week: number, streak: number, xp: number) => ({ week, streak, xp });
const order = ranked([{ id: 'a', profile: p(3, 9, 0) }, { id: 'b', profile: p(5, 1, 0) }, { id: 'c', profile: null }, { id: 'd', profile: p(3, 9, 50) }]).map((x) => x.id);
assert.deepEqual(order, ['b', 'd', 'a', 'c'], 'this week first, then streak, then XP; friends not yet confirmed last');

const rules = readFileSync('firestore.rules', 'utf8');
for (const m of ['profiles/{uid}', 'codes/{code}', 'requests/{id}', 'friends/{uid}/list/{other}']) assert.ok(rules.includes(`match /${m}`), `rules cover ${m}`);
assert.match(rules, /match \/codes\/\{code\} \{\s*allow get:/, 'codes can be looked up one at a time, never listed');
console.log('friends tests passed');
