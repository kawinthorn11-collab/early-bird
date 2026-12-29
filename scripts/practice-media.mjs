// Only the screens needed to launch a saved drill. No third-party requests or personal data.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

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
  const roots=new Set(['Today','Phrases','CampusResume','CourseMap','Episode','LessonPreview','EarGame','MinuteLesson','Account','drillMedia','index.esm','index.esm2017']);
  for (const item of Object.values(bundle)) {
    if (item.type==='chunk') {
      if (item.isEntry) entry=item.fileName;
      if (item.isEntry || roots.has(item.name)) include(item.fileName);
    } else if (item.fileName.endsWith('.woff2') && /-(latin|thai)-/.test(item.fileName)) include(item.fileName);
  }
  if (!entry) throw Error('Missing app entry');
  for (const screen of ['Today','Episode','LessonPreview','MinuteLesson']) {
    if (![...shell].some(k=>bundle[k]?.name===screen)) throw Error('Missing offline screen '+screen);
  }
  const audio={};
  for (const folder of ['echo','denali/course','denali/meanings','denali/minute']) {
    for (const name of readdirSync(join(dir,folder))) {
      if (!name.endsWith('.webm')) continue;
      const path=folder+'/'+name;
      audio[path]='sha256-'+createHash('sha256').update(readFileSync(join(dir,path))).digest('base64');
    }
  }
  writeFileSync(join(dir,'practice-media.json'),JSON.stringify({entry,shell:[...shell].sort(),audio}));
}
