import {TUTOR_API,HAS_SERVER} from './audio';
import {idToken} from './membership';
import type {Aim,Duration} from './journey';
import {planPrompt,parsePlan,type DaySignals} from './dayPlan';

/** Do not send a raw profile, personal messages or private examples to select an exercise. */
export async function askPlanner(info:DaySignals,aim:Aim,time:Duration,signal:AbortSignal){
  if(!TUTOR_API||!navigator.onLine)return null;
  const token=HAS_SERVER?null:await idToken();
  if(!HAS_SERVER&&!token)return null;
  const response=await fetch(TUTOR_API,{
    method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
    body:JSON.stringify({task:'coach',mode:'english',messages:[{role:'user',content:planPrompt(info,aim,time)}]}),signal,
  });
  if(!response.ok)return null;
  return parsePlan(await response.text());
}
