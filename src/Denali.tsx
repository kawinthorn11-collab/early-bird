import { useMemo, useState } from 'react';
import scenarios from '../content/shift.json';
import { asset, stopAll } from './audio';
import { daysBetween, todayISO } from './dates';
import { computeDenaliReadiness } from './denaliReview';
import { dueStages, shiftAudio } from './microPractice';
import { Icon } from './Icon';
import { Listen } from './Listen';
import { useStore } from './store';
import type { Progress } from './types';

type Chapter = 1 | 2 | 3;
const chapters = [
  { id: 1, name: 'เตรียมตัว', title: 'จากกรุงเทพฯ สู่เดนาลี', image: 'camp/pete-punch-study.webp',
    alt: 'พีทและพั้นช์ หมูน้อยใส่แว่นสองตัวนั่งฝึกภาษาอังกฤษที่โต๊ะอ่านหนังสือ' },
  { id: 2, name: 'เข้ากะ', title: 'กะแรกที่เดนาลี', image: 'denali/interior.webp',
    alt: 'พีทถือถาดกาแฟกับมัฟฟิน พั้นช์จดออร์เดอร์ที่ 49th State Brewing ในเดนาลี' },
  { id: 3, name: 'วันหยุด', title: 'โกโก้ร้อนใต้แสงเหนือ', image: 'camp/pete-punch-aurora.webp',
    alt: 'พีทกับพั้นช์ใส่หมวกไหมพรมชนแก้วโกโก้ร้อนใต้แสงเหนือในอะแลสกา' },
] as const;

export const scenariosForDay = (p: Progress, date = todayISO(), chapter: Chapter = 2) => {
  const themed = scenarios.filter(x => chapter === 1 ? ['first','training','shift','where','repeat'].includes(x.id)
    : chapter === 3 ? x.category === 'คุยสั้น ๆ' : true);
  const n = Math.abs(daysBetween('2026-12-20', date)) % themed.length;
  const queue = themed.slice(n).concat(themed.slice(0, n));
  return queue.find(x => !['shift-', 'table-', 'mini-'].some(k => p.practice?.[k + x.id + '/' + date])) ?? queue[0];
};

export function DenaliPhoto({ home = false }: { home?: boolean }) {
  const { p } = useStore();
  const readiness = useMemo(() => computeDenaliReadiness(p), [p]);
  const [preview, setPreview] = useState<Chapter>();
  const id = preview ?? (home ? 2 : readiness.chapter);
  const chapter = chapters[id - 1];
  const scene = scenariosForDay(p, todayISO(), id);
  const wallpaper = id === 2 ? 'denali/Pete-Punch-Phone.png' : chapter.image;
  const due = dueStages(p, todayISO()).length;
  return <div className={'postcard' + (home ? ' camp-paper postcard-home' : '')}>
    <figure className="postcard-body">
      <div className="postcard-scene" key={id}>
        <img loading="lazy" src={asset(chapter.image)} width={id === 2 ? 1600 : 1254} height={id === 2 ? 1066 : 622}
          alt={chapter.alt} className="postcard-backdrop" />
        {id === 2 && <img loading="lazy" src={asset('denali/pete-punch.webp')} alt="" width="1536" height="1024" className="postcard-pigs"/>}
        {id === 2 && <a className="postcard-credit" href="https://commons.wikimedia.org/wiki/File:Interior_of_the_49th_State_Brewing_Co_-_Denali.jpg"
          target="_blank" rel="noreferrer" aria-label="เครดิตภาพร้านโดย EllenMal บน Wikimedia Commons ภาพผสมใช้สัญญาอนุญาต CC BY-SA 4.0">
          EllenMal · CC BY-SA 4.0 ↗
        </a>}
        <a className="postcard-save" href={asset(wallpaper)} download title={id === 2 ? 'ดาวน์โหลดภาพพื้นหลังมือถือ' : 'ดาวน์โหลดภาพนี้'}
          aria-label={'ดาวน์โหลด' + (id === 2 ? 'ภาพพื้นหลังมือถือ' : 'ภาพ') + ' ' + chapter.title}>
          <Icon name="download" size={18}/>
        </a>
      </div>
      <figcaption>
        <div role="group" className="postcard-tabs" aria-label="เรื่องราวของพีทกับพั้นช์">
          {chapters.map(c => <button type="button" key={c.id} aria-pressed={id === c.id}
            onClick={() => { if (id !== c.id) { if (home) stopAll(); setPreview(c.id); } }}>{c.name}</button>)}
        </div>
        <div className="postcard-copy" aria-live="polite">
          <h2>{chapter.title}</h2>
          {home
            ? <a href="https://www.49thstatebrewing.com/denali/" target="_blank" rel="noreferrer">
              <Icon name="pin" size={15}/>49th State Brewing · Denali ↗</a>
            : <small>เป้าหมายการฝึก {readiness.overall}% · {due ? 'รอทวน ' + due + ' ด่าน' : 'วันนี้ไม่มีด่านค้างทวน'}</small>}
        </div>
        {home && <div className="postcard-practice" key={scene.id}>
          <p lang="en">“{scene.line}”</p>
          <div>
            <Listen line={scene.line} src={shiftAudio(scene.id, 'line')} title="ฟังประโยค"/>
            <a href={'#/shift-loop/' + scene.id} className="camp-link">ลองตอบ <Icon name="next" size={16}/></a>
          </div>
        </div>}
      </figcaption>
    </figure>
  </div>;
}
