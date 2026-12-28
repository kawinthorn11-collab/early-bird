// Run from the project root and pipe into scripts/tts/kokoro_tts.py.
// Keep customer and model voices distinct within every exchange.
import {readFileSync} from 'node:fs';
const scenes = JSON.parse(readFileSync('content/shift.json','utf8'));
const turns = JSON.parse(readFileSync('content/shift-followup.json','utf8'));
const jobs = scenes.flatMap(({id}) => ['line','answer'].map(part => ({
  voice: part === 'line' ? 'will' : 'liam',
  text: turns[id][part],
  out: 'public/denali/shift/' + id + '-next-' + part + '.webm',
  bitrate: 24,
})));
console.log(JSON.stringify(jobs));
