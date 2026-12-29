import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { emptyProgress } from '../src/freshStart';
import { PICTURE_BOOKS } from '../src/bookCatalog';
import { bookMeanings, clozeSentence, exampleKey, hideRepeatedAnswer, pageWord, saveWord, savedWords, sentenceAt, wordKey, type Edition } from '../src/reading';
import { activeWord, spokenTokens, storyLines } from '../src/storyTiming';
import { storyDefinition, storyPronunciation } from '../src/storyAudio';
import { cardAudio, cardDefinition, cardRange, cardWord } from '../src/wordAudio';
import { storyClips } from '../scripts/books/story-clips.mjs';
import { storySupport } from '../scripts/tts/story-support.mjs';
import windows from '../content/story-clips.json';
import voices from '../content/story-voices.json';
import type { WordExample } from '../src/types';

const read=(file:string)=>JSON.parse(readFileSync(file,'utf8'));
const dictionary=read('public/books/meanings.json');
const {index,sentences,library}=storyClips();
assert.deepEqual(read('public/books/listening.json'),JSON.parse(JSON.stringify(library)), 'Regenerate the listening library with node scripts/books/story-clips.mjs');
assert.deepEqual(index,windows,'Regenerate the notebook cue index with node scripts/books/story-clips.mjs');
const manifest=storySupport();
assert.deepEqual(manifest.index,voices);
assert.ok(sentences>6500 && manifest.selected>2200);
const known=new Set<string>();
let total=0,pages=0,covered=0,recorded=0,words=0,number=0,originals=0;
for(const b of PICTURE_BOOKS) {
  const ed:Edition=read('public/books/'+b.id+'/pages.json');
  assert.equal(ed.timing?.length,b.pages,b.id);
  for(const [idx,text] of ed.pages.entries()) {
    const page=idx+1,source=b.id+'/'+page;
    const cs=ed.timing![idx];
    const items=Array.from(text.matchAll(spokenTokens));
    assert.equal(cs.length,items.length*2,source);
    assert.ok(cs.every((n,j)=>Number.isSafeInteger(n) && n>=0 && (!j||n>=cs[j-1])),source);
    const cues=storyLines(text,cs);
    assert.ok(cues.length,source);
    assert.equal(cues[0].first,0);
    assert.equal(cues.at(-1)?.last,items.length-1);
    for(const [k,cue] of cues.entries()){
      assert.ok(cue.range[0]>=0 && cue.range[1]>cue.range[0]);
      assert.ok(cue.range[0]<=cs[2*cue.first] && cue.range[1]>=cs[2*cue.last+1]);
      if(k) {
        assert.equal(cues[k-1].last+1,cue.first);
        assert.ok(cues[k-1].range[1]<=cue.range[0],source);
      }
      const card={book:b.id,page,word:items[cue.first][0],sentence:cue.line,meaning:''};
      const id=source+'|'+cue.line;
      assert.equal(cardAudio(card),'books/'+source+'.webm');
      if(!known.has(id)) assert.deepEqual(cardRange(card),cue.range);
      known.add(id);
      assert.equal(sentenceAt(text,items[cue.first].index!),cue.line);
      assert.equal(sentenceAt(text,items[cue.last].index!),cue.line);
    }
    for (const [i,tok] of items.entries()) {
      const a=cs[i*2],z=cs[i*2+1];
      assert.ok(z>a,source);
      assert.equal(activeWord(cs,(a+z)/200),i,source);
      total++;
      if(/^\d/.test(tok[0])) {number++;continue;}
      const key=wordKey(tok[0]);
      const override=ed.usages?.[page]?.[tok.index!]?.[key];
      const meaning=override??ed.senses?.[page]?.[key]??dictionary[key];
      const gloss=storyDefinition(meaning);
      const clip=storyPronunciation(key,meaning,'',b.id,page,override?1:undefined);
      if(gloss)covered++;
      if(gloss && clip)recorded++;
      if(b.original){
        assert.ok(gloss && clip,source+' '+key+' needs both a spoken meaning and a pronunciation');
        originals++;
      }
      words++;
    }
    for (const [at,meanings] of Object.entries(ed.usages?.[page]??{})) {
      const token=items.find(x=>x.index===Number(at))!;
      assert.deepEqual([wordKey(token[0])],Object.keys(meanings));
    }
    assert.equal(activeWord(cs,null),-1);
    assert.equal(activeWord(cs,-1),-1);
    assert.equal(activeWord(cs,(cs.at(-1)!+20)/100),-1);
    pages++;
  }
}
assert.equal(known.size,Object.keys(windows).length);
assert.ok(covered>=manifest.mentions);
assert.ok(recorded/words>.9);
assert.ok(originals>800);
assert.equal(activeWord(undefined,1),-1);
assert.deepEqual(storyLines('No timing.',[1,2]),[]);
assert.equal(sentenceAt('I met Dr. White. She helped.',11),'I met Dr. White.');
assert.equal(storyPronunciation('../bad','private','private','0000',1),undefined);
assert.equal(storyDefinition('This is a private invented meaning.'),undefined);

const book='0262',page=11;
const edition:Edition=read('public/books/'+book+'/pages.json');
const full=edition.pages[page-1];
const taps=Array.from(full.matchAll(/\bread\b/g),m=>m.index!);
assert.equal(taps.length,2);
const entries:WordExample[]=taps.map(offset=>{
  const sentence=sentenceAt(full,offset);
  const exact=edition.usages?.[page]?.[offset]?.read;
  const wordAt=exact ? offset-full.lastIndexOf(sentence,offset) : undefined;
  return {book,page,sentence,word:'read',meaning:exact??edition.senses![page].read,wordAt};
});
const [past,present]=entries;
assert.equal(past.sentence,present.sentence);
assert.notEqual(past.meaning,present.meaning);
assert.notEqual(cardWord(past),cardWord(present));
assert.equal(cardWord({...past,meaning:'I edited the meaning.'}),cardWord(past));
assert.equal(cardDefinition({...past,meaning:'I edited the meaning.'}),undefined);
assert.match(clozeSentence(present.sentence,'read',present.wordAt)!.before,/learned to $/);
assert.match(clozeSentence(past.sentence,'read')!.before,/Thomas $/);
assert.equal(hideRepeatedAnswer('I read, READ, reread and already knew.','read'),'I •••, •••, reread and already knew.');
assert.equal(hideRepeatedAnswer('I’m here because I\'m early.',"i'm"),'••• here because ••• early.');
assert.ok(!hideRepeatedAnswer(clozeSentence(present.sentence,'read',present.wordAt)!.before,'read').includes('Thomas read'));
for (const pair of [entries,entries.slice().reverse()]) {
  const p=emptyProgress();
  for(const entry of pair)saveWord(p,entry);
  assert.equal(savedWords(p).length,2);
  assert.notEqual(...savedWords(p).map(c=>exampleKey(c)) as [string,string]);
  for (const entry of pair){
    const match=bookMeanings(p,entry.word,book,page,entry.meaning,entry.wordAt).current!;
    assert.equal(match.meaning,entry.meaning);
    assert.equal(pageWord(p,entry.word,book,page,entry.wordAt),match);
  }
}
console.log(pages,'pages,',sentences,'sentences,',total,'timed tokens including',number,'numerals,',recorded,'of',words,'words with both voices,',covered,'with definitions,',originals,'Denali story words');
