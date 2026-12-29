// Record definitions separately from the target word so quizzes can play clues safely.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { audioKey } from '../lib.mjs';

const read=file=>JSON.parse(readFileSync(file,'utf8'));
const sayGloss=line=>line.replace(/[“”]/g,'"').replace(/’/g,"'")
  .replace(' AI ',' A.I. ').replace(/\bTV\b/g,'T V')
  .replace('1920s','nineteen twenties').replace('1929','nineteen twenty-nine').replace('1930s','nineteen thirties')
  .replace('label CE','label C E').replace('as AD','as A D')
  .replace('word "the"','word [the](/ðˈi/)').replace('word "a"','word [a](/ˈA/)')
  .replace('marks like these ( )','round brackets');
// Isolated homographs need the stress of the sense used in the example.
const stress=new Map([
  ['refuse','[refuse](/ɹɪfjˈuz/)'], ['excuse','[excuse](/ɪkskjˈus/)'],
  ['increase','[increase](/ɪnkɹˈis/)'], ['present','[present](/pɹˈɛzənt/)'],
  ['contrast','[contrast](/kˈɑntɹæst/)'], ['et al.','[et](/ˈɛt/) [al](/ˈæl/)'],
]);
const sayWord=line=>(stress.get(line.toLowerCase())??line).replace(/’/g,"'")
  .replace(/\b(AI|ASAP|CV|DOI|GPA|IPA)\b/g,m=>m.split('').join('.')+'.')
  .replace('Q&A','Q and A').replace('5W1H','five W, one H').replace('SCAMPER','Scamper')
  .replace('SMART goal','smart goal').replace('n.d.','N.D.').replace('Figure 1','Figure one')
  .replace('et al.', 'et al');
const end=line=>/[.?!]$/.test(line)?line:line+'.';

export function termSupport() {
  const vocab=read('content/campus-vocabulary.json');
  const gloss=new Map(), words=new Map();
  function addWord(word,sentence) {
    const verb=word.toLowerCase()==='contrast' && sentence?.startsWith('We contrast ');
    const w=verb?audioKey('bu-word-line',word.toLowerCase()+'|'+sentence):audioKey('bu-word',word.toLowerCase());
    const term=end(verb?'[contrast](/kəntɹˈæst/)':sayWord(word));
    if (words.has(w) && words.get(w).text.toLowerCase()!==term.toLowerCase()) throw Error('Two words use '+w);
    words.set(w,{voice:'liam',text:term,out:'public/pronounce/'+w+'.webm',bitrate:24,speed:0.91,pronunciation:true});
  }
  function add(word,meaning,sentence) {
    const g=audioKey('bu-gloss',meaning);
    const def=end(sayGloss(meaning));
    if (gloss.has(g) && gloss.get(g).text!==def) throw Error('Two definitions use '+g);
    gloss.set(g,{voice:['liam','will','brian'][g.charCodeAt(g.length-1)%3],text:def,out:'public/gloss/'+g+'.webm',bitrate:24});
    addWord(word,sentence);
  }
  for (const file of readdirSync('content/courses').filter(f=>f.endsWith('.json')).sort()) {
    for (const unit of read('content/courses/'+file).units) {
      for (const [label] of unit.vocab) {
        const key=label.toLowerCase();
        const [meaning,sentence,focus=label]=vocab[unit.id+':'+key]??vocab[key];
        add(focus,meaning,sentence);
      }
    }
  }
  for (const {cue,gloss} of Object.values(read('content/campus-listening.json'))) add(cue,gloss);
  // Core lessons and restaurant scenes already supply separate meaning takes.
  for (const {focus} of [...Object.values(read('content/b2/fieldwork.json')), ...read('content/diner.json').orders,
    ...Object.values(read('content/shift-listening.json'))]) addWord(focus);
  const index={gloss:[...gloss.keys()].sort(),words:[...words.keys()].sort()};
  return {gloss,words,index};
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [mode,...keys]=process.argv.slice(2);
  const {gloss,words,index}=termSupport();
  if (mode==='index') {
    writeFileSync('content/campus-voices.json', JSON.stringify(index)+'\n');
  } else {
    const jobs=mode==='gloss'?gloss:mode==='words'?words:null;
    if (!jobs || keys.some(k=>!jobs.has(k))) throw Error('Use gloss, words or index and valid voice keys.');
    mkdirSync(mode==='gloss'?'public/gloss':'public/pronounce',{recursive:true});
    console.log(JSON.stringify(keys.length ? keys.map(k=>jobs.get(k)) : [...jobs.values()].filter(job=>!existsSync(job.out))));
  }
}
