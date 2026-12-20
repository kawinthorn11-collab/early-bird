import scenarios from '../content/shift.json';
import { asset } from './audio';
import { daysBetween, todayISO } from './dates';
import type { Progress } from './types';

export const scenariosForDay = (p: Progress, date = todayISO()) => {
  const n = Math.abs(daysBetween('2026-12-20', date)) % scenarios.length;
  const queue = scenarios.slice(n).concat(scenarios.slice(0, n));
  return queue.find(x => !p.practice?.['shift-' + x.id + '/' + date]) ?? queue[0];
};

export function DenaliPhoto() {
  return <figure className="den-photo">
    <div className="den-view">
      <img className="den-venue" alt="ภาพถ่ายภายในร้าน 49th State Brewing เดนาลี อะแลสกา" width="1600" height="1066" src={asset('denali/interior.webp')} />
      <img className="den-team" alt="หมูน้อยพีทกับพั้นช์ใส่แว่นและผ้ากันเปื้อน พีทเสิร์ฟกาแฟกับมัฟฟิน พั้นช์จดออร์เดอร์" width="1536" height="1024" src={asset('denali/pete-punch.webp')} />
    </div>
    <figcaption><a className="den-wallpaper" lang="en" href={asset('denali/Pete-Punch-Phone.png')} target="_blank" rel="noreferrer"
      aria-label="เปิดวอลเปเปอร์มือถือ Pete & Punch" title="เปิดวอลเปเปอร์มือถือ">Pete &amp; Punch <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/></svg></a>
      <span className="den-credit" lang="en">
        <a href="https://commons.wikimedia.org/wiki/File:Interior_of_the_49th_State_Brewing_Co_-_Denali.jpg" rel="noreferrer" target="_blank" aria-label="ภาพภายในร้านโดย EllenMal นำมาปรับขนาดและซ้อนตัวละคร">Denali · EllenMal</a>
        <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">Remix · CC BY-SA 4.0 ↗</a>
      </span>
    </figcaption>
  </figure>;
}
