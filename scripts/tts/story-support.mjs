// Extra recorded clues for early readers and Work & Travel stories.
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {audioKey} from '../lib.mjs';
import {termSupport} from './term-support.mjs';

const read=f=>JSON.parse(readFileSync(f,'utf8'));
const pronounced=new Map([
  ['a','[a](/ˈA/)'],['i','[I](/ˈI/)'],['the','[the](/ðˈi/)'],['of','[of](/ˈʌv/)'],
  ['are','[are](/ˈɑɹ/)'],['and','[and](/ˈænd/)'],['an','[an](/ˈæn/)'],['am','[am](/ˈæm/)'],
  ['us','[us](/ˈʌs/)'],['mr','Mister'],['does','[does](/dˈʌz/)'],['do','[do](/dˈu/)'],
  ['ms','[Ms](/mˈɪz/)'],['bow','[bow](/bˈO/)'],['lead','[lead](/lˈid/)'],['desert','[desert](/dˈɛzəɹt/)'],
  ['wind','[wind](/wˈɪnd/)'],['wound','[wound](/wˈund/)'],['tears','[tears](/tˈɪɹz/)'],
  ['live','[live](/lˈɪv/)'],['use','[use](/jˈuz/)'],['used','[used](/jˈuzd/)'],
  ['read','[read](/ɹˈid/)'],['close','[close](/klˈOs/)'],['excuse','[excuse](/ɪkskjˈuz/)'],
  ['usa','U S A'],['dr','D R'],['dj','D J'],['tv','T V'],['ok','okay'],
  ['resume','[résumé](/ɹˈɛzəmˌA/)'],['refill','[refill](/ɹifˈɪl/)'],['reuse','[reuse](/ɹijˈuz/)'],
  ['record','[record](/ɹˈɛkəɹd/)'],['row','[row](/ɹˈO/)'],['polish','[polish](/pˈɑlɪʃ/)'],
  ['neigh','[neigh](/nˈA/)'],['meh','[meh](/mˈɛ/)'],['moo','[moo](/mˈu/)'],
  ['woof','[woof](/wˈʊf/)'],['cluck','[cluck](/klˈʌk/)'],['shhh','[shhh](/ʃʃ/)'],
  ['shiba','[Shiba](/ʃˈibə/)'],['café','cafe'],['whaaat','What?'],
]);
const specific=new Map([
  ['to write down or save information for later','[record](/ɹɪkˈɔɹd/)'],
  ['looked at written words and understood them in the past','[read](/ɹˈɛd/)'],
  ['fasten something so that it stays shut','[close](/klˈOz/)'],
  ['stop a business from operating','[close](/klˈOz/)'],
  ['still burning and hot','[live](/lˈIv/)'],
  ['wrapped something around another object','[wound](/wˈWnd/)'],
  ['passed something through a tool by turning it','[wound](/wˈWnd/)'],
  ['pulls something away with great force','[tears](/tˈɛɹz/)'],
  ['in “used to,” did something regularly in the past','[used](/jˈust/)'],
  ['in “got used to,” became comfortable with something familiar','[used](/jˈust/)'],
]);
const stop=line=>/[.?!"”]$/.test(line)?line:line+'.';
const cue=s=>s.replace(/[“”]/g,'"').replace(/’/g,"'").replace(/\bTV\b/g,'T V');

export function storySupport(){
  const {words:knownWord,gloss:knownGloss}=termSupport();
  const dictionary=read('public/books/meanings.json');
  const counts=new Map(), contexts=new Map();
  const words=new Map(),gloss=new Map(),senses={};
  for(const book of read('content/library.json')){
    const ed=read('public/books/'+book.id+'/pages.json');
    for (const [i,page] of ed.pages.entries()) {
      for (const m of page.matchAll(/[a-zA-ZéÉ]+(?:['’][a-zA-ZéÉ]+)*/g)) {
        const word=m[0].toLowerCase().replaceAll('’',"'");
        counts.set(word,(counts.get(word)??0)+1);
        const exact=ed.usages?.[i+1]?.[m.index]?.[word];
        const definition=exact??ed.senses?.[i+1]?.[word];
        if (definition) {
          if (!contexts.has(word)) contexts.set(word,new Set());
          contexts.get(word).add(definition);
          if(specific.has(definition)){
            if(exact) throw Error('Add an occurrence-specific pronunciation for '+book.id);
            senses[book.id+'/'+(i+1)+'/'+word]=audioKey('story-sense',word+'|'+definition);
          }
        }
      }
    }
  }
  function addWord(word,reading,definition){
    const k=definition?audioKey('story-sense',word+'|'+definition):word.replaceAll("'",'_').replaceAll('é','-e');
    const text=stop(reading);
    if (words.has(k) && words.get(k).text!==text) throw Error('Story word collision '+k);
    words.set(k,{text,voice:'liam',speed:0.91,pronunciation:true,bitrate:24,out:'public/story-words/'+k+'.webm'});
  }
  let selected=0,mentions=0;
  for(const [word,n] of counts){
    selected++;
    mentions+=n;
    const meaning=dictionary[word];
    // Leave story names, expressive spellings and interjections in the narrator's own sentence.
    if(typeof meaning!=='string'||!meaning.trim())throw Error('Missing definition for '+word);
    const proper=/ in the story$|^belonging to [A-Z]|^(?:name )?showing something belongs to [A-Z]|^(?:part of )?a (?:(?:person's|place) )?name (?:in|of|read)|^a person's name$|^(?:a )?words? in a song|^part of a language name|^a name of a tribe/.test(meaning)
      && !['dog','hare','jackal','rabbit',"dog's","hare's","jackal's","rabbit's","rooster's"].includes(word)
      || word!=='call' && /^(?:(?:a )?sound (?:showing|made|used|for|in)|part of a (?:donkey|bird call) sound)/.test(meaning)
      || /([a-z])\1\1/i.test(word) && word!=='whaaat'
      || ['chi','chitik','ha','o','ee','na','al','ber','ti','k','z','ju','aeei','zimanz\'iinwele','simbegwire\'s','yusuf\'s'].includes(word);
    if(!proper && (!knownWord.has(audioKey('bu-word',word))||word==='excuse')){
      addWord(word,pronounced.get(word)??word);
    }
    for(const def of [meaning,...(contexts.get(word)??[])]){
      if(specific.has(def))addWord(word,specific.get(def),def);
      addGloss(def);
    }
  }
  function addGloss(def){
    if(knownGloss.has(audioKey('bu-gloss',def)))return;
    const k=audioKey('story-gloss',def);
    const text=stop(cue(def));
    if (gloss.has(k) && gloss.get(k).text!==text)throw Error('Story clue collision '+k);
    gloss.set(k,{text,voice:['liam','will','brian'][k.charCodeAt(k.length-1)%3],bitrate:24,out:'public/story-gloss/'+k+'.webm'});
  }
  // Only the explicitly licensed picture PDFs supply narrated text. Their
  // dictionary can also use English Plus. Keep the original story counts separate.
  const supplement=read('public/books/english-plus.json');
  for (const {id,pdf} of read('content/editions.json')) {
    if (pdf.document!=='picture') continue;
    const ed=read('content/picture-readings/'+id+'.json');
    for (const [i,page] of ed.pages.entries()) {
      for(const token of page.matchAll(/[a-zA-ZéÉ]+(?:['’][a-zA-ZéÉ]+)*/g)) {
        const name=token[0].toLowerCase().replaceAll('’',"'");
        const key=name.replaceAll("'",'_').replaceAll('é','-e');
        const meaning=ed.senses?.[i+2]?.[name]??(pdf.term===name?pdf.meaning:dictionary[name]??supplement[name]);
        if (!meaning) throw Error('Missing picture clue for '+id+' '+name);
        addGloss(meaning);
        if (!words.has(key) && !knownWord.has(audioKey('bu-word',name))) addWord(name,pronounced.get(name)??name);
      }
    }
  }
  // Publisher texts keep their own rights. Record just the short English study clues
  // written for this app. Reuse the campus and story voices wherever the wording matches.
  for(const {pdf:{term,meaning}} of read('content/editions.json')){
    if (!/^[a-z]+$/.test(term))throw Error('Check the PDF headword '+term);
    if (!knownWord.has(audioKey('bu-word',term)) && !words.has(term))addWord(term,pronounced.get(term)??term);
    if(specific.has(meaning))addWord(term,specific.get(meaning),meaning);
    addGloss(meaning);
  }
  for(const [phrase,meaning] of read('content/story-phrases.json')){
    const k=audioKey('story-phrase',phrase.toLowerCase().replaceAll('’',"'"));
    if(words.has(k))throw Error('Story phrase collision '+k);
    const question=/^(may I|would you|could (we|you)|can we|have you|which way|how about)/i.test(phrase);
    const label=cue(phrase[0].toUpperCase()+phrase.slice(1))+(question?'?':'.');
    words.set(k,{text:label,voice:'liam',speed:0.9,bitrate:24,out:'public/story-words/'+k+'.webm'});
    addGloss(meaning);
  }
  const index={gloss:[...gloss.keys()].sort(),words:[...words.keys()].sort(),senses};
  return {gloss,words,index,selected,mentions};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [mode,...keys]=process.argv.slice(2);
  const {words,gloss,index,selected,mentions}=storySupport();
  if(mode==='index'){
    writeFileSync('content/story-voices.json',JSON.stringify(index)+'\n');
    console.log(selected,'headwords across',mentions,'occurrences,',words.size,'new pronunciations and',gloss.size,'clues');
  }else{
    const jobs=mode==='words'?words:mode==='gloss'?gloss:null;
    if(!jobs || keys.some(k=>!jobs.has(k))) throw Error('Use index, gloss or words and valid keys');
    mkdirSync('public/story-'+mode,{recursive:true});
    const order=j=>j.text.includes('(/')?0:j.text.length<=4?1:2;
    console.log(JSON.stringify(keys.length?keys.map(k=>jobs.get(k)):[...jobs.values()].filter(j=>!existsSync(j.out)).sort((a,b)=>order(a)-order(b))));
  }
}
