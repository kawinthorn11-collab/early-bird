import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {localChoices} from '../src/localPractice';
import {LESSON_STOPS} from '../src/path';
import {rounds} from '../src/microPractice';
import {FREE_DAYS} from '../src/membership';

const codes=[...rounds,...LESSON_STOPS];
assert.equal(new Set(codes.map(s=>s.id)).size,306);
for(const {id} of codes){
  const {matched,items}=localChoices(id,true);
  const first=items[0];
  assert.ok(matched && first.id===id,id);
  assert.ok(first.line && first.tip && first.question && first.label && first.example,id);
  assert.ok(first.choices.length>=2 && first.choices.includes(first.correct),id);
  assert.equal(first.path,(first.day?'/ep/':'/write/')+id);
  assert.ok(existsSync('public/'+first.voice),id);
  if(!first.day)assert.ok(first.model && existsSync('public/'+first.model));
  const guest=localChoices(id,false,id);
  assert.ok(guest.items.every(s=>s.day<=FREE_DAYS),id);
  assert.equal(guest.items.some(s=>s.id===id),first.day<=FREE_DAYS,id);
}
for(const [ask,id] of [
  ['ฟังไม่ทันครับ','repeat'],['พูดอีกทีได้ไหม','repeat'],['ขอเปลี่ยนกะหน่อย','shift'],
  ['ช่วยเรื่องแพ้อาหารหน่อย','allergy'],['ขอเปลี่ยนเครื่องเคียง','swap'],['ช่วยแนะนำเมนูให้หน่อย','recommend'],
  ['I need help with past simple','G02'],['present continuous','G01'],['wrong order','wrong'],
]){
  const {matched,items}=localChoices(ask,false);
  assert.equal(matched,true,ask);
  assert.equal(items[0].id,id,ask);
}
const last=LESSON_STOPS.at(-1)!.id;
assert.equal(localChoices('',true,last).items[0].id,last);
const prev=localChoices('00000000000000'.repeat(5000),false);
assert.ok(!prev.matched && prev.items.length>1 && prev.items.length<=7);
assert.ok(!JSON.stringify(prev).includes('00000000000000'));
console.log('Local coach practice · 306 valid prompts, on-device search and guest boundaries OK');
