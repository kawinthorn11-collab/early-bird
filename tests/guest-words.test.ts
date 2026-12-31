import assert from 'node:assert/strict';
import {guestAudio,guestWords,matchesPhrase,restaurantPhrase,restaurantPhrases} from '../src/guestWords';
import {emptyProgress} from '../src/freshStart';
import {exampleKey,saveWord,savedWords} from '../src/reading';
import {finishWord,starterWords,wordQuestion} from '../src/wordRound';
import {guestFiles} from '../src/guestPack';
import {memoryStep,scheduleWord} from '../src/wordMemory';
import {todayISO,addDays} from '../src/dates';
import {normalize} from '../src/answerTools';
import {validJourney} from '../src/journey';

const p=emptyProgress(),today=todayISO();
assert.deepEqual(guestWords(p),{all:[],due:[]});
assert.equal(restaurantPhrase('__proto__'),undefined);
assert.equal(restaurantPhrase('../welcome'),undefined);
for(const item of starterWords)saveWord(p,item);
assert.equal(guestWords(p).all.length,0);
for(const item of restaurantPhrases){
  assert(matchesPhrase(item));
  assert(!matchesPhrase({...item,word:'unrelated'}));
  assert(!matchesPhrase({...item,scene:'../../'+item.scene}));
  assert(!guestAudio.cardAudio({...item,sentence:'My private sentence.'}));
  assert(!guestAudio.cardDefinition({...item,meaning:'My private sense.'}));
  const copy=restaurantPhrase(item.scene)!;
  assert.notEqual(item,copy);
  saveWord(p,copy);saveWord(p,item);
}
const before=guestWords(p);
assert.equal(before.all.length,60);
assert.equal(before.due.length,60);
for(const card of before.all){
  assert(guestFiles.includes(guestAudio.cardDefinition(card)!));
  assert(guestFiles.includes(guestAudio.cardAudio(card)!));
  const test={...card};
  let d=today;
  for(const action of ['meaning','context','recall','use','recall'] as const){
    for(const seed of ['one','two','three','four','five']){
      const q=wordQuestion(test,seed,restaurantPhrases);
      assert.equal(q.method,action);
      if(['meaning','context'].includes(action)){
        assert.equal(q.choices.length,3);
        assert.equal(new Set(q.choices.map(normalize)).size,3);
        assert.equal(q.choices.filter(c=>c===q.answer).length,1);
        assert(q.choices.every(c=>!/[ก-๙]/.test(c)));
      }else assert.equal(q.choices.length,1);
    }
    test.memory=scheduleWord(test,'good',action,d);
    d=addDays(d,Math.max(8,test.memory.gap));
  }
  assert.equal(memoryStep(test),5);
}
const [one,two,three,four]=before.due;
const snapshot=structuredClone(one);
finishWord(p,one,'meaning',true,false);
assert.equal(memoryStep(one),1);
assert.equal(one.due,addDays(today,1));
assert.equal(guestWords(p).due.length,59);
const after=structuredClone(p);
finishWord(p,snapshot,'meaning',false,false);
assert.deepEqual(p,after);
finishWord(p,two,'meaning',false,false);
assert(two.difficult);
finishWord(p,three,'meaning',true,true);
assert.equal(memoryStep(three),0);
assert.equal(three.stage,0);
const legacy={...three,stage:2,memory:undefined};
assert.equal(memoryStep({...legacy,memory:scheduleWord(legacy,'hard','context',today)}),1);
assert.equal(three.due,addDays(today,1));
assert.equal(wordQuestion(three,'retry',restaurantPhrases).method,'meaning');
const withHelp=scheduleWord(one,'hard','context',addDays(today,1));
assert.equal(memoryStep({...one,memory:withHelp}),1);
assert.equal(withHelp.gap,1);
assert.equal(p.journey?.log?.length,3);
assert(validJourney(p.journey));
assert.equal(p.journey!.log!.filter(e=>e.help==='hint').length,1);
assert(p.journey!.log!.every(e=>e.kind==='memory'&&!e.guest&&e.topic==='word:meaning'));
assert.equal(guestWords(p).due.length,57);
assert.equal(guestWords(p,addDays(today,1)).due.length,60);
const stale=structuredClone(four);
four.sentence='This sentence is different.';
finishWord(p,stale,'meaning',true,false);
assert.equal(four.memory,undefined);
assert(!guestWords(p).all.includes(four));
p.bookWords![exampleKey(four)]={removed:true,at:Date.now()};
finishWord(p,four,'meaning',true,false);
assert.equal(p.journey!.log!.length,3);
assert.equal(guestWords(p).all.length,59);
assert.equal(savedWords(p).length,59+starterWords.length);
console.log('Denali word deck • 60 saved cards, English answers, 1500 task variants, all FSRS steps, hints, privacy and duplicate protection');
