import {Icon} from './Icon';
import type {Food} from './petCare';
import {todayISO} from './dates';
import {go} from './ui';
import {useStore} from './store';
export function PetPantry({food,give,reaction}:{food:Food[];give:(food:Food[])=>void;reaction:boolean}){
  const {p}=useStore();
  return (
        <section className="camp-pantry" aria-labelledby="pantry-h">
          <div className="camp-row"><h2 id="pantry-h">ตู้อาหาร</h2><b>{food.length} จาน</b></div>
          {food.length > 0 ?
            <>
              <div className="camp-dishes">{food.slice(0, 24).map(f => <button key={f.id} disabled={!!reaction}
                onClick={() => give([f])} title={f.th} aria-label={'ป้อน' + f.th + ' ได้ ' + f.pts + ' แต้ม'}>
                <span aria-hidden="true">{f.emoji}</span><small>+{f.pts}</small>
              </button>)}</div>
              {food.length > 24 && <p>และอีก {food.length - 24} จาน</p>}
              <button className="camp-action" onClick={() => give(food)} disabled={!!reaction}>ป้อนทั้งหมด (+{food.reduce((sum, f) => sum + f.pts, 0)} แต้ม)</button>
            </> :
            <p>{reaction || p.pet?.lastFed === todayISO() ? 'อิ่มแล้ว ขอบคุณนะ' : 'จบบทเรียนหรือเล่นเกมเพื่อรับของว่าง'}</p>}
          <div className="camp-row">
            <button className="camp-link" onClick={() => go('/games/orders')}><Icon name="cutlery" size={18}/> ฟังแล้วเสิร์ฟ</button>
            <button className="camp-link" onClick={() => go('/ear')}><Icon name="headset" size={18}/> เกมฝึกฟัง</button>
            <button className="camp-link" onClick={() => go('/shift-loop')}><Icon name="clock" size={18}/> ฝึก 90 วินาที</button>
          </div>
          <details><summary>จะได้อาหารตอนไหน</summary>
            <ul>
              <li>เกมในห้อง แผนวันนี้ อ่าน ทวนศัพท์ ฝึกเสียง จบตอน Denali และเล่าเรื่องจาก Cinema ได้อย่างละ 1 จานต่อวัน</li>
              <li>จบบทเรียนได้ 1 แต้ม ถ้าคะแนนถึง 80% ได้ 2 แต้ม</li>
              <li>จบรอบฝึกสั้นได้มัฟฟิน 2 แต้มวันละครั้ง</li>
              <li>จบมินิเกมได้ขนม 1 แต้มต่อเกมต่อวัน</li>
              <li>ฝึกคลิปครบได้ 1 แต้มต่อคลิป วัดระดับได้ 3 แต้ม</li>
              <li>ข้อสอบจำลองได้ 4–6 แต้ม สอบ TOEIC ครึ่งชุดได้ 5 แต้ม เต็มชุดได้ 10 แต้ม</li>
            </ul>
          </details>
        </section>
  );
}
