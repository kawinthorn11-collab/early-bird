import { asset } from './audio';
import { Icon } from './Icon';
import { stageNumber } from './path';

export function PracticeSheet({id}:{id:string}) {
  const page=stageNumber(id);
  if(!page) return null;
  return <a className="eb-link minute-sheet" href={asset('sheets/fieldbook.pdf#page='+page)} target="_blank" rel="noopener">
    <Icon name="journal" size={16}/> สมุดฝึกหน้า {page}
  </a>;
}

export function StudySheets() {
  return <section aria-label="ดาวน์โหลดแบบฝึก A4" className="sheet-library">
    <h3>พิมพ์ไว้ฝึกบนกระดาษ</h3>
    <a href={asset('sheets/fieldbook.pdf')} download="Early-Bird-Listening-246.pdf">
      <Icon name="journal" size={23}/>
      <span>สมุดฝึกฟังและตอบ<small>สแกน QR · ด่านละหน้า · 4.4 MB</small></span>
      <Icon name="download" size={17}/>
    </a>
    <a href={asset('sheets/all.pdf')} download="Early-Bird-Course-52-Weeks.pdf">
      <Icon name="pdf" size={23}/>
      <span>สรุปบทเรียนพร้อมเฉลย<small>52 สัปดาห์ · 548 หน้า · 6.8 MB</small></span>
      <Icon name="download" size={17}/>
    </a>
  </section>;
}
