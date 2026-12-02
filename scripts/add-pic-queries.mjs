// node scripts/add-pic-queries.mjs queries.json — adds {"ID": [5 search terms]} to content/b2/pics-queries.json, one line per episode
import { readFile, writeFile } from 'node:fs/promises';

const file = 'content/b2/pics-queries.json';
const add = JSON.parse(await readFile(process.argv[2], 'utf8'));
for (const [id, q] of Object.entries(add)) if (!/^[A-Z]\d+$/.test(id) || !Array.isArray(q) || q.length !== 5) throw new Error(`bad entry ${id}`);
const all = { ...JSON.parse(await readFile(file, 'utf8')), ...add };
const lines = Object.entries(all).map(([k, v]) => ` ${JSON.stringify(k)}: ${JSON.stringify(v).replace(/","/g, '", "')}`);
await writeFile(file, `{\n${lines.join(',\n')}\n}\n`);
console.log(`queries: ${Object.keys(add).join(' ')}`);
