import assert from 'node:assert/strict';
import { emptyProgress } from '../src/freshStart';
import { mergeProgress } from '../src/syncMerge';
import { mergeCoachMemory } from '../src/coachMerge';
import { topicSummary } from '../src/coachTopics';
import {
  chatRequest, clearCoachMemory, coachContext, conversation, extractMistakesFromReply,
  getMemory, hydrateCoachMemoryFromProgress, learningMemory, recordCoachEpisode, recordCoachMistake, recordStudyTopics,
  removeCoachEpisode, removeCoachMistake, resolveCoachMistake, setMemory, setChat, toSyncedCoachMemory,
  type ChatLine,
} from '../src/coachMemory';
import { tutorContext, tutorLesson } from '../src/tutorContext';

const user = 'example-run', other='another';
const get = () => getMemory(user);
const sync = () => toSyncedCoachMemory(get());
const example: ChatLine[] = [
  {role:'user',content:'At table two, the reservation name is SampleGuest.'},
  {role:'assistant',content:'Welcome.'},
  {role:'user',content:'A refill for SampleGuest at test@example.org'},
  {role:'assistant',content:'Sure.'},
  {role:'user',content:'Check the bill.'},
  {role:'assistant',content:'Of course.'},
];
assert.equal(topicSummary(example.slice(0,5)), '');
const summary=topicSummary(example);
assert.match(summary,/drinks and refills/);
assert.match(summary,/seating/);
assert.match(summary,/bill/);
assert.doesNotMatch(summary,/SampleGuest|@|test/);
assert.equal(topicSummary(example.slice(0,2), true),'Welcoming and seating guests');
assert.equal(topicSummary([{role:'user',content:'name and address'},{role:'assistant',content:'email'}], true),'');
assert.equal(topicSummary(example.map((m,i)=> i===3?{...m,skipTopic:true}:m)), '');
const flagged=example.map((m,i)=>i===5?{...m,topicSaved:true}:m);
assert.equal(topicSummary(flagged, true),'');
assert.equal(topicSummary([...flagged,...example]),summary);
assert.deepEqual(chatRequest(flagged, false).messages,example);

const p=emptyProgress();
assert.equal(topicSummary([{role:'user',content:'I feel stress at work'},{role:'assistant',content:'Okay'}],true),'');
assert.equal(topicSummary([{role:'user',content:'What is word stress?'},{role:'assistant',content:'Okay'}],true),'Pronunciation and shadowing');
const multi='separate';
recordStudyTopics(summary,multi);
recordStudyTopics(summary,multi);
assert.deepEqual(getMemory(multi).episodes.map(e=>e.summary),summary.split(' · '));
assert.equal(getMemory(multi).episodes.length,3);
assert.ok(!JSON.stringify(getMemory(multi)).includes('SampleGuest'));
const legacy=hydrateCoachMemoryFromProgress('legacy',{ remember:false, updatedAt:500 });
assert.equal(legacy.corrections,false);
recordStudyTopics(summary,'legacy');
recordCoachMistake({pattern:'not allowed',wrong:'I am agree',fix:'I agree'},'legacy');
assert.equal(getMemory('legacy').episodes.length,0);
assert.equal(getMemory('legacy').mistakes.length,0);
assert.equal(conversation('legacy',true).memory.corrections,false);
assert.equal(learningMemory('legacy',{...p,coachMemory:{corrections:true,updatedAt:10000}}).corrections,false);
const separated = 'independent';
setMemory(separated,{...getMemory(separated),remember:false,corrections:true});
recordStudyTopics(summary,separated);
assert.equal(getMemory(separated).episodes.length,0);
for(const wrong of ['We am agree.','I am agree.','I am agree.']) {
  recordCoachMistake({pattern:'agree',wrong,fix:'I agree.'},separated);
}
const active=learningMemory(separated,p);
assert.equal(active.corrections,true);
assert.deepEqual(active.mistakes.map(m=>m.count),[2,1]);
assert.ok(!JSON.stringify(active.mistakes.map(m=>m.id)).includes('agree'));
setMemory(separated,{...getMemory(separated),corrections:false,remember:true});
recordStudyTopics(summary,separated);
assert.equal(learningMemory(separated,p).corrections,false);
assert.equal(getMemory(separated).episodes.length,3);
assert.doesNotMatch(tutorContext({...p,coachMemory:toSyncedCoachMemory(getMemory(separated))}), /Active mistake patterns/);
for(const question of ['I am a server. In English, give me one polite question.', 'Please explain drinks.', 'My name is Bob.', 'Call 083-123-4567.', 'secret@test.invalid']) {
  assert.equal(extractMistakesFromReply(question, 'Better: Please have a drink.', 'test', user),false,question);
}
assert.equal(extractMistakesFromReply('Call me tomorrow.','Better: Call 083-123-4567.', 'test', user),false);

assert.equal(tutorLesson('#/ep/C01/secret'),undefined);
assert.equal(tutorLesson('#/ep/C01?a=1'),undefined);
assert.equal(tutorLesson('#/mock/C01'),undefined);
assert.equal(tutorLesson('#/ep/C01/minute')?.id,'C01');
assert.match(tutorContext(p,'#/ear/C01'),/opened Mr.Pete from this lesson/);
assert.match(tutorContext(p,'#/shift-loop/welcome'),/Target phrase/);
assert.match(tutorContext(p,'#/shift-loop/rescue/welcome'),/Target phrase/);
assert.match(tutorContext(p,'#/read/9101/2'),/Current book: A Glass of Water .*page 2/);
assert.doesNotMatch(tutorContext(p,'#/read/9101/3254'),/page 3254/);
assert.doesNotMatch(tutorContext(p,'#/read/a-private-name'),/a-private-name/);
setMemory(user,{...get(),nickname:'SampleGuest'});
setChat(user, example);
recordCoachEpisode(summary,['chat'],user);
recordCoachEpisode(summary,['session'],user);
assert.equal(get().episodes.length,1);
assert.equal(getMemory(other).nickname,'');
assert.equal(getMemory(other).episodes.length,0);
assert.deepEqual(conversation(user,true).messages,[]);
assert.equal(conversation(user,true).memory.nickname,'');
assert.doesNotMatch(JSON.stringify(sync()),/test@example/);
assert.match(coachContext(p,get(),'#/read/9101',true),/drinks and refills/);
assert.doesNotMatch(coachContext(p,{...get(),remember:false},'',true),/drinks and refills/);
assert.doesNotMatch(coachContext(p,get()),/drinks and refills/);
assert.equal(extractMistakesFromReply('How do I ask for a refill?', 'Better: Could I get more water?', 'test', user),false);
assert.equal(extractMistakesFromReply('I agree!', 'Better: I agree.', 'test', user),false);
assert.equal(extractMistakesFromReply('I am agree with you.', 'Better: I agree with you.', 'test', user),true);
assert.equal(get().mistakes[0].wrong,'I am agree with you.');
assert.doesNotMatch(coachContext({...p,coachMemory:sync()},{...get(),corrections:false},'',true), /I agree with you/);
const full = coachContext(p, {...get(),notes:'N'.repeat(480),
  mistakes:Array.from({length:5},()=>({...get().mistakes[0],wrong:'W'.repeat(180),fix:'F'.repeat(180)})),
  recent:'R'.repeat(430),
}, '#/ep/G02', true);
assert.ok(full.length<=3400);
assert.match(full,/opened Mr.Pete from this lesson/);
const old = sync();
const key = get().mistakes[0].id;
resolveCoachMistake(key,true,user);
const solved = sync();
assert.ok(mergeCoachMemory(solved,old).mistakes?.[0].resolved);
assert.ok(mergeCoachMemory(old,solved).mistakes?.[0].resolved);
removeCoachMistake(key,user);
removeCoachEpisode(get().episodes[0].id,user);
const clean = sync();
assert.doesNotMatch(JSON.stringify(clean),/I agree|drinks|refills/);
for(const [a,b] of [[clean,old],[old,clean],[clean,solved]]) {
  const joined = mergeProgress({...p,coachMemory:a},{...p,coachMemory:b}).coachMemory!;
  assert.equal(joined.mistakes,undefined);
  assert.equal(joined.episodes,undefined);
  assert.equal(hydrateCoachMemoryFromProgress(user,b).episodes.length,0);
  assert.deepEqual(mergeCoachMemory(joined,a),joined);
}
recordCoachMistake({pattern:'A new one',wrong:'one water',fix:'one glass of water'},user);
recordCoachEpisode(summary,[],user);
assert.equal(mergeCoachMemory(clean,sync()).episodes?.length,1,'can deliberately study the same topic again');
assert.equal(mergeCoachMemory(old,sync()).mistakes?.length,1);
const beforeClear=sync();
setMemory(user,{...get(),remember:false,corrections:false});
assert.equal(extractMistakesFromReply('I am agree', 'Better: I agree.', 'test', user), false);
clearCoachMemory(user);
assert.equal(get().remember,false);
assert.equal(get().corrections,false);
assert.equal(conversation(user,false).messages.length,0);
for(const mixed of [mergeCoachMemory(sync(),beforeClear),mergeCoachMemory(beforeClear,sync())]){
  assert.equal(mixed.nickname,'');
  assert.equal(mixed.episodes,undefined);
  assert.equal(mixed.mistakes,undefined);
  assert.deepEqual(mergeCoachMemory(mixed,beforeClear),mixed);
}
setChat(other, example);
hydrateCoachMemoryFromProgress(other,sync());
assert.equal(conversation(other,false).messages.length,0);
console.log('coach history, account isolation, disabled categories, topic-only summaries, retries and cross-device deletion passed');
