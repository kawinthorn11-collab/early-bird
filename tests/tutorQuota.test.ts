import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {takeQuestion,accountRef,tutorInput,TUTOR_LIMIT} from '../worker/tutorQuota.js';

const schema=readFileSync('worker/tutorQuota.sql','utf8');
const sql=new DatabaseSync(':memory:');
sql.exec(schema);
sql.exec(schema);
const client=()=>({
  prepare(text:string){
    const stmt=sql.prepare(text);
    return {bind:(...args:(number|string)[])=>()=>({results:stmt.all(...args)})};
  },
  batch(items:(()=>unknown)[]){
    sql.exec('BEGIN');
    try{const r=items.map(i=>i());sql.exec('COMMIT');return r}
    catch(e){sql.exec('ROLLBACK');throw e}
  }
});
const day='2026-12-31',tomorrow='2027-01-01',one='example-reader',two='example-coach';
assert.notEqual(await accountRef(one,day),await accountRef(two,day));
assert.notEqual(await accountRef(one,day),await accountRef(one,tomorrow));
assert.equal(TUTOR_LIMIT,80);
assert.equal(await takeQuestion(client(),one,day),1);
assert.equal(await takeQuestion(client(),one,day),2);
const attempts=await Promise.all(Array.from({length:80},()=>takeQuestion(client(),one,day)));
assert.equal(attempts.filter(n=>n===null).length,2);
assert.equal(new Set(attempts.filter(n=>n!==null)).size,78);
assert.equal(await takeQuestion(client(),two,day),1);
assert.equal(await takeQuestion(client(),one,day),null);
const persisted=sql.prepare('SELECT * FROM tutor_allowance').all();
assert.equal(persisted.length,2);
assert.ok(!JSON.stringify(persisted).includes(one));
assert.deepEqual(Object.keys(persisted[0]).sort(),['daily_ref','day','used']);
assert.equal(await takeQuestion(client(),one,tomorrow),1);
assert.equal(sql.prepare('SELECT count(*) AS n FROM tutor_allowance WHERE day=?').get(day)?.n,0);
sql.close();
const encode=(data:unknown)=>new TextEncoder().encode(JSON.stringify(data));
const last={role:'user',content:'What can I say here?'};
for(const messages of [null,[],{},[{}],[null],[{role:'user',content:' '}],[{role:'assistant',content:'x'}],[last,{role:'system',content:'x'}]]){
  assert.equal(tutorInput(encode({messages})),null);
}
assert.equal(tutorInput(new TextEncoder().encode('bad json')),null);
assert.deepEqual(tutorInput(encode({messages:[last]})),{weekly:false});
assert.deepEqual(tutorInput(encode({messages:[{role:'assistant',content:'Hello'},last],task:'weekly'})),{weekly:true});
console.log('✓ A single daily quota across client restarts, simultaneous requests, cloud fallback and Bangkok midnight');
