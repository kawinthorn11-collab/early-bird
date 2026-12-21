import { useStore } from './store';
import { go } from './ui';
import { Icon } from './Icon';
import { Listen } from './Response';
import { cardKey, saveWord } from './reading';
import { meaningVoice, type FieldNote } from './lessonMedia';

export function Emphasis({note}:{note:FieldNote}) {
  const idx=note.focusAt;
  return <span lang="en">{note.line.slice(0,idx)}<mark>{note.focus}</mark>{note.line.slice(idx+note.focus.length)}</span>;
}

export function CourseMeaning({id,note}:{id:string;note:FieldNote}) {
  const {p, update}=useStore();
  const card = p.bookWords?.[cardKey(note.focus,id)];
  const saved = !!card && 'word' in card;
  return <div className="cw-meaning">
      <span className="eb-kicker" lang="en">In this scene</span>
      <p lang="en">{note.meaning}</p>
      <div className="cw-actions">
        <Listen line={note.meaning} src={meaningVoice(id)} title="ฟังความหมาย" />
        {saved ? <button className="eb-link" onClick={()=>go('/words')}><Icon name="check" size={16}/> เก็บแล้ว · เปิดสมุด</button> :
          <button className="eb-link" onClick={()=>update(pp=>saveWord(pp,{
            lesson:id, word:note.focus, meaning:note.meaning, sentence:note.line,
          }))}><Icon name="save" size={16}/> เก็บลงสมุดศัพท์</button>}
      </div>
    </div>;
}
