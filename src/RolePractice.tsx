import { jobVoice, lineStarter, roleId, roleVoice, type Round } from './dialoguePractice';
import type { ShiftJob } from './firstShift';
import { ShiftFollowup } from './ShiftFollowup';
import { PracticePair } from './PracticePair';
import { useStore } from './store';
import { Icon } from './Icon';
import { exampleKey, saveWord } from './reading';
import { roleWord } from './roleWord';
import { go } from './ui';
import { ResponseBox } from './Response';

export function RolePractice({round,onDone,job}:{round:Round;job?:ShiftJob;onDone?:(value:boolean)=>void}){
  const {key,brief,scene}=round;
  const {p,update}=useStore();
  const entry=roleWord(round,!!job);
  const saved=p.bookWords?.[exampleKey(entry)];
  const save=saved && 'word' in saved
    ? <button type="button" className="eb-link" onClick={()=>go('/words')}><Icon name="check" size={16}/> เก็บแล้ว · เปิดสมุด</button>
    : <button type="button" className="eb-link" onClick={()=>update(pp=>saveWord(pp,entry))}><Icon name="save" size={16}/> เก็บลงสมุดศัพท์</button>;
  return <PracticePair save={save} job={job} stage={!!onDone} round={round} response={onRecording=>
    <ResponseBox id={roleId(key,!!job)} label={job?'กะแรก · '+job.title:'สวมบท · '+scene.head}
      partner={job?(job.partner==='guest'?'guest':'coworker'):undefined}
      followup={job && <ShiftFollowup job={job}/>}
      task={job?.prompt??brief.extra} example={job?.answer??brief.answer}
      hint={job?.hint??lineStarter(brief.answer)} sound={job?jobVoice(key,'answer'):roleVoice(key,'answer')}
      onRecording={onRecording} onRetry={()=>onDone?.(false)} onDone={()=>onDone?.(true)}/>
  }/>;
}
