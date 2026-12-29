// Run from the project root. Pass a key to regenerate one take.
import { existsSync, readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { audioKey } from '../lib.mjs';

// Slow down contrast sets. Hyphens are visual syllable guides, not part of the words.
const coaching = new Map([
  ['Ba-na-na. Com-pu-ter. U-ni-ver-si-ty.', 'Banana. Computer. University.'],
  ['The sound at the start of zoo is voiced, but the sound at the start of Sue is voiceless.', 'The sound at the start of zoo is voiced, but the sound at the start of Sue is voiceless.'],
  ['This is a record. Please record it.', 'This is a [record](/ɹˈɛkɚd/). Please [record](/ɹɪkˈɔɹd/) it.'],
  ['First time, I use "a". Second time, I use "the".', 'First time, I use [a](/ˈA/). Second time, I use [the](/ðˈi/).'],
]);
// Keep pairs together. Reading isolated words introduces a leading vowel in several voices.
const pairs = new Set(['Sip, zip. Sue, zoo. Rice, rise.','Sea, see. Right, write. Know, no.',
  'Sheep, ship. Cheap, chip.','Ship, sheep. Full, fool. Bad, bed.','Pin, bin. Fan, van. Tie, die.']);
const spoken = text => (coaching.get(text) ?? text)
  .replace(/\bAI\b/g, 'A I').replace(/\bIPA\b/g, 'I P A').replace(/\bWHO\b/g, 'W H O')
  .replace(/\bOTP\b/g, 'O T P').replace(/\b5W1H\b/g, 'five W, one H')
  .replace('Room 301', 'Room three oh one').replace('after 1066', 'after ten sixty-six')
  .replace('2025 is 2568', 'twenty twenty-five is twenty-five sixty-eight')
  .replace('Kim (2021)', 'Kim, twenty twenty-one');

export function campusJobs() {
  const takes = new Map();
  const voices = ['liam', 'will', 'brian', 'george'];
  for (const file of readdirSync('content/courses').filter(f=>f.endsWith('.json')).sort()) {
    const {units} = JSON.parse(readFileSync('content/courses/'+file,'utf8'));
    for (const unit of units) {
      if (!unit.say?.length) throw Error('Missing shadowing lines in '+unit.id);
      for (const line of unit.say) {
        const key = audioKey('campus', line);
        const text = spoken(line);
        if (takes.has(key) && takes.get(key).text!==text) throw Error('Two lines use '+key);
        const contrast=pairs.has(line);
        const voice = line.startsWith('Sheep, ship.') ? 'brian'
          : coaching.has(line) || contrast ? 'liam' : voices[key.charCodeAt(key.length-1)%voices.length];
        takes.set(key, {voice,text,out:'public/bu/'+key+'.webm',bitrate:24,
          ...(coaching.has(line)?{speed:0.82}:contrast?{speed:0.87}:{})});
      }
    }
  }
  return takes;
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  mkdirSync('public/bu',{recursive:true});
  const jobs = campusJobs();
  const keys = process.argv.slice(2);
  if (keys.some(k=>!jobs.has(k))) throw Error('Unknown key');
  console.log(JSON.stringify(keys.length ? keys.map(k=>jobs.get(k)) : [...jobs.values()].filter(j=>!existsSync(j.out))));
}
