import assert from 'node:assert/strict';
import { exerciseInstruction } from '../server/api.mjs';

for (const mode of ['feedback', 'continue']) {
  const customer = exerciseInstruction(mode, 'guest');
  assert.match(customer, /the learner IS the server/i);
  assert.match(customer, /paying customer/i);
  assert.match(exerciseInstruction(mode, 'coworker'), /another member of staff/i);
  assert.equal(exerciseInstruction(mode, 'other'), exerciseInstruction(mode));
}
assert.match(exerciseInstruction('customer'), /one short spoken sentence/i);
assert.equal(exerciseInstruction('unknown', 'guest'), undefined);
assert.equal(exerciseInstruction('meaning', 'guest'), exerciseInstruction('meaning'));
assert.match(exerciseInstruction('meaning'), /simple English/i);
console.log('AI practice roles and English-only word instructions passed');
