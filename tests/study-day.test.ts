import assert from 'node:assert/strict';
import {nextLocalDay,todayISO,addDays} from '../src/dates';
import {guestWords,restaurantPhrases} from '../src/guestWords';
import {emptyProgress} from '../src/freshStart';
import {saveWord} from '../src/reading';

// Use local calendar boundaries, including the short and long Alaska days.
const prior=process.env.TZ;
try{
  for(const zone of ['Asia/Bangkok','America/Anchorage']){
    process.env.TZ=zone;
    for(const [ymd,length] of [['2026-12-31',24],['2027-03-14',23],['2027-11-07',25],['2028-02-28',24],['2028-02-29',24]] as const){
      const start=+new Date(ymd+'T00:00:00');
      const next=nextLocalDay(start);
      assert.equal(next-start,(zone==='Asia/Bangkok'?24:length)*3600000);
      assert.equal(todayISO(next),addDays(ymd,1));
      assert.equal(todayISO(next-1),ymd);
      assert.equal(nextLocalDay(next-1),next);
      const p=emptyProgress();
      saveWord(p,restaurantPhrases[0]);
      const card=guestWords(p).all[0];
      card.due=todayISO(next);
      const before=structuredClone(p);
      assert.equal(guestWords(p,todayISO(next-1)).due.length,0);
      assert.equal(guestWords(p,todayISO(next)).due.length,1);
      assert.deepEqual(p,before);
    }
  }
}finally{
  if(prior===undefined)delete process.env.TZ;
  else process.env.TZ=prior;
}
console.log('Study day • Bangkok and Anchorage midnight, DST, leap day and New Year without a progress write');
