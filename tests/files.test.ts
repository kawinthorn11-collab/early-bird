import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';

const names = readdirSync('src').filter((f) => /\.tsx?$/.test(f)).map((f) => f.replace(/\.tsx?$/, '').toLowerCase());
const dupes = names.filter((n, i) => names.indexOf(n) !== i);
assert.deepEqual(dupes, [], `src files that differ only in case clash on macOS and break imports: ${dupes.join(', ')}`);
console.log('files tests passed');
