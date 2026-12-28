import assert from 'node:assert/strict';
import { COHORTS, TRACKS, defaultProfile, myPlan, type Track } from '../src/curriculum';
import { outlines, readiness, unitHeading, unitIds } from '../src/courseOutline';
import { unitsOf } from '../src/courses';
import { preStudy } from '../src/schedule';
import { emptyProgress } from '../src/freshStart';

const full = (code:string)=>unitsOf(code).map(u=>u.id);
const day='2026-12-28';
const p=emptyProgress();
assert.ok(outlines.length>=36);
const current = new Set<string>();
for(const {code,units} of outlines) {
  assert.deepEqual(unitIds(code),full(code));
  assert.equal(readiness(p,code),units.length ? 0 : null);
  for(const [i,unit] of unitsOf(code).entries()) {
    assert.ok(!current.has(unit.id)); current.add(unit.id);
    const {id,title_th,title_en,minutes}=unit;
    assert.deepEqual(unitHeading(id),{id,title_th,title_en,minutes});
    p.units[id]={done:day};
    assert.equal(readiness(p,code),(i+1)/units.length);
  }
}
assert.equal(readiness(p,'no-such-course'),null);
const completed=Object.fromEntries([...current].filter((_,i)=>i%3===0).map(id=>[id,day]));
for(const cohort of COHORTS) for(const track of Object.keys(TRACKS) as Track[]) {
  const plan = myPlan({...defaultProfile(),cohort,track});
  for(const date of [day,plan[0].start,plan[2].end]) {
    assert.deepEqual(preStudy(date,plan,unitIds,completed),preStudy(date,plan,full,completed));
  }
}
console.log('✓',outlines.length,'BU outlines and',current.size,'units match full content, schedules and readiness');
