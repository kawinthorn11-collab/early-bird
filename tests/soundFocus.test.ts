import assert from 'node:assert/strict';
import {statSync,readFileSync} from 'node:fs';
import {emptyProgress} from '../src/freshStart';
import {validJourney,joinJourney} from '../src/journey';
import {soundCards,soundPrompt,soundTopic,safePromptLine,soundHistory,reviewCard,markSound,sampleOf,soundSummary} from '../src/soundFocus';
import {lines} from '../src/voiceLessons';
import {recordingCues} from '../src/wordCues';
import {labSamples} from '../src/drillMedia';
import {counterReport} from '../src/counterStats';
import {makeReport} from '../src/journeyReport';
import {validDeck} from '../src/notionDeck';
import {addDays,todayISO} from '../src/dates';
import lex from '../content/voice-lex.json';

const every=lines.map(l=>soundCards(l));
const all=every.flat(),distinct=new Set(all.map(c=>c.id));
assert.equal(lines.length,306);
assert.equal(distinct.size,all.length);
assert.equal(new Set(labSamples).size,18);
for(const [f,n] of [['stress',283],['link',222],['end',306]] as const){
  assert.equal(every.filter(cards=>cards.some(c=>c.feature===f)).length,n);
}
assert.match(readFileSync('public/cmudict-LICENSE.txt','utf8'),/Carnegie Mellon University/);
assert.match(lex.source,/github.com\/cmusphinx\/cmudict/);
for(const [i,cards] of every.entries()){
  const line=lines[i],timing=recordingCues(line.src)!;
  for(const c of cards){
    assert.equal(c.source,line.id);
    assert.equal(c.choices.filter(x=>x===c.correct).length,1);
    assert(c.choices.length>=2&&c.choices.length<=5);
    assert.equal(new Set(c.choices).size,c.choices.length);
    assert(c.audio[0]>=0&&c.audio[1]<=Math.round(100*timing.duration));
    assert(c.audio[0]<=timing.marks[c.first*2]&&c.audio[1]>=timing.marks[c.last*2+1],c.id);
    assert(c.audio[1]-c.audio[0]>=12);
    assert.equal(c.last-c.first,c.feature==='link'?1:0);
    if(c.feature==='stress')assert.deepEqual(c.choices,Array.from({length:c.choices.length},(_,i)=>String(i+1)));
    else for(const word of c.choices){
      assert(labSamples.includes(sampleOf(word)));
      assert.notEqual(c.target.split(' ')[0].toLowerCase(),word);
    }
  }
}
for(const f of labSamples)assert(statSync('public/'+f).size>1000);
const [welcome]=lines;
const stress=every[0][0],end=every[0].find(c=>c.feature==='end')!,link=every[0].find(c=>c.feature==='link')!;
assert.equal(stress.target,'table');
assert.equal(stress.correct,'1');
assert.equal(end.correct,'meal');
assert.equal(link.target,'get a');
assert.equal(link.key,'T');
assert.equal(soundCards(welcome,[],true)[0].feature,'link');
assert.equal(soundCards(welcome,['get'])[0].first,2);
assert.equal(reviewCard(lines,soundTopic(link))?.id,link.id);
assert.equal(reviewCard(lines,'phonics:link:welcome:20000'),undefined);
assert.deepEqual(soundCards({...welcome,src:'../x'}),[]);
assert.deepEqual(soundCards({...welcome,line:'One'}),[]);
assert(!soundPrompt(stress).includes(welcome.line));
assert(!soundPrompt(soundCards(welcome,['PRIVATE'])[0]).includes('PRIVATE'));
assert.equal(safePromptLine('Could we get a table for four?\nX',link),'Could we get a table for four?');
assert.equal(safePromptLine('We booked the table last week.',stress),'We booked the table last week.');
for(const bad of ['table.','Could we get another seat?','The table is on my timetable app','A table by the table?','<a href="#">Table</a>','Put it on the table. https://bad.example/\n']) {
  if(bad.startsWith('Put'))assert.equal(safePromptLine(bad,stress),'Put it on the table.');
  else assert.equal(safePromptLine(bad,stress),null);
}
const p=emptyProgress(),at=new Date(2026,11,31,12).getTime(),day=todayISO(at);
assert(!markSound(p,link,'invalid',1,false,at));
assert(!markSound(p,link,link.correct,0,false,at));
assert(!markSound(p,link,link.correct,NaN,false,at));
assert(markSound(p,link,'food',1,false,at));
assert(!markSound(p,link,link.correct,1,false,at+1));
assert(markSound(p,stress,stress.correct,1,false,at+2));
assert(markSound(p,end,end.correct,1,true,at+3));
assert.equal(soundHistory(p,day).got,1);
assert.equal(counterReport(p,7,day).now.once.n,0);
assert(validJourney(p.journey));
assert(!/food|table|meal|PRIVATE|transcript|blob/.test(JSON.stringify(p.journey)));
const deck=makeReport(p,day);
const speech=deck.sections.find(s=>s.id==='speech')!;
assert(validDeck({date:day,sections:[speech]}));
assert(speech.items.some(i=>i.path==='/lab/welcome/end/4'));
const next=at+86400000;
assert(markSound(p,end,end.correct,1,false,next));
assert(markSound(p,link,link.correct,2,false,next+1));
assert.equal(soundHistory(p,todayISO(next)).retry,soundTopic(link));
assert.equal(soundSummary([...p.journey!.log!].reverse()).retry,soundTopic(link));
assert(markSound(p,link,link.correct,1,false,next+86400000));
assert.equal(soundHistory(p,addDays(day,2)).retry,undefined);
assert.equal(soundHistory(p,addDays(day,17)).n,0);
assert.equal(joinJourney(p.journey,p.journey).log!.length,6);
console.log('Sound practice • '+all.length+' cue windows, audio pairs, daily attempts, private review links and bounded AI replies');
