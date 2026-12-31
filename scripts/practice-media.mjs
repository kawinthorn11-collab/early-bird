// Only the screens needed to launch a saved drill. No third-party requests or personal data.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { audioKey } from './lib.mjs';

export function focusRecordings() {
  const words=JSON.parse(readFileSync('content/campus-voices.json','utf8')).words;
  const notes=JSON.parse(readFileSync('content/b2/fieldwork.json','utf8'));
  const files=new Set();
  for (const {focus,line} of Object.values(notes)) {
    const variant=audioKey('bu-word-line',focus.toLowerCase()+'|'+line);
    const hash=words.includes(variant) ? variant : audioKey('bu-word',focus.toLowerCase());
    if (!words.includes(hash)) throw Error('Missing focus voice for '+focus);
    files.add('pronounce/'+hash+'.webm');
  }
  return files;
}

export function guestSupport(){
  return JSON.parse(readFileSync('content/shift.json','utf8')).flatMap(({id})=>
    ['line','answer','meaning'].map(part=>'denali/shift/'+id+'-'+part+'.webm'));
}

export function writePracticeMedia(dir,bundle) {
  const shell = new Set();
  const include = name => {
    const chunk=bundle[name];
    if (!chunk || shell.has(name)) return;
    shell.add(name);
    if (chunk.type!=='chunk') return;
    for (const path of chunk.imports) include(path);
    for (const path of chunk.viteMetadata?.importedCss??[]) include(path);
  };
  let entry;
  const roots=new Set(['Today','PracticeHub','Tutor','VoiceLab','ReplyPage','MePage','SettingsPage','Phrases','CampusResume','CourseMap','Episode','LessonPreview','DaySetup','DayRunner','SkillPage','MemoryDeck','ReplyChallenge','WalkRadio','EarGame','MinuteLesson','Account','drillMedia','index.esm','index.esm2017']);
  for (const item of Object.values(bundle)) {
    if (item.type==='chunk') {
      if (item.isEntry) entry=item.fileName;
      if (item.isEntry || roots.has(item.name)) include(item.fileName);
    } else if (item.fileName.endsWith('.woff2') && /-(latin|thai)-/.test(item.fileName)) include(item.fileName);
  }
  // A module worker is fetched separately, never via an inline blob under our CSP.
  const matcher=Object.keys(bundle).find(path=>/^assets\/voiceMatch\.worker-[\w-]+\.js$/.test(path));
  if(!matcher)throw Error('Missing offline voice matcher');
  include(matcher);
  if (!entry) throw Error('Missing app entry');
  for (const screen of ['Today','Episode','LessonPreview','WalkRadio','MinuteLesson','VoiceLab','DaySetup','DayRunner','SkillPage','MemoryDeck','ReplyChallenge']) {
    if (![...shell].some(k=>bundle[k]?.name===screen)) throw Error('Missing offline screen '+screen);
  }
  const recordings=focusRecordings();
  for (const folder of ['echo','denali/course','denali/meanings','denali/minute','denali/sounds','denali/guests','denali/transfer']) {
    for (const name of readdirSync(join(dir,folder))) {
      if (!name.endsWith('.webm')) continue;
      recordings.add(folder+'/'+name);
    }
  }
  for(const file of guestSupport())recordings.add(file);
  const audio={};
  for (const path of recordings) audio[path]='sha256-'+createHash('sha256').update(readFileSync(join(dir,path))).digest('base64');
  writeFileSync(join(dir,'practice-media.json'),JSON.stringify({entry,shell:[...shell].sort(),audio}));
}
