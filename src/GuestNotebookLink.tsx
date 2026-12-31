import {useStudyDay} from './useStudyDay';
import {guestWords} from './guestWords';
import {Icon} from './Icon';
import {useStore} from './store';

export function GuestNotebookLink(){
  const {p}=useStore();
  const day=useStudyDay();
  const {all,due}=guestWords(p,day);
  if(!all.length)return null;
  return <a className="guest-notebook" href="#/memory/guests">
    <Icon name="save" size={18}/><span>ทวนวลีจากร้าน</span>
    <small>{due.length?'ถึงคิว '+due.length:'เก็บไว้ '+all.length} คำ</small>
    <Icon name="next" size={16}/>
  </a>;
}
