import { lineStarter, roleVoice, type Round } from './dialoguePractice';
import { PracticePair } from './PracticePair';
import { ResponseBox } from './Response';

export function RolePractice({round,onDone}:{round:Round;onDone?:(value:boolean)=>void}){
  const {key,brief,scene}=round;
  return <PracticePair stage={!!onDone} round={round} response={onRecording=>
    <ResponseBox id={'role-'+key} label={'สวมบท · '+scene.head} task={brief.extra}
      example={brief.answer} hint={lineStarter(brief.answer)} sound={roleVoice(key,'answer')}
      onRecording={onRecording} onRetry={()=>onDone?.(false)} onDone={()=>onDone?.(true)}/>
  }/>;
}
