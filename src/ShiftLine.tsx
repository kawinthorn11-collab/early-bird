import type scenes from '../content/shift.json';
import cues from '../content/shift-listening.json';
import { ListenFirst } from './ListenFirst';
import { exampleKey, saveWord } from './reading';
import { Icon } from './Icon';
import { shiftAudio } from './microPractice';
import { go } from './ui';
import { useStore } from './store';
import { Listen } from './Listen';

export function ShiftLine({scene,recording,begin,read}:{scene:typeof scenes[number];recording:boolean;begin:()=>void; read?:()=>void}) {
  const {p,update}=useStore();
  const {line,id}=scene;
  const {question,focus,meaning}=cues[id as keyof typeof cues];
  const at=line.indexOf(focus);
  const phrase={scene:id, word:focus, meaning, sentence:line};
  const saved=p.bookWords?.[exampleKey(phrase)];
  const speaker=scene.category !== 'ทำงานเป็นทีม'?'ลูกค้า':'เพื่อนร่วมงาน';
  return <ListenFirst line={line} question={question} file={shiftAudio(id,'line')}
    speaker={speaker} recording={recording} onListen={begin} onRead={read}
    phrase={<details className="shift-phrase">
      <summary>ความหมายของ <b lang="en">{focus}</b></summary>
      <p lang="en">{meaning}</p>
      <div className="eb-actions">
        <Listen line={meaning} src={shiftAudio(id,'meaning')} title="ฟังความหมาย"/>
        {saved && 'word' in saved ? <button className="eb-link" onClick={()=>go('/words')}><Icon name="check" size={17}/> เปิดสมุดศัพท์</button>
          : <button className="eb-link" onClick={()=>update(pp=>saveWord(pp,phrase))}><Icon name="save" size={17}/> เก็บลงสมุดศัพท์</button>}
      </div>
    </details>}>
    {line.slice(0,at)}<mark>{focus}</mark>{line.slice(at+focus.length)}
  </ListenFirst>;
}
